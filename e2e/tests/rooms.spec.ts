import { type Device, expect, inTurn, playMnemo, test } from './people.ts';

test('friends come in by the link or the code, and see each other', async ({ device }) => {
  const [ana, leo, mia] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  const code = url.slice(-6);
  await mia.page.goto('/');
  // Written as people do, in lower case and with a space.
  await mia.page
    .getByRole('textbox', { name: /code/i })
    .fill(`${code.slice(0, 3)} ${code.slice(3)}`.toLowerCase());
  await mia.page.getByRole('button', { name: 'Join' }).click();
  await mia.sit('Mia');
  for (const { page } of [ana, leo, mia]) {
    const players = page.getByRole('region', { name: 'Players' });
    for (const name of ['Ana', 'Leo', 'Mia']) {
      await expect(players.getByText(name, { exact: true })).toBeVisible();
    }
  }
  await expect(leo.page.getByText('Waiting for Ana to start')).toBeVisible();
});

test('a wrong code says so, and one more try may be right', async ({ device }) => {
  const { page } = await device();
  await page.goto('/r/ZZZZZZ');
  await expect(page.getByRole('heading', { name: 'There’s no such room' })).toBeVisible();
  await page.getByRole('link', { name: 'Go home' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Play together/);
});

test('two on one device play against one on another, to the end', async ({ device }) => {
  test.slow();
  const [ana, leo] = [await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await leo.add('Mia');
  await ana.choose('Quick');
  await ana.start();
  await playMnemo([ana, leo]);
  for (const { page } of [ana, leo]) {
    const places = page.getByRole('list', { name: 'How it ended' });
    await expect(places.getByRole('listitem')).toHaveCount(3);
  }
  // Mia's phone is Leo's, and says so when it's hers.
  await expect(leo.page.getByText('Waiting for Ana to start another one')).toBeVisible();
  await ana.page.getByRole('button', { name: 'Back to the room' }).click();
  await expect(leo.page.getByText(/1 match won/).first()).toBeVisible();
});

test('with mixed groups, a card says how many there are of it', async ({ device }) => {
  test.slow();
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Quick', 'More options', 'Mixed');
  await expect(leo.page.getByText(/^Mixed groups, 3 × 4 cards/)).toBeVisible();
  await ana.start();
  const [playing, other] = (await inTurn(ana, leo)) as [Device, Device];
  await expect(other.page.getByText('Choosing a first card')).toBeVisible();
  await playing.card(0).click();
  for (const each of [playing, other]) {
    await expect(each.card(0)).toHaveAccessibleName(/, one of [234]$/);
    const size = /\d$/.exec((await each.card(0).getAttribute('aria-label')) ?? '')?.[0] ?? '';
    await expect(each.card(0).locator('[data-dots]')).toHaveAttribute('data-dots', size);
    await expect(each.board.locator('[data-dots]')).toHaveCount(1);
  }
  await playMnemo([ana, leo]);
  await expect(leo.page.getByRole('list', { name: 'How it ended' })).toBeVisible();
  // Every group was found whole, whatever its size.
  const { cards = [] } = (ana.view.match?.view ?? {}) as {
    cards?: { face: string; size: number; finder: string }[];
  };
  expect([...new Set(cards.map(({ size }) => size))].toSorted((a, b) => a - b)).toEqual([2, 3, 4]);
  for (const { face, size, finder } of cards) {
    const alike = cards.filter((card) => card.face === face);
    expect(alike).toHaveLength(size);
    expect(alike.every((card) => card.finder === finder)).toBe(true);
  }
});

test('on a living board the cards move, and whoever follows them finds them all', async ({
  device,
}) => {
  test.slow();
  const [ana, leo] = [await device(), await device({ reducedMotion: 'reduce' })];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Quick', 'More options', 'One or the other', 'After every turn');
  await expect(leo.page.getByText(/the board moves every turn/)).toBeVisible();
  await ana.start();
  const [playing, other] = (await inTurn(ana, leo)) as [Device, Device];
  // Two that aren't alike, sooner or later: then something moves, and nobody plays until it's done.
  for (let place = 0; playing.movements.length === 0; place += 1) {
    const isFound = async (): Promise<boolean> =>
      /found by/.test((await playing.card(place).getAttribute('aria-label')) ?? '');
    if (!(await isFound())) {
      await playing.card(place).click();
      await expect(playing.card(place)).not.toHaveAccessibleName(/face down$/);
    }
    await playing.page.waitForTimeout(200);
    if (/Not this time/.test(await playing.page.locator('header').innerText())) {
      await expect.poll(() => playing.movements.length).toBe(1);
    }
  }
  for (const { page, board } of [playing, other]) {
    await expect(page.getByText('Eyes on the board!')).toBeVisible();
    await expect(
      page.getByText(/^(?:[A-C][1-4] and [A-C][1-4] swap places|Row [1-4] moves to the)/).first(),
    ).toBeVisible();
    await expect(board.locator('[aria-disabled=false]')).toHaveCount(0);
  }
  await expect(other.page.getByText(/^Your turn/).first()).toBeVisible();
  await expect(playing.page.getByText('Eyes on the board!')).toBeHidden();
  // The match fills the screen and stays put, whatever goes past its edges.
  for (const { page } of [playing, other]) {
    const slipped = await page.locator('main').evaluate((main) => {
      main.scrollTo(0, 99);
      return main.scrollTop;
    });
    expect(slipped).toBe(0);
  }
  await playMnemo([ana, leo]);
  await expect(leo.page.getByRole('list', { name: 'How it ended' })).toBeVisible();
  expect(ana.movements.length).toBeGreaterThan(1);
  expect(leo.movements).toEqual(ana.movements);
});

test('a public room is in the lobby, and a private one never is', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await ana.open('Ana');
  const name = (await ana.page.getByRole('heading', { level: 1 }).textContent()) ?? '';
  const link = leo.page.getByRole('link', { name: `Join: ${name}` });
  const code = ana.page.url().slice(-6);
  await leo.page.goto('/rooms');
  await expect(leo.page.getByText('Anyone can join these')).toBeVisible();
  await expect(leo.page.locator(`a[href="/r/${code}"]`)).toHaveCount(0);
  await ana.page.getByRole('button', { name: 'By link only. Make it public' }).click();
  await expect(leo.page.locator(`a[href="/r/${code}"]`)).toBeVisible({ timeout: 8000 });
  await expect(link.first()).toBeVisible();
});

test('the room dresses as the host says, for everyone', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.page.getByText('Pool', { exact: true }).click();
  for (const { page } of [ana, leo]) {
    await expect(page.locator('[data-theme=pool]')).toBeVisible();
  }
  await expect(ana.page.getByRole('button', { name: 'Dive in' })).toBeVisible();
});

