import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createScheduleServer } from './http';
import { createScheduleService, ScheduleRequestError } from './schedule';

const config = join(homedir(), '.config', 'slate', 'server.env');
if (existsSync(config)) process.loadEnvFile(config);
const apiKey = process.env.BALLDONTLIE_API_KEY?.trim();
if (!apiKey) {
  console.error('Set BALLDONTLIE_API_KEY on the server or in ~/.config/slate/server.env.');
  process.exit(1);
}
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);
const getGames = createScheduleService({ apiKey });

function diagnostic(error: unknown) {
  if (error instanceof ScheduleRequestError) {
    const status = error.reason;
    if (status === 'local-limit') return 'Local request limit reached.';
    if (Number.isInteger(status) && status >= 100 && status <= 599)
      return `Upstream HTTP ${status}.`;
  }
  if (error instanceof Error && error.name === 'TimeoutError') return 'Upstream timeout.';
  return 'Invalid or unavailable schedule.';
}

createScheduleServer(async () => {
  try {
    return await getGames.snapshot();
  } catch (error) {
    // Never log exception messages, request headers or provider payloads.
    console.error('Schedule refresh failed.', diagnostic(error));
    throw error;
  }
}).listen(port, host, () => {
  console.log(`Slate schedule server listening at http://${host}:${port}/schedule`);
});
