import { config } from '../config.ts';

/** A GET of a path on Stronger, resolving to the Response; a non-2xx status throws. */
export type StrongerRequest = (path: string) => Promise<Response>;

/** Whether `.env` names Stronger and the secret that makes this app one of its paired devices. */
export function isPaired(): boolean {
  return config.stronger.host !== '' && config.stronger.secret !== '';
}

/**
 * Every request to Stronger goes through here. It only ever reads: Stronger is
 * the one that fetches from Polar, and this app takes the recordings from it.
 */
export const strongerRequest: StrongerRequest = async (path) => {
  const { host, secret } = config.stronger;
  const res = await fetch(new URL(path, host), { headers: { 'x-stronger-secret': secret } });
  if (!res.ok) throw new Error(`Stronger answered ${res.status} to ${path}`);
  return res;
};

/** Where Stronger serves one file of a recording. */
export function recordingPath(id: string, type: string): string {
  return `/api/recordings/${encodeURIComponent(id)}/${type}`;
}
