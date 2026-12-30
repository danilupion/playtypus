import type { HttpRefusal, Lobby, Me, NewRoom } from '@playtypus/protocol/http';
import type { FastifyBaseLogger, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import cookie from '@fastify/cookie';
import websocket from '@fastify/websocket';
import { guestInput } from '@playtypus/protocol/http';
import Fastify from 'fastify';
import { z } from 'zod';

import type { Devices } from './devices/store.js';
import type { Hub } from './rooms/hub.js';

import { deviceCookie } from './devices/cookie.js';
import { limits } from './limits.js';
import { attend } from './live/socket.js';
import { createRateLimiter } from './rate-limit.js';
import { parse, Refusal } from './refusal.js';
import { networkOf, visitorAddress } from './visitor.js';
import { codeOf } from './writer.js';

export interface AppOptions {
  loggerInstance?: FastifyBaseLogger;
  appOrigin: string;
  devices: Devices;
  hub: Hub;
}

const HOUR = 60 * 60_000;
const guestPath = z.object({ id: z.uuid() });

/** The API (ADR-0001): everything under `/api`, on the app's own origin, plus a liveness probe. */
export const buildApp = async ({
  loggerInstance,
  appOrigin,
  devices,
  hub,
}: AppOptions): Promise<FastifyInstance> => {
  const app = Fastify({
    ...(loggerInstance ? { loggerInstance } : { logger: false }),
    // Longer than a gateway's usual idle timeout (60 s), so the gateway closes idle connections first.
    keepAliveTimeout: 75_000,
    bodyLimit: limits.messageBytes,
  });
  const { name: cookieName, options: cookieOptions } = deviceCookie(appOrigin);

  const newDevices = createRateLimiter({ limit: limits.newDevicesAnHour, windowMs: HOUR });
  const newRooms = createRateLimiter({ limit: limits.rooms.perAddressAnHour, windowMs: HOUR });
  const writes = createRateLimiter({ limit: limits.writesAMinute, windowMs: 60_000 });
  const wrongCodes = createRateLimiter({
    limit: limits.wrongCodes.count,
    windowMs: limits.wrongCodes.withinMs,
  });
  const connections = new Map<string, number>();

  const refuse = async (
    reply: FastifyReply,
    status: number,
    error: HttpRefusal,
  ): Promise<FastifyReply> => reply.code(status).send({ error });

  app.setErrorHandler(async (error, request, reply) => {
    if (error instanceof Refusal) {
      return refuse(reply, error.status, error.key);
    }
    const { statusCode } = (error ?? {}) as { statusCode?: unknown };
    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      return refuse(reply, statusCode, 'invalid');
    }
    request.log.error(codeOf(error), 'Failed');
    return refuse(reply, 500, 'unexpected');
  });

  // Liveness only: no database check, so a slow database never restarts it.
  app.get('/healthz', { logLevel: 'silent' }, async () => ({ status: 'ok' }));

  const networkOfRequest = (request: FastifyRequest): string =>
    networkOf(
      visitorAddress(request.headers['x-forwarded-for'], request.socket.remoteAddress) ?? 'unknown',
    );
  const deviceOf = async (request: FastifyRequest): Promise<string | null> => {
    const secret = request.cookies[cookieName];
    return secret === undefined || secret.length > 100 ? null : devices.find(secret);
  };
  /** The device of someone who's writing something, or a refusal. */
  const writer = async (request: FastifyRequest): Promise<string> => {
    const device = await deviceOf(request);
    if (!device) {
      throw new Refusal('notFound');
    }
    if (!writes.hit(device)) {
      throw new Refusal('tooMuch');
    }
    return device;
  };

  await app.register(cookie);
  await app.register(websocket, {
    options: { maxPayload: limits.messageBytes, perMessageDeflate: false },
    // What the app does with those that are open when it closes is the hub's: by then they've been told.
    preClose: (done) => {
      for (const client of app.websocketServer.clients) {
        client.terminate();
      }
      done();
    },
  });

  await app.register(
    async (api) => {
      // JSON only: Fastify also reads text/plain, which another site's form can send without asking first.
      api.removeContentTypeParser('text/plain');
      api.addHook('onRequest', async (request, reply) => {
        void reply.headers({
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'cross-origin-resource-policy': 'same-origin',
          'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
        });
        // Sockets aren't held to the browser's same-origin rule, so this is what keeps other sites out of them.
        const isRead = request.method === 'GET' && request.headers.upgrade === undefined;
        if (!isRead && request.headers.origin !== appOrigin) {
          return refuse(reply, 403, 'invalid');
        }
      });
      api.setNotFoundHandler(async (_request, reply) => refuse(reply, 404, 'notFound'));

      api.post('/me', async (request, reply): Promise<Me> => {
        const known = await deviceOf(request);
        if (known) {
          // Ninety days more, from this visit.
          void reply.setCookie(cookieName, request.cookies[cookieName] ?? '', cookieOptions);
          return { guests: await devices.guests(known) };
        }
        if (!newDevices.hit(networkOfRequest(request))) {
          throw new Refusal('tooMuch');
        }
        const { secret } = await devices.create();
        void reply.setCookie(cookieName, secret, cookieOptions);
        return { guests: [] };
      });

      api.post('/guests', async (request) =>
        devices.add(await writer(request), parse(guestInput, request.body)),
      );
      api.put('/guests/:id', async (request) => {
        const device = await writer(request);
        const { id } = parse(guestPath, request.params);
        const guest = await devices.change(device, id, parse(guestInput, request.body));
        if (!guest) {
          throw new Refusal('notFound');
        }
        return guest;
      });
      api.delete('/guests/:id', async (request, reply) => {
        const device = await writer(request);
        if (!(await devices.remove(device, parse(guestPath, request.params).id))) {
          throw new Refusal('notFound');
        }
        return reply.code(204).send();
      });

      api.get('/rooms', async (): Promise<Lobby> => ({ rooms: hub.listings() }));
      api.post('/rooms', async (request): Promise<NewRoom> => {
        const device = await writer(request);
        if (!newRooms.hit(networkOfRequest(request))) {
          throw new Refusal('tooMuch');
        }
        return { code: await hub.create(device) };
      });

      /** Counts one more connection, of a device or an address, or refuses it. */
      const admit = (key: string, most: number): boolean => {
        const count = connections.get(key) ?? 0;
        if (count >= most) {
          return false;
        }
        connections.set(key, count + 1);
        return true;
      };
      const release = (key: string): void => {
        const count = (connections.get(key) ?? 1) - 1;
        if (count === 0) {
          connections.delete(key);
        } else {
          connections.set(key, count);
        }
      };

      const callers = new WeakMap<FastifyRequest, { device: string; network: string }>();
      api.get(
        '/live',
        {
          websocket: true,
          preValidation: async (request, reply) => {
            const device = await deviceOf(request);
            if (!device) {
              return refuse(reply, 401, 'notFound');
            }
            callers.set(request, { device, network: networkOfRequest(request) });
          },
        },
        (socket, request) => {
          const caller = callers.get(request);
          if (!caller) {
            socket.terminate();
            return;
          }
          const { device, network } = caller;
          const isIn = [
            admit(`d ${device}`, limits.connections.perDevice),
            admit(`a ${network}`, limits.connections.perAddress),
          ];
          socket.on('close', () => {
            if (isIn[0]) {
              release(`d ${device}`);
            }
            if (isIn[1]) {
              release(`a ${network}`);
            }
          });
          if (isIn.includes(false)) {
            socket.send(JSON.stringify({ kind: 'bye', why: 'tooMuch' }));
            socket.close(1000, 'tooMuch');
            return;
          }
          attend(socket, caller, { hub, wrongCodes, log: request.log });
        },
      );
    },
    { prefix: '/api' },
  );

  return app;
};
