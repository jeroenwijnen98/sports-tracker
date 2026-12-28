import 'dotenv/config';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every file-backed store lives under this directory. Tests point
// SPORTS_DATA_DIR at a temp directory so they never touch the real data.
export const DATA_DIR: string = process.env.SPORTS_DATA_DIR
  ? resolve(process.env.SPORTS_DATA_DIR)
  : join(dirname(fileURLToPath(import.meta.url)), 'data');

const port = process.env.PORT || 3000;

export const config = {
  port,
  // Empty when .env does not name them; the app then says it is not paired.
  stronger: {
    host: process.env.STRONGER_HOST ?? '',
    secret: process.env.STRONGER_SECRET ?? '',
  },
};
