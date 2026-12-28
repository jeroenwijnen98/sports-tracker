/**
 * Standalone sync script: pulls recordings from Stronger into the server-side
 * JSON cache, the same way /api/exercises does.
 * Runs without the Express server, used by sleepwatcher.
 */

import 'dotenv/config';
import { syncFromStronger } from '../src/services/strongerSync.ts';
import { isPaired, strongerRequest } from '../src/services/strongerApi.ts';
import { list } from '../src/services/exerciseArchive.ts';

async function main(): Promise<void> {
  if (!isPaired()) {
    console.log('[sync] No STRONGER_HOST and STRONGER_SECRET in .env, skipping');
    return;
  }

  console.log('[sync] Reading recordings from Stronger...');
  const { listed, added, failed } = await syncFromStronger(strongerRequest);

  const cached = await list();
  console.log(`[sync] ${listed} in Stronger; added ${added} new exercises to cache (${cached.length} total)`);

  // run.sh appends this to logs/sync.log; the next sync tries these again
  if (failed.length > 0) {
    console.log(`[sync] ${failed.length} fetches failed:`);
    for (const path of failed) console.log(`[sync]   failed: ${path}`);
  }
}

main().catch((err) => {
  console.error('[sync] Error:', err.message);
  process.exit(1);
});
