/**
 * Getting the new version of the page. A release replaces the server some seconds before the pages, so the page that
 * comes may be the old one again: then it's asked for again, for about a minute. How many times are left is kept in the
 * tab, which is all that outlives a reload.
 */
const KEY = 'renewing';
const TIMES = 20;
const EVERY_MS = 3_000;

const left = (): number => {
  try {
    return Number(sessionStorage.getItem(KEY) ?? 0);
  } catch {
    // A browser that keeps nothing: somebody will have to ask each time.
    return 0;
  }
};

const ask = (times: number): void => {
  try {
    sessionStorage.setItem(KEY, String(times));
  } catch {
    // The same.
  }
  location.reload();
};

/** Somebody wants the new version. */
export const renew = (): void => {
  ask(TIMES);
};

export const isRenewing = (): boolean => left() > 0;

/** Asks again in a moment. Returns how to call it off. */
export const keepRenewing = (): (() => void) => {
  const waiting = setTimeout(() => {
    ask(left() - 1);
  }, EVERY_MS);
  return () => {
    clearTimeout(waiting);
  };
};

/** This page and the server understand each other. */
export const renewed = (): void => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // There was nothing.
  }
};
