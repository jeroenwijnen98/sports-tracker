// @ts-check

/** @typedef {import('../../../types/domain.ts').DetailData} DetailData */
/** @typedef {import('../../../types/domain.ts').Lap} Lap */
/** @typedef {import('../../../types/domain.ts').Trackpoint} Trackpoint */
/** @typedef {import('../../../types/domain.ts').Route} Route */
/** @typedef {import('./xmlScan.js').XmlNode} XmlNode */

import { parseXml, child, descendants, text, number } from './xmlScan.js';

/**
 * Detail data from an exercise's TCX, or from its GPX when there is no TCX
 * (the route only, with empty laps and trackpoints). Null with neither.
 *
 * @param {{ tcx?: string | null, gpx?: string | null }} sources
 * @returns {DetailData | null}
 */
export function readDetail({ tcx, gpx }) {
  if (tcx) return readTcx(tcx);
  if (gpx) return readGpx(gpx);
  return null;
}

/**
 * @param {string} xml
 * @returns {DetailData}
 */
function readTcx(xml) {
  /** @type {Lap[]} */
  const laps = [];
  /** @type {Trackpoint[]} */
  const allTrackpoints = [];
  /** @type {Route} */
  const route = [];

  for (const lap of descendants(parseXml(xml), 'Lap')) {
    laps.push({
      index: laps.length + 1,
      duration: number(text(child(lap, 'TotalTimeSeconds'))),
      distance: number(text(child(lap, 'DistanceMeters'))),
      avgHR: number(text(child(child(lap, 'AverageHeartRateBpm'), 'Value'))),
      maxHR: number(text(child(child(lap, 'MaximumHeartRateBpm'), 'Value'))),
    });

    for (const tp of descendants(lap, 'Trackpoint')) {
      const position = child(tp, 'Position');
      const lat = number(text(child(position, 'LatitudeDegrees')));
      const lon = number(text(child(position, 'LongitudeDegrees')));
      if (lat !== null && lon !== null) route.push([lat, lon]);

      allTrackpoints.push({
        time: text(child(tp, 'Time')),
        lat,
        lon,
        heartRate: number(text(child(child(tp, 'HeartRateBpm'), 'Value'))),
        speed: speedOf(tp),
        distance: number(text(child(tp, 'DistanceMeters'))),
        cadence: number(text(child(tp, 'Cadence'))),
      });
    }
  }

  return { laps, allTrackpoints, route };
}

/**
 * A trackpoint's speed from its Extensions > TPX > Speed, whatever prefix
 * each of them carries.
 *
 * @param {XmlNode} tp
 * @returns {number | null}
 */
function speedOf(tp) {
  for (const tpx of descendants(tp, 'TPX')) {
    const speed = number(text(child(tpx, 'Speed')));
    if (speed !== null) return speed;
  }
  return null;
}

/**
 * @param {string} xml
 * @returns {DetailData}
 */
function readGpx(xml) {
  /** @type {Route} */
  const route = [];
  for (const trkpt of descendants(parseXml(xml), 'trkpt')) {
    const lat = number(trkpt.attrs.lat);
    const lon = number(trkpt.attrs.lon);
    if (lat !== null && lon !== null) route.push([lat, lon]);
  }
  return { laps: [], allTrackpoints: [], route };
}
