import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import type { Request } from 'express';
import type { Server } from 'node:http';
import { sessionToken, TEST_COOKIE } from './test-auth';

let server: Server, url: string;
beforeAll(async () => {
  vi.stubEnv('CHEF_APP_ORIGINS', ' https://chef.example.test/, https://other.example.test ');
  vi.stubEnv('REPLIT_DEV_DOMAIN', 'preview.example.test');
  const { default: app } = await import('../app');
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test server');
  url = `http://127.0.0.1:${address.port}/api/market/test-orders`;
});
afterAll(() => { server?.close(); vi.unstubAllEnvs(); });

it('allows exact chef and preview origins with bearer and JSON preflight headers', async () => {
  for (const origin of ['https://cooknextdoorbusiness.replit.app', 'https://partner.cooknextdoor.ai',
    'https://chef.example.test', 'https://other.example.test', 'https://preview.example.test', 'https://unlisted.example.test']) {
    const r = await fetch(url, { method: 'OPTIONS', headers: { Origin: origin,
      'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization,content-type' } });
    if (origin.includes('unlisted')) { expect(r.headers.get('access-control-allow-origin')).toBeNull(); continue; }
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe(origin);
    expect(r.headers.get('access-control-allow-credentials')).toBe('true');
    expect(r.headers.get('access-control-allow-headers')).toMatch(/authorization/i);
  }
});

it('leaves JWTs for Clerk even when a test cookie is present', () => {
  const local = 'a'.repeat(43);
  const req = (authorization?: string) => ({ get: () => authorization, cookies: { [TEST_COOKIE]: local } }) as unknown as Request;
  expect(sessionToken(req('Bearer header.payload.signature'))).toBeUndefined();
  expect(sessionToken(req(`Bearer ${'b'.repeat(43)}`))).toBe('b'.repeat(43));
  expect(sessionToken(req())).toBe(local);
});
