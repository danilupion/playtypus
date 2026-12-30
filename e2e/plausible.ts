// Stands in for Plausible: what reaches it can be read at /received, with the headers Plausible looks at.
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

import { PLAUSIBLE_PORT } from './env.ts';

export interface Received {
  address: string | undefined;
  cookie: string | undefined;
  event: Record<string, unknown>;
}

const received: Received[] = [];

createServer(async (request, response) => {
  if (request.url === '/api/event') {
    received.push({
      address: request.headers['x-forwarded-for']?.toString(),
      cookie: request.headers.cookie,
      event: JSON.parse(await text(request)) as Record<string, unknown>,
    });
    response.writeHead(202).end();
  } else {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(received));
  }
}).listen(PLAUSIBLE_PORT, '127.0.0.1');
