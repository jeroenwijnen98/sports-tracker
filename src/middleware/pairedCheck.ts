import type { Request, Response, NextFunction } from 'express';
import { isPaired } from '../services/strongerApi.ts';

/** Answers 401 while `.env` does not pair this app with Stronger. */
export function pairedCheck(_req: Request, res: Response, next: NextFunction): void {
  if (isPaired()) return next();
  res.status(401).json({ error: 'Niet gekoppeld aan Stronger' });
}
