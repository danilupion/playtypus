import AxeBuilder from '@axe-core/playwright';
import { games } from '@playtypus/games/games';

import { type Device, expect, inTurn, playMnemo, test } from './people.ts';

const expectAccessible = async ({ page }: Device, where: string): Promise<void> => {
  // What comes in little by little is looked at when it's in.
  await page.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter(({ effect }) => effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(ending.map(async ({ finished }) => finished.catch(() => undefined)));
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ html, failureSummary }) => [html.slice(0, 200), failureSummary]),
    })),
    where,
  ).toEqual([]);
};

test('the pages outside rooms', async ({ device }) => {
  const visitor = await device();
  for (const path of ['/', '/rooms', '/credits', '/privacy', '/r/ZZZZZZ']) {
    await visitor.page.goto(path);
    await expect(visitor.page.getByRole('heading').first()).toBeVisible();
    await expectAccessible(visitor, path);
  }
});

test('browser tabs and home screens have their icon', async ({ device }) => {
  const { page } = await device();
  await page.goto('/');
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(icons.length).toBeGreaterThanOrEqual(4);
  const manifest = await page.request.get('/manifest.webmanifest');
  const { icons: installed } = (await manifest.json()) as { icons: { src: string }[] };
  for (const url of ['/favicon.ico', ...icons, ...installed.map(({ src }) => src)]) {
    expect((await page.request.get(url)).status(), url).toBe(200);
  }
});

test('a link in a chat has its picture and its words', async ({ request, baseURL }) => {
  const of = (id: string): string => `shared-${id}.png`;
  for (const [path, language, title, file] of [
    ['/', 'en', 'Playtypus', 'shared.png'],
    ['/rooms', 'es', 'Playtypus', 'shared.png'],
    ['/r/ZZZZZZ', 'en', 'Come and play!', 'shared.png'],
    ['/r/ZZZZZZ?game=nothing', 'es', '¡Ven a jugar!', 'shared.png'],
    ['/r/ZZZZZZ?game=knockout', 'es', '¡Ven a jugar a Knockout!', of('knockout')],
    // Whichever they are: a new game needs its picture too.
    ...games.map(
      ({ id }) => [`/r/ZZZZZZ?game=${id}`, 'en', /^Come and play \w+!$/, of(id)] as const,
    ),
  ] as const) {
    const page = await request.get(path, { headers: { 'accept-language': language } });
    const said = Object.fromEntries(
      [...(await page.text()).matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)].map(
        ([, name, content]) => [name, content],
      ),
    );
    expect(said, path).toMatchObject({
      'og:title': expect.stringMatching(title),
      'og:site_name': 'Playtypus',
      'og:image': `${baseURL}/icons/${file}`,
      'twitter:card': 'summary_large_image',
      'twitter:image': `${baseURL}/icons/${file}`,
    });
    expect(said['og:description']).toBeTruthy();
    const picture = await request.get(said['og:image'] ?? '');
    expect(picture.headers()['content-type']).toBe('image/png');
    const bytes = await picture.body();
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
    // WhatsApp leaves out the big ones.
    expect(bytes.length).toBeLessThan(300_000);
  }
});

