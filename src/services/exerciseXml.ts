import { recordingPath } from './strongerApi.ts';
import type { StrongerRequest } from './strongerApi.ts';
import { isXmlType, readXml, writeXml } from './exerciseArchive.ts';

/**
 * What `GET /api/exercises/:id/:type` answers: the XML, a 404 when neither the
 * cache nor Stronger has it, or `not-xml` when `type` is neither
 * `tcx` nor `gpx`, so the route falls through to the next handler.
 */
export type ExerciseXml =
  | { status: 'found'; xml: string }
  | { status: 'unavailable' }
  | { status: 'not-xml' };

/**
 * An exercise's TCX or GPX, read from the server-side XML cache. Sync secures
 * detail data itself, so Stronger is only a last resort here: its answer is
 * written to the archive (which classifies the heart rate sensor) and served,
 * and a failure there means the XML is unavailable.
 */
export async function readExerciseXml(request: StrongerRequest, type: string, id: string): Promise<ExerciseXml> {
  if (!isXmlType(type)) return { status: 'not-xml' };

  const cached = await readXml(type, id);
  if (cached) return { status: 'found', xml: cached };

  try {
    const xml = await (await request(recordingPath(id, type))).text();
    await writeXml(type, id, xml);
    console.log(`[Stronger] Fetched & cached ${type.toUpperCase()} for ${id}`);
    return { status: 'found', xml };
  } catch {
    // Stronger does not have it either
    return { status: 'unavailable' };
  }
}
