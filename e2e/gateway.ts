import type { Duplex } from 'node:stream';

// Stands in for production's gateway: /api goes to the API and the rest to the web app, on one origin, WebSockets too,
// and the client's address is added to X-Forwarded-For. Every test's browser is on this machine, so each says which
// visitor it plays in CLIENT_HEADER, or they would share what an address may do. A socket can't carry that header: it's
// told by its cookie, so each device seems to be at a home of its own.
import { createHash } from 'node:crypto';
import { createServer, request as forward, type IncomingMessage, type Server } from 'node:http';

import { STACKS, WEB_PORT } from './env.ts';

const CLIENT_HEADER = 'x-e2e-client';

const addressOf = (incoming: IncomingMessage): string => {
  const { [CLIENT_HEADER]: client, cookie = '' } = incoming.headers;
  if (typeof client === 'string') {
    return client;
  }
  const digits = createHash('sha256').update(cookie).digest('hex');
  // The documentation's range (RFC 3849).
  return `2001:db8:${digits.slice(0, 4)}:${digits.slice(4, 8)}::1`;
};

/** The sockets each device has open, by its cookie, to be able to cut them. */
const sockets = new Map<string, Set<() => void>>();
const deviceOf = ({ headers }: IncomingMessage): string =>
  /(?:^|;\s*)playtypus=([^;]*)/.exec(headers.cookie ?? '')?.[1] ?? '';

export const startGateway = ({ gateway, api }: { gateway: number; api: number }): Server => {
  const pass = (incoming: IncomingMessage) => {
    const path = incoming.url ?? '/';
    const { [CLIENT_HEADER]: _, ...headers } = incoming.headers;
    return forward({
      host: '127.0.0.1',
      port: path.startsWith('/api/') ? api : WEB_PORT,
      method: incoming.method,
      path,
      headers: { ...headers, 'x-forwarded-for': addressOf(incoming) },
      // A connection for each request: one kept open may just have been closed at the other end.
      agent: false,
    });
  };

  const server = createServer((incoming, outgoing) => {
    if (incoming.url === '/gateway-healthz') {
      outgoing.end('ok');
      return;
    }
    // The network going away: whoever asks for it loses their sockets, and nobody says goodbye.
    if (incoming.url === '/gateway-cut') {
      const cut = sockets.get(deviceOf(incoming)) ?? new Set();
      for (const hangUp of cut) {
        hangUp();
      }
      outgoing.end(String(cut.size));
      return;
    }
    const upstream = pass(incoming);
    upstream.on('response', (answer) => {
      outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(outgoing);
    });
    upstream.on('error', () => {
      if (!outgoing.headersSent) {
        outgoing.writeHead(502);
      }
      outgoing.end();
    });
    incoming.pipe(upstream);
  });

  server.on('upgrade', (incoming: IncomingMessage, browser: Duplex) => {
    const mine = sockets.get(deviceOf(incoming)) ?? new Set();
    sockets.set(deviceOf(incoming), mine);
    const hangUp = (): void => {
      browser.destroy();
    };
    mine.add(hangUp);
    browser.on('close', () => mine.delete(hangUp));
    const upstream = pass(incoming);
    const headOf = ({ statusCode, statusMessage, rawHeaders }: IncomingMessage): string => {
      const lines = [`HTTP/1.1 ${statusCode} ${statusMessage}`];
      for (let index = 0; index < rawHeaders.length; index += 2) {
        lines.push(`${rawHeaders[index]}: ${rawHeaders[index + 1]}`);
      }
      return `${lines.join('\r\n')}\r\n\r\n`;
    };
    browser.on('error', () => upstream.destroy());
    upstream.on('error', () => browser.destroy());
    upstream.on('response', (answer) => {
      browser.write(headOf(answer));
      answer.pipe(browser);
    });
    upstream.on('upgrade', (answer, socket, head) => {
      browser.write(headOf(answer));
      browser.write(head);
      socket.pipe(browser).pipe(socket);
      socket.on('error', () => browser.destroy());
      browser.on('close', () => socket.destroy());
      socket.on('close', () => browser.destroy());
    });
    upstream.end();
  });
  return server.listen(gateway);
};

if (import.meta.main) {
  startGateway(STACKS.main);
}
