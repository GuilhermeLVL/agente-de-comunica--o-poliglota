import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript file
import { handler } from '../server/token.mjs';
import { deleteMeeting, listMeetings, parseMeetings, saveMeeting } from '../src/store/meetings.ts';
import { talk } from './talk.ts';

const memory = (limit = Infinity): Storage => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > limit) throw new Error('quota'); m.set(k, v); } } as unknown as Storage; };
const meeting = (id: string, createdAt: string) => ({ id, title: id, createdAt, talk: talk(['me', 'oi', 'hi']) });

describe('saved meetings', () => {
  it('saves, lists newest first and deletes', () => {
    const s = memory(); saveMeeting(meeting('a', '2026-01-01T00:00:00Z'), s); saveMeeting(meeting('b', '2026-02-01T00:00:00Z'), s);
    expect(listMeetings(s).map((m) => m.id)).toEqual(['b', 'a']); deleteMeeting('b', s); expect(listMeetings(s).map((m) => m.id)).toEqual(['a']);
  });
  it('survives broken storage and says when it is full', () => { expect(parseMeetings('{oops')).toEqual([]); expect(parseMeetings('[{"id":1}, null]')).toEqual([]); expect(saveMeeting(meeting('a', '2026-01-01T00:00:00Z'), memory(10))).toBe(false); });
});

describe('token server', () => {
  let server: Server;
  afterEach(() => server?.close());
  const start = async (mint: (t: string) => Promise<string>) => { server = createServer(handler({ mint, origin: 'http://localhost:5173' })); await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); return `http://127.0.0.1:${(server.address() as AddressInfo).port}`; };
  const post = (u: string, body: string, headers: Record<string, string> = {}) => fetch(`${u}/api/token`, { method: 'POST', body, headers });
  it('hands out a token, never the key', async () => { const u = await start(async (t) => `tok-${t}`); const r = await post(u, '{"target":"pt-BR"}'); expect(await r.json()).toMatchObject({ token: 'tok-pt' }); });
  it('refuses other sites, unknown languages and big bodies', async () => {
    const u = await start(async () => 'x');
    expect((await post(u, '{"target":"pt"}', { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post(u, '{"target":"xx"}')).status).toBe(400);
    expect((await post(u, 'nope')).status).toBe(400);
    expect((await post(u, 'x'.repeat(5000))).status).toBe(413);
  });
  it('hides the provider error', async () => { const u = await start(async () => { throw new Error('key=secret'); }); const r = await post(u, '{"target":"pt"}'); expect(r.status).toBe(502); expect(await r.text()).not.toContain('secret'); });
});
