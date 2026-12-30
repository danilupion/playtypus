import type { Guest, GuestInput, Me } from '@playtypus/protocol/http';

import { type Answer, callApi } from '@/api-client';

let known: Promise<Answer<Me>> | null = null;

/** Says hello to the API, which gives this device its cookie the first time, and its guests every time. */
export const introduce = async (again = false): Promise<Answer<Me>> => {
  if (!known || again) {
    known = callApi<Me>('POST', '/me');
    const answer = await known;
    if (!answer.ok) {
      known = null;
    }
    return answer;
  }
  return known;
};

const remember = async (change: (guests: readonly Guest[]) => readonly Guest[]): Promise<void> => {
  const before = await known;
  if (before?.ok) {
    known = Promise.resolve({ ok: true, body: { guests: change(before.body.guests) } });
  }
};

/** A guest with this name and picture: one this device already has, if there is one, or a new one. */
export const guestLike = async (
  input: GuestInput,
  except: readonly string[] = [],
): Promise<Answer<Guest>> => {
  const me = await introduce();
  if (!me.ok) {
    return me;
  }
  const same = me.body.guests.find(
    ({ id, name, avatar }) =>
      name === input.name && avatar === input.avatar && !except.includes(id),
  );
  if (same) {
    return { ok: true, body: same };
  }
  const answer = await callApi<Guest>('POST', '/guests', input);
  if (answer.ok) {
    await remember((guests) => [answer.body, ...guests]);
  }
  return answer;
};

export const changeGuest = async (id: string, input: GuestInput): Promise<Answer<Guest>> => {
  const answer = await callApi<Guest>('PUT', `/guests/${id}`, input);
  if (answer.ok) {
    await remember((guests) => guests.map((guest) => (guest.id === id ? answer.body : guest)));
  }
  return answer;
};
