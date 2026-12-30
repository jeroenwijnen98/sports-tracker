import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** @typedef {import('../src/services/strongerApi.ts').StrongerRequest} StrongerRequest */
/** @typedef {{ id: string, files: string[] } & Record<string, unknown>} Recording */

/** @type {string} */
let dir;
/** @type {typeof import('../src/services/strongerSync.ts')} */
let sync;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'sports-tracker-'));
  process.env.SPORTS_DATA_DIR = dir;
  // Imported only now, so the caches resolve their paths from the temp directory
  sync = await import('../src/services/strongerSync.ts');
});

after(async () => {
  await rm(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  await rm(join(dir, 'exercises.json'), { force: true });
  await rm(join(dir, 'deletedExercises.json'), { force: true });
  await rm(join(dir, 'tcx'), { recursive: true, force: true });
  await rm(join(dir, 'gpx'), { recursive: true, force: true });
});

/** @type {(id: string, more?: Record<string, unknown>) => Recording} */
const recording = (id, more = {}) => ({
  id, sport: 'RUNNING', startedAt: '2000-01-01T07:00:00.000Z', distance: 5000, duration: 1800,
  averageHeartRate: 140, maximumHeartRate: 160, files: ['tcx'], sessionId: null, ...more,
});

/** A TCX whose elements all carry `prefix`, as some exporters write them. */
const tcx = (prefix = '') => `<${prefix}TrainingCenterDatabase><${prefix}Activities><${prefix}Activity>` +
  `<${prefix}Lap><${prefix}Calories>102</${prefix}Calories></${prefix}Lap>` +
  `<${prefix}Lap><${prefix}Calories>0</${prefix}Calories></${prefix}Lap>` +
  `<${prefix}Creator xsi:type="Device_t"><${prefix}Name>Polar Pacer</${prefix}Name></${prefix}Creator>` +
  `</${prefix}Activity></${prefix}Activities></${prefix}TrainingCenterDatabase>`;
const TCX = tcx();

/**
 * A fake Stronger holding `recordings`, each with the TCX `xml`. A path in
 * `failing` throws.
 * @param {Recording[]} recordings
 * @param {{ failing?: string[], log?: string[], xml?: string }} [options]
 * @returns {StrongerRequest}
 */
function fakeStronger(recordings, { failing = [], log = [], xml = TCX } = {}) {
  return async (path) => {
    log.push(path);
    if (failing.includes(path)) throw new Error('Stronger answered 500');
    if (path === '/api/recordings') return Response.json(recordings);
    for (const { id, files } of recordings) {
      if (path === `/api/recordings/${id}/tcx` && files.includes('tcx')) return new Response(xml);
      if (path === `/api/recordings/${id}/gpx` && files.includes('gpx')) return new Response(`<gpx id="${id}"/>`);
    }
    throw new Error(`Stronger answered 404 to ${path}`);
  };
}

/** @type {(type: string, id: string) => Promise<string | null>} */
async function cachedXml(type, id) {
  return readFile(join(dir, type, `${id}.xml`), 'utf-8').catch(() => null);
}

/** @returns {Promise<any[]>} */
async function cached() {
  return JSON.parse(await readFile(join(dir, 'exercises.json'), 'utf-8'));
}

test('a recording becomes an exercise as Polar hands it over, with its TCX and GPX', async () => {
  const result = await sync.syncFromStronger(fakeStronger([recording('12', { files: ['tcx', 'gpx'] })]));

  assert.deepEqual(result, { listed: 1, added: 1, failed: [] });
  assert.deepEqual(await cached(), [{
    // A number, as every id Polar gave is
    id: 12, 'start-time': '2000-01-01T07:00:00.000Z', duration: 'PT1800S', 'detailed-sport-info': 'RUNNING',
    'has-route': true, distance: 5000, 'heart-rate': { average: 140, maximum: 160 }, calories: 102, device: 'Polar Pacer',
  }]);
  assert.equal(await cachedXml('tcx', '12'), TCX);
  assert.equal(await cachedXml('gpx', '12'), '<gpx id="12"/>');
});

test('a TCX whose elements carry a namespace prefix still gives the device and the calories', async () => {
  await sync.syncFromStronger(fakeStronger([recording('13')], { xml: tcx('ns3:') }));

  const [exercise] = await cached();
  assert.equal(exercise.device, 'Polar Pacer');
  assert.equal(exercise.calories, 102);
});

test('what the watch did not know is left out', async () => {
  await sync.syncFromStronger(fakeStronger([
    recording('import-a', { distance: null, averageHeartRate: null, maximumHeartRate: null, files: [] }),
  ]));

  assert.deepEqual(await cached(), [{
    id: 'import-a', 'start-time': '2000-01-01T07:00:00.000Z', duration: 'PT1800S',
    'detailed-sport-info': 'RUNNING', 'has-route': false,
  }]);
});

test('an exercise already stored is left as it is and asked for no more', async () => {
  // Polar's own ids are stored as numbers
  const stored = [{ id: 7, 'start-time': '2000-01-01T08:00:00', duration: 'PT30M', 'detailed-sport-info': 'RUNNING' }];
  await writeFile(join(dir, 'exercises.json'), JSON.stringify(stored));
  /** @type {string[]} */
  const log = [];

  const result = await sync.syncFromStronger(fakeStronger([recording('7')], { log }));

  assert.deepEqual(result, { listed: 1, added: 0, failed: [] });
  assert.deepEqual(log, ['/api/recordings']);
  assert.deepEqual(await cached(), stored);
});

test('a recording whose file fails is not added, and the next sync adds it', async () => {
  const recordings = [recording('1', { files: ['tcx', 'gpx'] }), recording('2')];
  const failed = ['/api/recordings/1/gpx'];

  assert.deepEqual(await sync.syncFromStronger(fakeStronger(recordings, { failing: failed })), { listed: 2, added: 1, failed });
  assert.deepEqual((await cached()).map((e) => e.id), [2]);

  /** @type {string[]} */
  const log = [];
  assert.equal((await sync.syncFromStronger(fakeStronger(recordings, { log }))).added, 1);
  assert.deepEqual((await cached()).map((e) => e.id), [2, 1]);
  // The TCX that did arrive is not fetched again
  assert.deepEqual(log, ['/api/recordings', '/api/recordings/1/gpx']);
});

test('an exercise the user deleted here stays away', async () => {
  await writeFile(join(dir, 'deletedExercises.json'), JSON.stringify(['4']));
  await mkdir(join(dir, 'tcx'), { recursive: true });
  await writeFile(join(dir, 'tcx', '4.xml'), TCX);

  assert.equal((await sync.syncFromStronger(fakeStronger([recording('4'), recording('5')]))).added, 1);
  assert.deepEqual((await cached()).map((e) => e.id), [5]);
});

test('a Stronger that does not answer fails the sync, with the archive untouched', async () => {
  await assert.rejects(sync.syncFromStronger(fakeStronger([], { failing: ['/api/recordings'] })), /Stronger answered 500/);
  assert.equal(await readFile(join(dir, 'exercises.json'), 'utf-8').catch(() => null), null);
});

for (const file of ['exercises.json', 'deletedExercises.json']) {
  test(`an unreadable ${file} fails the sync before anything is asked`, async () => {
    await writeFile(join(dir, file), '[{"id": "1"');
    /** @type {string[]} */
    const log = [];

    await assert.rejects(sync.syncFromStronger(fakeStronger([recording('2')], { log })), { name: 'CorruptCacheError' });
    assert.deepEqual(log, []);
    assert.equal(await readFile(join(dir, file), 'utf-8'), '[{"id": "1"');
  });
}
