import { networkOf, visitorAddress } from '@playtypus/visitors/address';
import { createRateLimiter, type RateLimiter } from '@playtypus/visitors/rate-limit';

/** Where Plausible is, as the deployment says. Without it, or with something that makes no sense, nothing is counted. */
export const plausibleFrom = ({
  PLAUSIBLE_URL: url,
}: Readonly<Record<string, string | undefined>>): string | undefined =>
  url && URL.canParse(url) ? new URL(url).origin : undefined;

/** The pages that are counted. An address that isn't one of them may have anything in it, so it isn't. */
export const PAGES: ReadonlySet<string> = new Set([
  '/',
  '/rooms',
  '/r/:code',
  '/r/:code/tv',
  '/credits',
  '/privacy',
]);

/** Which page an address is of, but not which room: its code is the key to it. */
const pageOf = ({ pathname }: URL): string | undefined => {
  const page = pathname.replace(/^\/r\/[^/]+/, '/r/:code');
  return PAGES.has(page) ? page : undefined;
};

const webAddress = (value: unknown): URL | undefined => {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  return url && /^https?:$/.test(url.protocol) ? url : undefined;
};

/** A page being opened, and how long and how far down it was read. Its script can send more. */
const NAMES: ReadonlySet<unknown> = new Set(['pageview', 'engagement']);

/**
 * What Plausible gets of an event: which page of this site, for how long, and which other site led to it. The rest is
 * left out here, whatever the page sends.
 */
export const forPlausible = (event: unknown, host: string): object | undefined => {
  if (typeof event !== 'object' || event === null) {
    return undefined;
  }
  const { n, d, u, r, e, sd, v } = event as Readonly<Record<string, unknown>>;
  const address = webAddress(u);
  const page = address && pageOf(address);
  if (!NAMES.has(n) || address?.host !== host || d !== address.hostname || page === undefined) {
    return undefined;
  }
  const from = webAddress(r);
  const counts = Object.entries({ e, sd, v }).filter(([, count]) => Number.isFinite(count));
  return {
    n,
    d,
    u: address.origin + page,
    r: from && from.host !== host ? from.origin : null,
    ...Object.fromEntries(counts),
  };
};

const MAX_BYTES = 8 * 1024;
const TIMEOUT_MS = 3000;
/** From each address, in an hour: enough for a classroom behind the same one, and little for whoever makes them up. */
const VISITS_AN_HOUR = 600;

const perAddress = createRateLimiter({ limit: VISITS_AN_HOUR, windowMs: 60 * 60_000 });

const reply = (status: number): Response =>
  new Response(null, { status, headers: { 'cache-control': 'no-store' } });

/**
 * Passes on to Plausible what its script counts in a page of this site. With it go the browser's name and the visitor's
 * address, which Plausible needs to tell visits apart and to guess where they're from; it keeps neither. Never the
 * cookies. Counting is best effort: the page is told the same whether it was counted or not.
 */
export const relayEvent = async (
  request: Request,
  plausible: string | undefined,
  send: typeof fetch = fetch,
  visits: RateLimiter = perAddress,
): Promise<Response> => {
  if (!plausible) {
    return reply(404);
  }
  const { headers } = request;
  const host = headers.get('host') ?? '';
  if (webAddress(headers.get('origin'))?.host !== host) {
    return reply(403);
  }
  // A browser always says how long it is.
  const length = Number(headers.get('content-length') ?? Number.NaN);
  if (!(length <= MAX_BYTES)) {
    return reply(413);
  }
  const event = forPlausible(await request.json().catch(() => undefined), host);
  const address = visitorAddress(headers.get('x-forwarded-for') ?? undefined, undefined);
  const browser = headers.get('user-agent');
  if (event && address && browser && visits.hit(networkOf(address))) {
    try {
      const { ok, status } = await send(`${plausible}/api/event`, {
        method: 'POST',
        headers: {
          'content-type': 'text/plain',
          'user-agent': browser,
          'x-forwarded-for': address,
        },
        body: JSON.stringify(event),
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!ok) {
        console.warn(`Plausible answered ${status} to a visit`);
      }
    } catch {
      console.warn('Plausible did not answer to a visit');
    }
  }
  return reply(202);
};
