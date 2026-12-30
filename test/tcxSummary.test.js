import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTcxSummary } from '../public/js/utils/tcxSummary.js';

/**
 * A synthetic TCX: elements carry `prefix` (e.g. `ns3:`), the activity holds
 * `inner` after its `<Id>`.
 *
 * @param {string} inner
 * @param {{ prefix?: string, sport?: string }} [options]
 */
function tcx(inner, { prefix = '', sport = 'Running' } = {}) {
  const p = prefix;
  const ns = prefix ? `xmlns:${prefix.slice(0, -1)}` : 'xmlns';
  return `<?xml version="1.0" encoding="UTF-8"?>
<${p}TrainingCenterDatabase ${ns}="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <${p}Activities><${p}Activity ${p}Sport="${sport}">
    <${p}Id>2000-01-01T08:00:00.000Z</${p}Id>
    ${inner.replaceAll('<', `<${p}`).replaceAll(`<${p}/`, `</${p}`)}
  </${p}Activity></${p}Activities>
  <${p}Author xsi:type="Application_t"><${p}Name>Polar Flow</${p}Name></${p}Author>
</${p}TrainingCenterDatabase>`;
}

/** A lap as the watch writes it, with a trackpoint whose distance must not count. */
function lap({ seconds = '600', metres = '2000', calories = '150', avg = '150', max = '165' } = {}) {
  return `<Lap StartTime="2000-01-01T08:00:00.000Z">
    <TotalTimeSeconds>${seconds}</TotalTimeSeconds>
    <DistanceMeters>${metres}</DistanceMeters>
    <Calories>${calories}</Calories>
    <AverageHeartRateBpm><Value>${avg}</Value></AverageHeartRateBpm>
    <MaximumHeartRateBpm><Value>${max}</Value></MaximumHeartRateBpm>
    <Track><Trackpoint><Time>2000-01-01T08:00:01.000Z</Time><DistanceMeters>9999</DistanceMeters></Trackpoint></Track>
  </Lap>`;
}

const CREATOR = '<Creator xsi:type="Device_t"><Name>Polar Pacer</Name></Creator>';

const SUMMARY = {
  start: '2000-01-01T08:00:00.000Z',
  sport: 'Running',
  duration: 1200,
  distance: 4000,
  calories: 300,
  heartRate: { average: 155, maximum: 170 },
  device: 'Polar Pacer',
};

const TWO_LAPS = lap() + lap({ avg: '160', max: '170' }) + CREATOR;

test('readTcxSummary sums the laps and reads start, sport and device', () => {
  assert.deepEqual(readTcxSummary(tcx(TWO_LAPS)), SUMMARY);
});

test('a namespace prefix reads the same', () => {
  assert.deepEqual(readTcxSummary(tcx(TWO_LAPS, { prefix: 'ns3:' })), SUMMARY);
});

test('calories are summed over several laps', () => {
  const xml = tcx(lap({ calories: '100' }) + lap({ calories: '120' }) + lap({ calories: '80' }));
  assert.equal(readTcxSummary(xml).calories, 300);
});

test('without <Creator> there is no device, and the Author is not taken for one', () => {
  assert.equal(readTcxSummary(tcx(lap())).device, null);
  assert.equal(readTcxSummary(tcx(`${lap()}<Creator><Name> </Name></Creator>`)).device, null);
});

test('missing or unreadable numbers are null, never NaN', () => {
  const summary = readTcxSummary(tcx(lap({ seconds: '', metres: 'abc', calories: 'x', avg: '', max: 'NaN' })));
  assert.deepEqual(summary, {
    ...SUMMARY,
    duration: null,
    distance: null,
    calories: null,
    heartRate: { average: null, maximum: null },
    device: null,
  });
});

test('an unreadable lap value is skipped, the others still count', () => {
  const summary = readTcxSummary(tcx(lap({ calories: 'x', avg: '' }) + lap({ calories: '120', avg: '160' })));
  assert.equal(summary.calories, 120);
  assert.equal(summary.heartRate.average, 160);
  assert.equal(summary.distance, 4000);
});

test('a TCX without <Id>, Sport or laps', () => {
  const xml = '<TrainingCenterDatabase><Activities><Activity></Activity></Activities></TrainingCenterDatabase>';
  assert.deepEqual(readTcxSummary(xml), {
    start: null,
    sport: null,
    duration: null,
    distance: null,
    calories: null,
    heartRate: { average: null, maximum: null },
    device: null,
  });
});
