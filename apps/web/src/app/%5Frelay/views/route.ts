import { plausibleFrom, relayEvent } from '@/statistics/relay';

// Whether visits are counted is the deployment's to say, and not the build's.
export const dynamic = 'force-dynamic';

export const POST = async (request: Request): Promise<Response> =>
  relayEvent(request, plausibleFrom(process.env));
