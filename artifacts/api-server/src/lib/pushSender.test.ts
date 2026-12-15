import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { and, eq, inArray } from 'drizzle-orm';
import { db, notificationsTable as n, pushTokensTable as tokens, chefsTable } from '@workspace/db';
import * as sender from './pushSender';
import { createNotification } from './notifications';
import router from '../routes/notifications';

vi.mock('../lib/test-auth', () => ({ getAuth: (req: express.Request) => ({ userId: req.get('x-test-user') }) }));

const user = `push-test-${randomUUID()}`, other = `${user}-other`;
const token = `ExponentPushToken[${randomUUID()}]`;
const message = { type: user, title: 'Order update', body: 'Ready', link: '/test-orders/1' };
const originalFetch = globalThis.fetch;
let server: Server, url: string;
const request = (method: string, owner = user, body: unknown = { token, platform: 'ios' }) => originalFetch(url, {
  method, headers: { 'Content-Type': 'application/json', 'x-test-user': owner }, body: JSON.stringify(body),
});
const appRequest = (method: string, owner: string, body: unknown) => originalFetch(url.replace('/notifications/', '/'), {
  method, headers: { 'Content-Type': 'application/json', 'x-test-user': owner }, body: JSON.stringify(body),
});
const device = async () => (await db.select().from(tokens).where(eq(tokens.token, token)))[0];
const read = async (id: number) => (await db.select().from(n).where(eq(n.id, id)))[0];
async function enqueue(extra: Partial<typeof n.$inferInsert> = {}) {
  const [row] = await db.insert(n).values({ ...message, recipientClerkUserId: user, pushStatus: 'due', ...extra }).returning();
  return row.id;
}
function mockExpo() {
  const send = vi.fn(async (_url: string, init: RequestInit) => Response.json({ data: JSON.parse(String(init.body)).map(() => ({ status: 'ok' })) }));
  vi.stubGlobal('fetch', send);
  return send;
}

