import './env';

import { cleanDeletedObjects, cleanDemoUsers } from '@deeplib/data';

import { dataAbstraction } from './data/data-abstraction';
import { initKnex } from './data/knex';

initKnex();

// `--once` runs every job one time and exits, so any cron (a Cloudflare cron
// trigger, a Kubernetes CronJob, GitHub Actions) can run it without a
// long-lived process. Without it, the jobs repeat on their own timers.
const once = process.argv.includes('--once');

async function loop(job: () => Promise<boolean>, intervalMs: number) {
  await job();

  setTimeout(() => void loop(job, intervalMs), intervalMs);
}

if (once) {
  void (async () => {
    const results = [
      await cleanDeletedObjects(dataAbstraction()),
      await cleanDemoUsers(dataAbstraction()),
    ];

    // Close connections so the process can end
    process.exit(results.every(Boolean) ? 0 : 1);
  })();
} else {
  void loop(() => cleanDeletedObjects(dataAbstraction()), 24 * 60 * 60 * 1000);

  // Hourly, 200 at a time: a large backlog clears in days, without a long lock
  void loop(() => cleanDemoUsers(dataAbstraction()), 60 * 60 * 1000);
}
