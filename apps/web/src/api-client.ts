import type { HttpRefusal } from '@playtypus/protocol/http';

export type Answer<T> =
  | { readonly ok: true; readonly body: T }
  | { readonly ok: false; readonly error: HttpRefusal | 'offline' };

const refusals: ReadonlySet<unknown> = new Set<HttpRefusal>([
  'invalid',
  'notFound',
  'tooMuch',
  'full',
  'busy',
]);

/** A call to the API from the browser, on this same origin. Not reaching it is one more refusal: `offline`. */
export const callApi = async <T = unknown>(
  method: 'DELETE' | 'GET' | 'POST' | 'PUT',
  path: string,
  body: object = {},
): Promise<Answer<T>> => {
  let response: Response;
  try {
    response = await fetch(
      `/api${path}`,
      method === 'GET'
        ? { cache: 'no-store' }
        : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
    );
  } catch {
    return { ok: false, error: 'offline' };
  }
  const answer: unknown = await response.json().catch(() => undefined);
  if (response.ok) {
    return { ok: true, body: answer as T };
  }
  const { error } = (answer ?? {}) as { error?: unknown };
  return { ok: false, error: refusals.has(error) ? (error as HttpRefusal) : 'unexpected' };
};
