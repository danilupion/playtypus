import { createRateLimiter } from '@playtypus/visitors/rate-limit';
import { globSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { forPlausible, PAGES, plausibleFrom, relayEvent } from './relay';

const HOST = 'playtypus.example.test';
const SITE = `https://${HOST}`;
const PLAUSIBLE = 'http://plausible.test';

const visit = (fields: object = {}) => ({
  n: 'pageview',
  v: 33,
  u: `${SITE}/`,
  d: HOST,
  r: null,
  ...fields,
});

const post = (body: string, headers: Record<string, string> = {}): Request =>
  new Request('http://internal:3000/_relay/views', {
    method: 'POST',
    body,
    headers: {
      host: HOST,
      origin: SITE,
      cookie: 'playtypus=secret',
      'content-length': String(new TextEncoder().encode(body).length),
      'user-agent': 'A browser',
      'x-forwarded-for': '198.51.100.1, 203.0.113.7',
      ...headers,
    },
  });

const answers = (status = 202) => vi.fn<typeof fetch>(async () => new Response(null, { status }));

afterEach(() => vi.restoreAllMocks());

describe('plausibleFrom', () => {
  it('counts only with an address that makes sense', () => {
    expect(plausibleFrom({ PLAUSIBLE_URL: 'http://plausible.test/' })).toBe(PLAUSIBLE);
    for (const url of [undefined, '', 'plausible']) {
      expect(plausibleFrom({ PLAUSIBLE_URL: url })).toBeUndefined();
    }
  });
});

describe('forPlausible', () => {
  it('knows every page there is', () => {
    const pages = globSync('**/page.tsx', { cwd: new URL('../app', import.meta.url).pathname });
    const paths = pages.map((file) =>
      `/${file}`.replace(/\/page\.tsx$/, '').replace('[code]', ':code'),
    );
    expect(paths.map((path) => path || '/').toSorted()).toEqual([...PAGES].toSorted());
  });

  it('says which page it is, but never which room', () => {
    const pageOf = (path: string) => forPlausible(visit({ u: SITE + path }), HOST);
    expect(pageOf('/')).toEqual(visit());
    expect(pageOf('/r/BCD234')).toMatchObject({ u: `${SITE}/r/:code` });
    expect(pageOf('/r/bcd234/tv?from=BCD234#BCD234')).toMatchObject({ u: `${SITE}/r/:code/tv` });
    expect(pageOf('/rooms?code=BCD234')).toMatchObject({ u: `${SITE}/rooms` });
    for (const path of ['/BCD234', '/R/BCD234', '/r', '/r/BCD234/other', '//r/BCD234']) {
      expect(pageOf(path)).toBeUndefined();
    }
  });

  it('says which site led here, but not which page of it, nor pages of this one', () => {
    const from = (r: unknown) => forPlausible(visit({ r }), HOST);
    expect(from('https://example.test/groups/our-class?user=ana')).toMatchObject({
      r: 'https://example.test',
    });
    for (const r of [`${SITE}/r/BCD234`, 'not an address', 'data:text/plain,ana', 7]) {
      expect(from(r)).toMatchObject({ r: null });
    }
  });

  it('keeps how long a page was read, and nothing it has no use for', () => {
    const event = visit({ n: 'engagement', e: 5321, sd: 80, p: { name: 'Ana' }, x: 'BCD234' });
    expect(forPlausible(event, HOST)).toEqual(visit({ n: 'engagement', e: 5321, sd: 80 }));
    expect(forPlausible(visit({ e: 'Ana' }), HOST)).toEqual(visit());
  });

  it('leaves out what is not a visit to this site', () => {
    for (const event of [
      undefined,
      null,
      'pageview',
      [],
      visit({ n: 'Form: Submission' }),
      visit({ u: 'https://another.test/' }),
      visit({ u: undefined }),
      visit({ d: 'another.test' }),
    ]) {
      expect(forPlausible(event, HOST)).toBeUndefined();
    }
  });
});

describe('relayEvent', () => {
  it("passes a visit on with the browser and the gateway's word for the address, and no cookie", async () => {
    const send = answers();
    const body = JSON.stringify(visit({ u: `${SITE}/r/BCD234` }));
    expect((await relayEvent(post(body), PLAUSIBLE, send)).status).toBe(202);
    const [url, sent] = send.mock.calls[0] ?? [];
    expect(url).toBe('http://plausible.test/api/event');
    expect(sent?.headers).toEqual({
      'content-type': 'text/plain',
      'user-agent': 'A browser',
      'x-forwarded-for': '203.0.113.7',
    });
    expect(sent?.body).toBe(
      JSON.stringify({ n: 'pageview', d: HOST, u: `${SITE}/r/:code`, r: null, v: 33 }),
    );
  });

  it('says the same to the page when Plausible fails, and nothing of the visitor to the log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken = vi.fn<typeof fetch>(async () => Promise.reject(new Error('203.0.113.7')));
    for (const send of [answers(500), broken]) {
      const answer = await relayEvent(post(JSON.stringify(visit())), PLAUSIBLE, send);
      expect(answer.status).toBe(202);
    }
    expect(warn.mock.calls.flat()).toEqual([
      'Plausible answered 500 to a visit',
      'Plausible did not answer to a visit',
    ]);
  });

  it('counts so many from each address, and tells the page the same', async () => {
    const send = answers();
    const visits = createRateLimiter({ limit: 2, windowMs: 1000, now: () => 0 });
    const from = async (address: string) => {
      const request = post(JSON.stringify(visit()), { 'x-forwarded-for': address });
      return (await relayEvent(request, PLAUSIBLE, send, visits)).status;
    };
    // The same home, which has as many addresses as it wants.
    for (const address of ['2001:db8:1:2::1', '2001:db8:1:2::2', '2001:db8:1:2::3']) {
      expect(await from(address)).toBe(202);
    }
    expect(send).toHaveBeenCalledTimes(2);
    expect(await from('203.0.113.7')).toBe(202);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('sends nothing of other sites, what is too long and what is not a visit', async () => {
    const send = answers();
    const body = JSON.stringify(visit());
    const statusOf = async (request: Request, plausible?: string) =>
      (await relayEvent(request, plausible, send)).status;
    expect(await statusOf(post(body))).toBe(404);
    expect(await statusOf(post(body, { origin: 'https://another.test' }), PLAUSIBLE)).toBe(403);
    expect(await statusOf(post(body, { 'content-length': '9000' }), PLAUSIBLE)).toBe(413);
    expect(await statusOf(post('{'), PLAUSIBLE)).toBe(202);
    expect(await statusOf(post(JSON.stringify(visit({ u: `${SITE}/BCD234` }))), PLAUSIBLE)).toBe(
      202,
    );
    expect(send).not.toHaveBeenCalled();
  });
});
