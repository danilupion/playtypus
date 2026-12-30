import type { HttpRefusal } from '@playtypus/protocol/http';
import type { z } from 'zod';

const STATUS: Readonly<Record<HttpRefusal, number>> = {
  invalid: 400,
  notFound: 404,
  tooMuch: 429,
  full: 503,
  busy: 503,
  unexpected: 500,
};

/** Thrown inside a route to refuse the request. */
export class Refusal extends Error {
  readonly status: number;

  constructor(readonly key: HttpRefusal) {
    super(key);
    this.status = STATUS[key];
  }
}

/** Reads what a request sent; refuses it as `invalid` when it isn't what the schema says. */
export const parse = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Refusal('invalid');
  }
  return result.data;
};
