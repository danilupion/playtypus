import { type Device, expect, inTurn, test } from './people.ts';

/** What a reload may take, until the board is there again. */
const BACK_WITHIN = 2000;

test('losing the network in the middle of a turn loses nothing', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.start();
  const [playing, other] = (await inTurn(ana, leo)) as [Device, Device];
  await playing.card(0).click();
  await expect(other.card(0)).not.toHaveAccessibleName(/face down$/);

  await playing.lose();
  await expect(playing.page.getByText('Reconnecting…')).toBeVisible();
  // What's touched in the meantime is sent when there's network again.
  await playing.card(1).click();
  await expect(other.card(1)).toHaveAccessibleName(/face down$/);
  await playing.find();
  await expect(other.card(1)).not.toHaveAccessibleName(/face down$/, { timeout: 10_000 });
  await expect(playing.page.getByText('Reconnecting…')).toBeHidden();
});

test('a reload in the middle of a turn comes back to the same seat, within two seconds', async ({
  device,
}) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.start();
  const [playing, other] = (await inTurn(ana, leo)) as [Device, Device];
  await playing.card(0).click();
  await expect(playing.card(0)).not.toHaveAccessibleName(/face down$/);
  const before = await playing.cards();
  const started = Date.now();
  await playing.page.reload();
  await expect(playing.board).toBeVisible();
  expect(Date.now() - started).toBeLessThan(BACK_WITHIN);
  expect(await playing.cards()).toEqual(before);
  await expect(playing.page.getByText(/^Your turn/).first()).toBeVisible();
  await expect(other.page.getByText('away')).toHaveCount(0);
  await playing.card(1).click();
  await expect(other.card(1)).not.toHaveAccessibleName(/face down$/);
});

test('closing the page and opening the link again is the same person', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await ana.start();
  await expect(leo.board).toBeVisible();
  await leo.page.close();
  const again = await leo.context.newPage();
  leo.listen(again);
  const started = Date.now();
  await again.goto(url);
  await expect(again.getByRole('grid')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(BACK_WITHIN);
  expect(leo.view.seats.filter(({ mine }) => mine).map(({ name }) => name)).toEqual(['Leo']);
  expect(leo.view.seats).toHaveLength(2);
});

test('the same person in two tabs plays from either', async ({ device }) => {
  const [ana, mia] = [await device(), await device()];
  const url = await ana.open('Ana');
  await ana.add('Leo');
  await mia.page.goto(url);
  const other = await ana.context.newPage();
  await other.goto(url);
  await expect(other.getByRole('button', { name: 'Open the packs' })).toBeVisible();
  // With Leo on her own phone, it's always the turn of somebody there.
  await ana.start();
  await expect(other.getByRole('grid')).toBeVisible();
  await ana.card(0).click();
  const second = other.getByRole('grid').locator('[data-place="1"]');
  await expect(other.getByRole('grid').locator('[data-place="0"]')).not.toHaveAccessibleName(
    /face down$/,
  );
  await second.click();
  await expect(ana.card(1)).not.toHaveAccessibleName(/face down$/);
  // One of them closed, she's still here.
  await other.close();
  await expect(mia.page.getByText('away')).toHaveCount(0);
  expect(mia.view.seats).toHaveLength(2);
});

test('the host leaves, and the room goes on with another one', async ({ device }) => {
  const [ana, leo, mia] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await ana.page.getByRole('button', { name: 'Room options' }).click();
  await ana.page.getByRole('button', { name: 'Leave the room' }).click();
  await expect(ana.page.getByRole('link', { name: 'Go home' })).toBeVisible();
  await expect(mia.page.getByText('Waiting for Leo to start')).toBeVisible();
  await leo.start();
  await expect(mia.board).toBeVisible();
});

test('whoever leaves in the middle of a match lets it go on, or ends it', async ({ device }) => {
  const [ana, leo, mia] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await ana.start();
  const [first, ...others] = (await inTurn(ana, leo, mia)) as [Device, Device, Device];
  const leave = async ({ page }: typeof ana): Promise<void> => {
    await page.getByRole('button', { name: 'Reactions and room' }).click();
    await page.getByRole('button', { name: 'Leave the room' }).click();
  };
  await leave(first);
  const [second, last] = (await inTurn(...others)) as [Device, Device];
  await leave(second);
  await expect(last.page.getByRole('list', { name: 'How it ended' })).toBeVisible();
});

test('on another phone, with the host’s word, the seat is given back', async ({ device }) => {
  const [ana, leo, spare] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await leo.page.close();
  await spare.page.goto(url);
  await expect(spare.page.getByText('away')).toBeVisible({ timeout: 10_000 });
  await spare.page.getByRole('button', { name: /Leo/ }).click();
  await spare.page.getByRole('button', { name: 'That’s me, on another phone' }).click();
  await expect(ana.page.getByText(/Somebody on another phone says they’re Leo/)).toBeVisible();
  await ana.page.getByRole('button', { name: 'Yes, it’s them' }).click();
  await expect(spare.page.getByRole('button', { name: 'Add someone here' })).toBeVisible();
  expect(spare.view.seats.filter(({ mine }) => mine).map(({ name }) => name)).toEqual(['Leo']);
});

test('whoever arrives during a match watches it, and plays the next one', async ({ device }) => {
  const [ana, mia] = [await device(), await device()];
  const url = await ana.open('Ana');
  await ana.add('Leo');
  await ana.start();
  await expect(ana.board).toBeVisible();
  await mia.page.goto(url);
  await expect(mia.board).toBeVisible();
  await mia.page.getByRole('button', { name: 'Take a seat for the next match' }).click();
  const dialog = mia.page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Mia');
  await dialog.getByRole('button', { name: 'I’m in' }).click();
  await expect(dialog).toBeHidden();
  await ana.page.getByRole('button', { name: 'Reactions and room' }).click();
  await ana.page.getByRole('button', { name: 'End the match' }).click();
  for (const { page, board } of [ana, mia]) {
    await expect(
      page.getByRole('region', { name: 'Players' }).getByText('Mia', { exact: true }),
    ).toBeVisible();
    await expect(board).toHaveCount(0);
  }
});

test('the new version is asked for once, though the old page comes again for a while', async ({
  device,
}) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.start();
  await expect(ana.board).toBeVisible();
  const before = await ana.cards();
  // A release: the server is already the new one, and the next page that's served isn't yet.
  let opened = 0;
  await ana.page.routeWebSocket(/\/api\/live$/, (socket) => {
    opened += 1;
    if (opened > 2) {
      socket.connectToServer();
      return;
    }
    socket.onMessage(() => {
      socket.send(JSON.stringify({ kind: 'bye', why: 'reload' }));
    });
  });
  await ana.page.reload();
  await ana.page.getByRole('button', { name: 'Try again' }).click();
  await expect(ana.page.getByText('Getting it.')).toBeVisible();
  await expect(ana.board).toBeVisible({ timeout: 10_000 });
  expect(opened).toBe(3);
  expect(await ana.cards()).toEqual(before);
  expect(await ana.page.evaluate(() => sessionStorage.length)).toBe(0);
});