for (const theme of ['Album', 'Pool']) {
  test(`every screen of a room, in the ${theme.toLowerCase()}`, async ({ device }) => {
    test.slow();
    const [ana, leo, tv] = [await device(), await device(), await device()];
    const url = await ana.open('Ana');
    await ana.page.getByText(theme, { exact: true }).click();
    await expect(ana.page.locator(`[data-theme=${theme.toLowerCase()}]`).last()).toBeVisible();
    await leo.page.goto(url);
    await expect(leo.page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await expectAccessible(leo, 'who are you');
    await leo.sit('Leo');
    await leo.add('Mia');
    await expectAccessible(ana, 'the room, as the host');
    await expectAccessible(leo, 'the room');
    await tv.page.goto(`${url}/tv`);
    await expect(tv.page.getByRole('region', { name: 'Players' })).toBeVisible();
    await expectAccessible(tv, 'the room, on a TV');

    const { page } = ana;
    const dialog = page.getByRole('dialog');
    const close = async (): Promise<void> => {
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    };
    await page.getByRole('button', { name: 'Room options' }).click();
    await expectAccessible(ana, 'room options');
    await close();
    await page.getByRole('button', { name: 'Show the QR code full screen' }).click();
    await expectAccessible(ana, 'the QR code');
    await close();
    await page.getByRole('button', { name: /Leo/ }).click();
    await expectAccessible(ana, 'a seat');
    await close();
    for (const game of ['Knockout', 'Mnemo']) {
      await page.getByRole('button', { name: 'Change', exact: true }).click();
      await dialog.getByText(game, { exact: true }).click();
      await dialog.getByText('More options').click();
      await expectAccessible(ana, `${game}'s options`);
      await close();
    }

    await ana.choose('Quick');
    await ana.start();
    await expect(ana.board).toBeVisible();
    await expectAccessible(ana, 'Mnemo');
    const [playing] = (await inTurn(ana, leo)) as [Device];
    await playing.card(0).click();
    await expect(ana.card(0)).not.toHaveAccessibleName(/face down$/);
    await expectAccessible(ana, 'Mnemo, with a card up');
    await expectAccessible(tv, 'Mnemo, on a TV');
    await page.getByRole('button', { name: 'Reactions and room' }).click();
    await expectAccessible(ana, 'the menu');
    await close();
    await page.getByRole('button', { name: 'Reactions and room' }).click();
    await page.getByRole('button', { name: 'End the match' }).click();

    // Each needs their own phone in this one, so Mia goes.
    await leo.page
      .getByRole('region', { name: 'Players' })
      .getByRole('button', { name: /Mia/ })
      .click();
    await leo.page.getByRole('button', { name: 'Leave the seat' }).click();
    await ana.choose('Knockout');
    await ana.start();
    await page.getByRole('button', { name: /^Rock/ }).click();
    await expect(page.getByText('You chose Rock')).toBeVisible();
    await expectAccessible(ana, 'Knockout, having thrown');
    await expectAccessible(leo, 'Knockout, about to throw');
    await leo.page.getByRole('button', { name: /^Paper/ }).click();
    await expect(page.getByText('Hands on the table!').first()).toBeVisible();
    await expectAccessible(ana, 'Knockout, with the hands on the table');
    // The last two meet at the best of three.
    const ended = page.getByRole('list', { name: 'How it ended' });
    while (!(await ended.isVisible())) {
      for (const [{ page: theirs }, hand] of [
        [ana, /^Rock/],
        [leo, /^Paper/],
      ] as const) {
        const button = theirs.getByRole('button', { name: hand });
        if (await button.isEnabled().catch(() => false)) {
          await button.click({ timeout: 1000 }).catch(() => undefined);
        }
      }
      await page.waitForTimeout(100);
    }
    await expectAccessible(ana, 'the result');
    await expectAccessible(tv, 'the result, on a TV');
    await page.getByRole('button', { name: 'Back to the room' }).click();
    await leo.lose();
    await expect(page.getByText('away')).toBeVisible({ timeout: 10_000 });
    await expectAccessible(ana, 'the room, with somebody away');
  });
}

test('a whole match with the keyboard alone', async ({ device }) => {
  test.slow();
  const ana = await device();
  const { page } = ana;
  const press = async (key: string): Promise<void> => page.keyboard.press(key);
  /** The tab key, until whatever it is has the focus. */
  const reach = async (name: string | RegExp, role: 'button' | 'radio' | 'textbox' = 'button') => {
    const target = page.getByRole(role, { name, exact: typeof name === 'string' }).first();
    await expect(target).toBeVisible();
    for (let presses = 0; presses < 60; presses += 1) {
      if (await target.evaluate((element) => element === document.activeElement)) {
        return;
      }
      await press('Tab');
    }
    throw new Error(`The tab key never got to ${String(name)}`);
  };
  await page.goto('/');
  await reach('Open a room');
  await press('Enter');
  await page.waitForURL(/\/r\//);
  await reach(/^Name/, 'textbox');
  await page.keyboard.type('Ana');
  await press('Enter');
  await reach('Add someone here');
  await press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await reach(/^Name/, 'textbox');
  await page.keyboard.type('Leo');
  await press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await reach('Change');
  await press('Enter');
  // From the chosen one, the arrows go through the rest.
  await reach('Classic', 'radio');
  while (!(await page.getByRole('radio', { name: 'Quick' }).isChecked())) {
    await press('ArrowRight');
  }
  await reach('Play this');
  await press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await reach('Open the packs');
  await press('Enter');
  const board = page.getByRole('grid', { name: 'Board' });
  await expect(board).toBeVisible();

  const columns = Number(await board.getAttribute('aria-colcount'));
  await playMnemo([ana], {
    turn: async (_, place) => {
      const focused = async (): Promise<number> =>
        page.evaluate(() => Number((document.activeElement as HTMLElement).dataset.place ?? -1));
      for (let presses = 0; (await focused()) < 0; presses += 1) {
        expect(presses).toBeLessThan(20);
        await press('Tab');
      }
      for (let at = await focused(); at !== place; at = await focused()) {
        const [down, right] = [
          Math.floor(place / columns) - Math.floor(at / columns),
          (place % columns) - (at % columns),
        ];
        await press(
          down > 0 ? 'ArrowDown' : down < 0 ? 'ArrowUp' : right > 0 ? 'ArrowRight' : 'ArrowLeft',
        );
      }
      await press('Enter');
    },
  });
  await expect(page.getByRole('list', { name: 'How it ended' })).toBeVisible();
  await reach('Play again');
  await press('Enter');
  await expect(page.getByRole('list', { name: 'How it ended' })).toBeHidden();
});

test('nothing moves for whoever has asked for that', async ({ device }) => {
  const ana = await device({ reducedMotion: 'reduce' });
  await ana.open('Ana');
  await ana.add('Leo');
  await ana.start();
  await ana.card(0).click();
  await expect(ana.card(0)).not.toHaveAccessibleName(/face down$/);
  // Things still get where they were going, in no time.
  const moving = await ana.page.evaluate(() =>
    document
      .getAnimations()
      .map(({ effect }) => effect?.getComputedTiming())
      .filter((timing) => Number(timing?.endTime) > 1),
  );
  expect(moving).toEqual([]);
});

test('the biggest board fits the smallest phone, with cards a finger can touch', async ({
  device,
}) => {
  const ana = await device({ viewport: { width: 360, height: 640 } });
  await ana.open('Ana');
  for (const name of ['Leo', 'Mia', 'Tom']) {
    await ana.add(name);
  }
  await ana.choose('Marathon');
  await ana.start();
  await expect(ana.board).toBeVisible();
  const boxes = await ana.board
    .getByRole('button')
    .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().toJSON() as DOMRect));
  expect(boxes).toHaveLength(60);
  for (const { left, right, top, bottom, width, height } of boxes) {
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(360);
    expect(bottom).toBeLessThanOrEqual(640);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(40);
  }
  const page = await ana.page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  expect(page).toEqual([360, 640]);
});
