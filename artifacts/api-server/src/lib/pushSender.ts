import { and, asc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { db, notificationsTable as n, pushTokensTable as tokens, chefsTable, type NotificationRow, type PushTokenRow } from '@workspace/db';
import { logger } from './logger';

const due = and(eq(n.pushStatus, 'due'), or(isNull(n.pushNextAttemptAt), lte(n.pushNextAttemptAt, sql`now()`)));
const expired = sql`${n.createdAt} < now() - interval '24 hours'`;
const lease = (row: NotificationRow) => and(eq(n.id, row.id), eq(n.pushStatus, 'sending'), eq(n.pushAttempts, row.pushAttempts));
const backoff = [1, 5, 30, 30];
type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };

async function postBatch(row: NotificationRow, batch: PushTokenRow[]): Promise<Ticket[] | null> {
  const auth = process.env.EXPO_ACCESS_TOKEN;
  const order = row.orderPush;
  const dataPayload = order
    ? { type: 'order', orderId: order.orderId, url: row.recipientChefId != null ? '/orders' : `/order/${order.orderId}` }
    : { link: row.link, notificationId: row.id };
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', Accept: 'application/json',
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: JSON.stringify(batch.map(({ token }) => ({
      to: token, title: order?.title ?? row.title, body: order?.body ?? row.body,
      sound: 'default', channelId: order ? 'orders' : 'default', data: dataPayload,
    }))),
  });
  if (response.status >= 500 || response.status === 429 || response.status === 408) throw new Error('Expo unavailable');
  if (!response.ok) {
    logger.warn({ notificationId: row.id, status: response.status }, 'Expo rejected push batch');
    return null;
  }
  const { data } = await response.json() as { data?: Ticket[] };
  if (!Array.isArray(data) || data.length !== batch.length) throw new Error('Incomplete Expo tickets');
  return data;
}

async function deliver(row: NotificationRow): Promise<'sent' | 'failed' | 'retry'> {
  const owners = new Set<string>();
  const app = row.recipientChefId != null ? 'chef' : 'customer';
  if (row.recipientChefId != null) {
    const [chef] = await db.select({ owner: chefsTable.clerkUserId }).from(chefsTable).where(eq(chefsTable.id, row.recipientChefId));
    if (chef?.owner) owners.add(chef.owner);
  } else if (row.recipientClerkUserId) owners.add(row.recipientClerkUserId);
  if (!owners.size || row.broadcast) return 'sent';
  const accepted = new Set(row.pushAcceptedIds ?? []);
  const active = and(eq(tokens.app, app), inArray(tokens.clerkUserId, [...owners]), isNull(tokens.disabledAt));
  const devices = await db.select({ id: tokens.id }).from(tokens).where(active).orderBy(tokens.id);
  const ids = devices.map(d => d.id).filter(id => !accepted.has(id));
  let retry = false;
  let failed = false;
  for (let i = 0; i < ids.length; i += 100) {
    // Recheck ownership immediately before dispatch, including after a slow previous batch.
    const batch = await db.select().from(tokens).where(and(active, inArray(tokens.id, ids.slice(i, i + 100))));
    if (!batch.length) continue;
    if (Date.now() - row.createdAt.getTime() > 86400000) return 'failed';
    const tickets = await postBatch(row, batch);
    if (!tickets) return 'failed';
    for (const [index, ticket] of tickets.entries()) {
      const device = batch[index];
      if (ticket.status === 'ok') accepted.add(device.id);
      else if (ticket.details?.error === 'DeviceNotRegistered') {
        // A late ticket must not disable a newer registration.
        await db.delete(tokens).where(and(eq(tokens.app, app),
          eq(tokens.id, device.id), eq(tokens.clerkUserId, device.clerkUserId),
          sql`date_trunc('milliseconds', ${tokens.lastSeenAt}) = ${device.lastSeenAt.toISOString()}::timestamptz`, isNull(tokens.disabledAt),
        ));
      } else if (ticket.details?.error === 'MessageRateExceeded') retry = true;
      else { failed = true; logger.warn({ notificationId: row.id }, 'Expo rejected a push ticket'); }
    }
    if (i + 100 < ids.length || retry) {
      const saved = await db.update(n).set({ pushAcceptedIds: [...accepted] }).where(lease(row)).returning({ id: n.id });
      if (!saved.length) return 'failed';
    }
  }
  return retry ? 'retry' : failed ? 'failed' : 'sent';
}

/** The next-attempt timestamp doubles as the lease deadline while sending. */
export async function sendDuePush(id: number) {
  try {
    const [row] = await db.update(n).set({ pushStatus: 'sending', pushAttempts: sql`${n.pushAttempts} + 1`,
      pushNextAttemptAt: sql`now() + interval '10 minutes'` })
      .where(and(eq(n.id, id), due, sql`${n.pushAttempts} < 5`)).returning();
    if (!row) return;
    let outcome: 'retry' | 'sent' | 'failed' = 'failed';
    if (Date.now() - row.createdAt.getTime() <= 86400000) {
      try { outcome = await deliver(row); }
      catch { outcome = 'retry'; logger.warn({ notificationId: id, attempt: row.pushAttempts }, 'Push delivery interrupted'); }
    }
    const delay = backoff[row.pushAttempts - 1];
    const retry = outcome === 'retry' && !!delay;
    await db.update(n).set({
      pushStatus: retry ? 'due' : outcome === 'sent' ? 'sent' : 'failed',
      pushNextAttemptAt: retry ? sql`now() + ${delay} * interval '1 minute'` : null,
      pushAcceptedIds: retry ? undefined : null,
    }).where(lease(row));
  } catch { logger.error({ notificationId: id }, 'Push outbox update failed; sweep will recover'); }
}

export async function sweepPushes(onlyIds?: number[]) {
  const scope = onlyIds ? inArray(n.id, onlyIds) : undefined;
  try {
    await db.update(n).set({ pushStatus: 'due', pushNextAttemptAt: null }).where(and(scope, eq(n.pushStatus, 'sending'),
      or(lte(n.pushNextAttemptAt, sql`now()`), and(isNull(n.pushNextAttemptAt), sql`${n.createdAt} < now() - interval '10 minutes'`))));
    await db.update(n).set({ pushStatus: 'failed', pushNextAttemptAt: null, pushAcceptedIds: null })
      .where(and(scope, eq(n.pushStatus, 'due'), or(expired, sql`${n.pushAttempts} >= 5`)));
    const rows = await db.select({ id: n.id }).from(n).where(and(scope, due)).orderBy(asc(n.id)).limit(100);
    for (let i = 0; i < rows.length; i += 5) await Promise.all(rows.slice(i, i + 5).map(r => sendDuePush(r.id)));
  } catch { logger.error('Could not sweep push notifications; will retry'); }
}

export function startPushSweep() {
  void sweepPushes();
  setInterval(() => void sweepPushes(), 30_000).unref();
}