describe('Expo push delivery with PostgreSQL', () => {
  beforeAll(async () => {
    const app = express().use(express.json()).use(router);
    await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No test server');
    url = `http://127.0.0.1:${address.port}/notifications/push-tokens`;
  });
  afterEach(async () => {
    vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.unstubAllEnvs();
    await db.delete(n).where(eq(n.type, user));
    await db.delete(tokens).where(inArray(tokens.clerkUserId, [user, other]));
    await db.delete(chefsTable).where(eq(chefsTable.clerkUserId, user));
  });
  afterAll(() => { server.close(); });

  it('requires an account for both methods and rejects invalid input', async () => {
    for (const method of ['POST', 'DELETE']) {
      expect((await request(method, '')).status).toBe(401);
      expect((await request(method, user, { token: 'bad', platform: 'ios' })).status).toBe(400);
    }
    expect((await request('POST', user, { token, platform: 'web' })).status).toBe(400);
    expect(await device()).toBeUndefined();
  });
  it('upserts, reassigns, protects ownership and reactivates', async () => {
    expect((await request('POST')).status).toBe(204);
    const first = await device();
    expect((await request('POST', other, { token, platform: 'android' })).status).toBe(204);
    expect((await request('DELETE', user, { token })).status).toBe(204);
    expect(await device()).toMatchObject({ id: first.id, clerkUserId: other, platform: 'android', disabledAt: null });
    await request('DELETE', other, { token });
    expect((await device()).disabledAt).toBeInstanceOf(Date);
    await request('POST');
    expect(await device()).toMatchObject({ id: first.id, disabledAt: null });
  });
  it('validates app registrations, changes owner and only removes the caller’s token', async () => {
    const data = { token, platform: 'android', app: 'chef' };
    for (const method of ['POST','DELETE']) {
      expect((await appRequest(method, '', data)).status).toBe(401);
      expect((await appRequest(method, user, { ...data, token:'invalid' })).status).toBe(400);
    }
    expect((await appRequest('POST', user, { ...data, app:'other' })).status).toBe(400);
    expect((await appRequest('POST', user, data)).status).toBe(204);
    const id = (await device()).id;
    await appRequest('POST', other, { ...data, app:'customer' });
    await appRequest('DELETE', user, { token });
    expect(await device()).toMatchObject({ id, app:'customer', clerkUserId:other });
    expect((await appRequest('DELETE', other, { token })).status).toBe(204);
    expect(await device()).toBeUndefined();
  });
  it('isolates both apps for the same Clerk user and sends role-specific order destinations', async () => {
    const [chef] = await db.insert(chefsTable).values({ name:user, kitchenName:user, clerkUserId:user }).returning();
    const business = `ExpoPushToken[${randomUUID()}]`;
    await appRequest('POST', user, { token, platform:'ios', app:'customer' });
    await appRequest('POST', user, { token:business, platform:'android', app:'chef' });
    const orderPush = { orderId:42, title:'New order #42', body:'Pickup' };
    const send = mockExpo();
    await sender.sendDuePush(await enqueue({ recipientClerkUserId:null, recipientChefId:chef.id, orderPush }));
    await sender.sendDuePush(await enqueue({ orderPush: { ...orderPush, title:'Your order is ready for pickup.' } }));
    const batches = send.mock.calls.map(([,init])=>JSON.parse(String(init.body)));
    expect(batches).toEqual([
      [expect.objectContaining({to:business, channelId:'orders', title:orderPush.title, data:{type:'order', orderId:42,url:'/orders'}})],
      [expect.objectContaining({to:token, channelId:'orders', title:'Your order is ready for pickup.', data:{type:'order', orderId:42,url:'/order/42'}})],
    ]);
  });
  it('persists due only on targeted inserts and wakes the sender for each', async () => {
    const kick = vi.spyOn(sender, 'sendDuePush').mockResolvedValue(undefined);
    await createNotification({ ...message, broadcast: true, recipientClerkUserId: user });
    await createNotification(message);
    await createNotification({ ...message, recipientClerkUserId: user });
    await createNotification({ ...message, recipientChefId: 123 });
    const rows = await db.select().from(n).where(eq(n.type, user)).orderBy(n.id);
    expect(rows.map(r => r.pushStatus)).toEqual(['none','none','due','due']);
    expect(kick.mock.calls.flat()).toEqual(rows.slice(2).map(r => r.id));
  });
  it('claims once across concurrent workers and sends the expected payload', async () => {
    await request('POST'); const id = await enqueue(); const send = mockExpo();
    vi.stubEnv('EXPO_ACCESS_TOKEN', 'unit-test');
    await Promise.all([sender.sendDuePush(id), sender.sendDuePush(id)]);
    expect(send).toHaveBeenCalledTimes(1);
    const [endpoint, init] = send.mock.calls[0];
    expect(endpoint).toBe('https://exp.host/--/api/v2/push/send');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer unit-test' });
    expect(JSON.parse(String(init.body))).toEqual([{ to: token, title: message.title, body: message.body,
      sound: 'default', channelId: 'default', data: { notificationId: id, link: message.link } }]);
    expect(await read(id)).toMatchObject({ pushStatus: 'sent', pushAttempts: 1 });
  });
  it('resolves chef owners and deletes unregistered devices', async () => {
    const [chef] = await db.insert(chefsTable).values({ name: user, kitchenName: user, clerkUserId: user }).returning();
    await appRequest('POST',user,{token,platform:'android',app:'chef'}); const id = await enqueue({ recipientClerkUserId: null, recipientChefId: chef.id });
    mockExpo().mockResolvedValueOnce(Response.json({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] }));
    await sender.sendDuePush(id);
    expect(await device()).toBeUndefined();
  });
  it('backs off on network and 5xx errors, stops after attempt five', async () => {
    await request('POST'); const id = await enqueue(); const send = mockExpo();
    send.mockRejectedValueOnce(new Error('network')).mockResolvedValue(new Response('', { status: 503 }));
    for (const minutes of [1,5,30,30]) {
      await sender.sendDuePush(id); const row = await read(id);
      expect(row.pushStatus).toBe('due');
      expect(Math.round((row.pushNextAttemptAt!.getTime() - Date.now()) / 60000)).toBe(minutes);
      await sender.sendDuePush(id);
      expect((await read(id)).pushAttempts).toBe(row.pushAttempts);
      await db.update(n).set({ pushNextAttemptAt: null }).where(and(eq(n.id, id), eq(n.pushStatus,'due')));
    }
    await sender.sendDuePush(id);
    expect(await read(id)).toMatchObject({ pushAttempts: 5, pushStatus: 'failed' });
    expect(send).toHaveBeenCalledTimes(5);
  });
  it('skips old notifications and completes without any active device', async () => {
    const send = mockExpo(); const id = await enqueue();
    await sender.sendDuePush(id); expect((await read(id)).pushStatus).toBe('sent');
    await request('POST'); const old = await enqueue({ createdAt: new Date(Date.now()-90000000) });
    await sender.sendDuePush(old); expect((await read(old)).pushStatus).toBe('failed');
    expect(send).not.toHaveBeenCalled();
  });
  it('recovers expired leases but leaves live leases and scheduled retries alone', async () => {
    const past = new Date(Date.now() - 60000);
    const future = new Date(Date.now() + 60000);
    const stale = await enqueue({ pushStatus: 'sending', pushAttempts: 1, pushNextAttemptAt: past });
    const live = await enqueue({ pushStatus: 'sending', pushAttempts: 1, pushNextAttemptAt: future });
    const waiting = await enqueue({ pushNextAttemptAt: future });
    const old = await enqueue({ createdAt: new Date(Date.now() - 90000000), pushNextAttemptAt: future });
    await request('POST');
    const send = mockExpo();
    const ids = [stale, live, waiting, old];
    await Promise.all([sender.sweepPushes(ids), sender.sweepPushes(ids)]);
    expect(send).toHaveBeenCalledTimes(1);
    expect((await Promise.all(ids.map(read))).map(r => r.pushStatus)).toEqual(['sent', 'sending', 'due', 'failed']);
  });
  it('retries only the remaining batch after 100 accepted tickets', async () => {
    await db.insert(tokens).values(Array.from({ length: 101 }, (_, i) => ({ clerkUserId: user, platform: 'ios' as const, token: `ExponentPushToken[${user}-${i}]` })));
    const id = await enqueue(); const send = mockExpo();
    send.mockResolvedValueOnce(Response.json({ data: Array(100).fill({ status: 'ok' }) })).mockRejectedValueOnce(new Error('offline'));
    await sender.sendDuePush(id);
    await db.update(n).set({ pushNextAttemptAt: null }).where(and(eq(n.id,id),eq(n.pushStatus,'due')));
    await sender.sendDuePush(id);
    expect(send.mock.calls.map(([,init])=>JSON.parse(String(init.body)).length)).toEqual([100,1,1]);
    expect((await read(id)).pushStatus).toBe('sent');
  });
});
