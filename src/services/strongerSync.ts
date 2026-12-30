import { z } from 'zod';
import type { Exercise } from '../../types/domain.ts';
import { addExercises, list, readXml, verify, writeXml } from './exerciseArchive.ts';
import type { XmlType } from './exerciseArchive.ts';
import { recordingPath } from './strongerApi.ts';
import type { StrongerRequest } from './strongerApi.ts';
import { readTcxSummary } from '../../public/js/utils/tcxSummary.js';

/** A recording as Stronger lists it (`GET /api/recordings`), only the fields read here. */
const recordingSchema = z.object({
  id: z.string().min(1),
  /** Polar's `detailed-sport-info`, whatever the sport. */
  sport: z.string(),
  startedAt: z.iso.datetime({ offset: true }),
  /** Metres. */
  distance: z.number().nullable(),
  /** Whole seconds. */
  duration: z.number(),
  averageHeartRate: z.number().nullable(),
  maximumHeartRate: z.number().nullable(),
  files: z.array(z.enum(['tcx', 'gpx'])),
});

type Recording = z.infer<typeof recordingSchema>;

export interface SyncResult {
  /** How many recordings Stronger lists. */
  listed: number;
  added: number;
  /** The files not fetched; their recordings are not added, so the next sync tries again. */
  failed: string[];
}

/**
 * Pull every recording Stronger holds that is not stored yet into the exercise
 * archive, with its TCX and GPX. Every sport is taken; the running sport
 * filter lives on the frontend.
 *
 * An exercise is added only once its files are on disk. Stronger keeps every
 * recording, so whatever failed is simply asked for again by the next sync.
 * The archive skips the exercises the user deleted here, and it is verified
 * first: an unreadable one fails the sync with nothing fetched or overwritten.
 */
export async function syncFromStronger(request: StrongerRequest): Promise<SyncResult> {
  await verify();
  const recordings = z.array(recordingSchema).parse(await (await request('/api/recordings')).json());
  const stored = new Set((await list()).map((exercise) => String(exercise.id)));

  const fetched: Exercise[] = [];
  const failed: string[] = [];
  for (const recording of recordings) {
    if (stored.has(recording.id)) continue;
    const { tcx, failedPaths } = await secureFiles(request, recording);
    if (failedPaths.length > 0) failed.push(...failedPaths);
    else fetched.push(toExercise(recording, tcx));
  }
  const added = await addExercises(fetched, { source: 'stronger' });
  return { listed: recordings.length, added, failed };
}

/** Write each file of the recording not in the archive yet; gives the TCX back. */
async function secureFiles(
  request: StrongerRequest,
  recording: Recording,
): Promise<{ tcx: string | null; failedPaths: string[] }> {
  let tcx: string | null = null;
  const failedPaths: string[] = [];
  for (const type of recording.files) {
    const path = recordingPath(recording.id, type);
    try {
      const xml = (await readXml(type, recording.id)) ?? (await fetchXml(request, path, type, recording.id));
      if (type === 'tcx') tcx = xml;
    } catch (err) {
      console.log(`[Stronger] ${path} failed:`, (err as Error).message);
      failedPaths.push(path);
    }
  }
  return { tcx, failedPaths };
}

async function fetchXml(request: StrongerRequest, path: string, type: XmlType, id: string): Promise<string> {
  const xml = await (await request(path)).text();
  await writeXml(type, id, xml);
  return xml;
}

/**
 * A recording as the exercise Polar would have handed over. The device and the
 * calories are not in Stronger's list, so they are read from the TCX through
 * `readTcxSummary`, the one TCX summary reader, as an import reads them; the
 * device is what tells a phone's recording from a watch's.
 */
function toExercise(recording: Recording, tcx: string | null): Exercise {
  const { averageHeartRate: average, maximumHeartRate: maximum } = recording;
  const summary = tcx === null ? null : readTcxSummary(tcx);
  const device = summary?.device ?? undefined;
  const calories = summary?.calories || undefined;
  return {
    id: polarId(recording.id),
    'start-time': recording.startedAt,
    duration: `PT${recording.duration}S`,
    'detailed-sport-info': recording.sport,
    'has-route': recording.files.includes('gpx'),
    ...(recording.distance === null ? {} : { distance: recording.distance }),
    ...(average === null && maximum === null
      ? {}
      : { 'heart-rate': { average: average ?? undefined, maximum: maximum ?? undefined } }),
    ...(calories === undefined ? {} : { calories }),
    ...(device === undefined ? {} : { device }),
  };
}

/**
 * Polar's ids are numbers in its JSON, and so in the archive and as the keys in
 * the browser's store, whatever `Exercise` says. Stronger lists them as text;
 * kept as text, a run the browser already holds would get in a second time.
 */
function polarId(id: string): string {
  return (/^\d+$/.test(id) ? Number(id) : id) as string;
}
