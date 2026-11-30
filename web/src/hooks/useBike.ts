import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Bike } from '../db';

/**
 * The user's bike profile.
 * `undefined` while loading, `null` when no bike has been set up yet.
 */
export function useBike(): Bike | null | undefined {
  return useLiveQuery(async () => (await db.bikes.orderBy('id').first()) ?? null, []);
}
