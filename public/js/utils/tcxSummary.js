// @ts-check

import { parseXml, child, descendants, text, number } from './xmlScan.js';

/**
 * What a TCX says about its exercise as a whole. Every field is null when the
 * TCX does not give it; a number is never `NaN`.
 *
 * @typedef {object} TcxSummary
 * @property {string | null} start The activity's `<Id>`, its start time as
 *   written.
 * @property {string | null} sport The activity's `Sport` attribute
 *   (`Running`, `Biking`, …).
 * @property {number | null} duration Seconds, summed over the laps.
 * @property {number | null} distance Metres, summed over the laps.
 * @property {number | null} calories Summed over the laps.
 * @property {{ average: number | null, maximum: number | null }} heartRate
 *   The mean of the laps' averages and the highest of their maximums.
 * @property {string | null} device The recording device, `<Creator><Name>`.
 */

/**
 * Read a TCX's summary: start, sport, totals over its laps, heart rate and the
 * recording device. Elements are found by local name, so any namespace prefix
 * reads the same. Pure, no DOM.
 *
 * @param {string} xml
 * @returns {TcxSummary}
 */
export function readTcxSummary(xml) {
  const root = parseXml(xml);
  const activity = descendants(root, 'Activity')[0] ?? null;
  const laps = descendants(root, 'Lap');
  // The readable numbers of every lap's `name` element (or its `inner` child)
  /** @type {(name: string, inner?: string) => number[]} */
  const values = (name, inner) => laps
    .map((lap) => number(text(inner ? child(child(lap, name), inner) : child(lap, name))))
    .filter((n) => n !== null);
  const averages = values('AverageHeartRateBpm', 'Value');
  const maximums = values('MaximumHeartRateBpm', 'Value');

  return {
    start: text(child(activity, 'Id')) || null,
    sport: activity?.attrs.Sport || null,
    duration: sum(values('TotalTimeSeconds')),
    distance: sum(values('DistanceMeters')),
    calories: sum(values('Calories')),
    heartRate: {
      average: averages.length ? averages.reduce((a, b) => a + b, 0) / averages.length : null,
      maximum: maximums.length ? Math.max(...maximums) : null,
    },
    device: text(child(child(activity, 'Creator'), 'Name')) || null,
  };
}

/**
 * @param {number[]} ns
 * @returns {number | null} Null for no numbers.
 */
function sum(ns) {
  return ns.length ? ns.reduce((a, b) => a + b, 0) : null;
}
