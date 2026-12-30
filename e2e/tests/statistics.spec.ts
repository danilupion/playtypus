import { randomInt } from 'node:crypto';

import type { Received } from '../plausible.ts';

import { originOf, PLAUSIBLE_PORT, STACKS } from '../env.ts';
import { expect, test } from './people.ts';

const LOST = `2001:db8:0:${randomInt(0x10000).toString(16)}::2`;

test('visits are counted without saying which room, nor who is in it', async ({
  browser,
  device,
  request,
}) => {
  const origin = originOf(STACKS.main);
  const [ana, tv] = [await device(), await device()];
  const hosts = new Set<string>();
  for (const { page } of [ana, tv]) {
    page.on('request', (sent) => hosts.add(new URL(sent.url()).origin));
  }
  const url = await ana.open('Ana');
  const code = new URL(url).pathname.split('/')[2] ?? '';
  expect(code).toHaveLength(6);
  await tv.page.goto(`${url}/tv`);
  await expect(tv.page.getByRole('region', { name: 'Players' })).toBeVisible();
  // An address that isn't a page may be somebody's code. A browser apart, since this one does complain: it's a 404.
  const lost = await browser.newPage({ extraHTTPHeaders: { 'x-e2e-client': LOST } });
  await lost.goto(`/${code}`);
  await expect(lost.getByRole('heading', { name: 'There’s nothing here' })).toBeVisible();
  await lost.goto('/rooms');
  await ana.page.goto(`/privacy?from=${code}`);
  await expect(ana.page.getByRole('heading', { name: 'How many visits there are' })).toBeVisible();

  const countedOf = async (address: string): Promise<Received[]> => {
    const answer = await request.get(`http://127.0.0.1:${PLAUSIBLE_PORT}/received`);
    return ((await answer.json()) as Received[]).filter((each) => each.address === address);
  };
  for (const [address, pages] of [
    [ana.address, ['/', '/r/:code', '/privacy']],
    [tv.address, ['/r/:code/tv']],
    [LOST, ['/rooms']],
  ] as const) {
    await expect
      .poll(async () =>
        (await countedOf(address)).flatMap(({ event }) =>
          event.n === 'pageview' ? [event.u] : [],
        ),
      )
      .toEqual(pages.map((path) => origin + path));
    for (const { event, cookie } of await countedOf(address)) {
      expect(cookie).toBeUndefined();
      // Besides the pages opened, how long each one was.
      expect(['pageview', 'engagement']).toContain(event.n);
      expect(pages.map((path) => origin + path)).toContain(event.u);
      expect(event).toMatchObject({ d: 'localhost', r: null });
      expect(JSON.stringify(event)).not.toMatch(new RegExp(`${code}|Ana`));
    }
  }
  await lost.context().close();
  // And the pages have talked to nobody else.
  expect([...hosts]).toEqual([origin]);
});