test('the link that’s sent says which game it is, and leads to the room', async ({ device }) => {
  const [ana, leo] = [
    await device({ permissions: ['clipboard-read', 'clipboard-write'] }),
    await device(),
  ];
  const url = await ana.open('Ana');
  await ana.choose('Knockout');
  await ana.page.getByRole('button', { name: 'Share the link' }).click();
  await expect(ana.page.getByText('Link copied')).toBeVisible();
  const link = await ana.page.evaluate(async () => navigator.clipboard.readText());
  expect(link).toBe(`${url}?game=knockout`);
  await leo.join(link, 'Leo');
  await expect(ana.page.getByRole('button', { name: /Leo/ })).toBeVisible();
});

test('the QR code is there in the room and during a match, and fills the screen', async ({
  device,
}) => {
  const ana = await device();
  await ana.open('Ana');
  await ana.add('Leo');
  for (const where of ['room', 'match']) {
    if (where === 'match') {
      await ana.start();
      await expect(ana.board).toBeVisible();
    }
    const small = ana.page.getByRole('button', { name: 'Show the QR code full screen' });
    await expect(small).toBeVisible();
    await small.click();
    const dialog = ana.page.getByRole('dialog', { name: 'Scan to join' });
    await expect(dialog).toBeVisible();
    await ana.page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

test('a new code leaves the old link without a room, and nobody out', async ({ device }) => {
  const [ana, leo, mia] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await ana.page.getByRole('button', { name: 'Room options' }).click();
  await ana.page.getByRole('button', { name: 'Change the code' }).click();
  await expect(leo.page).not.toHaveURL(url);
  await expect(leo.page.getByRole('button', { name: 'Add someone here' })).toBeVisible();
  await mia.page.goto(url);
  await expect(mia.page.getByRole('heading', { name: 'There’s no such room' })).toBeVisible();
  // Its own link works after a reload.
  await leo.page.reload();
  await expect(leo.page.getByRole('button', { name: 'Add someone here' })).toBeVisible();
});

test('in Spanish, for whoever has their browser so, and by the button', async ({ device }) => {
  const { page } = await device({ locale: 'es-ES' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('button', { name: 'Abrir una sala' })).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Open a room' })).toBeVisible();
});
