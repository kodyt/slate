import { createServer } from 'node:http';
import { schedulePayload, type ScheduleSnapshot } from './schedule';

export function createScheduleServer(getSnapshot: () => Promise<ScheduleSnapshot>) {
  return createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    if (request.url !== '/schedule') {
      response.writeHead(404).end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }
    try {
      const { games, asOfMs } = await getSnapshot();
      response.end(JSON.stringify(schedulePayload(games, asOfMs)));
    } catch {
      response.writeHead(503).end(JSON.stringify({ error: 'Schedule unavailable' }));
    }
  });
}
