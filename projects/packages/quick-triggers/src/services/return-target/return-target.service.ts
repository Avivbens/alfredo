import type { FastAlfred } from 'fast-alfred';
import { RETURN_TARGET_KEY, RETURN_TARGET_TTL_MS } from '../../config/constants';
import { returnTargetSchema } from '../../models/return-target.schema';
import type { ReturnTarget } from '../../models/return-target.schema';

export type ReturnTargetCache = Pick<FastAlfred['cache'], 'get' | 'setWithTTL' | 'delete'>;

/** The target expires, so a press long after you left full screen never jumps back to that app */
export function rememberReturnTarget(cache: ReturnTargetCache, appId: string): void {
  const target: ReturnTarget = { appId };

  cache.setWithTTL(RETURN_TARGET_KEY, target, { maxAge: RETURN_TARGET_TTL_MS });
}

/**
 * Reading the target also clears it, so one full-screen press serves one return at most.
 * Each cache write syncs the file to disk, so an empty cache stays unwritten.
 */
export function takeReturnTarget(cache: ReturnTargetCache): ReturnTarget | null {
  const stored = cache.get<unknown>(RETURN_TARGET_KEY);
  if (stored === null || stored === undefined) {
    return null;
  }

  cache.delete(RETURN_TARGET_KEY);

  const parsed = returnTargetSchema.safeParse(stored);
  if (!parsed.success) {
    return null;
  }

  return parsed.data;
}
