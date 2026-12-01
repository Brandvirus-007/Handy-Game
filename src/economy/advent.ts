import type { SaveData } from '../core/storage';
import type { TrailId } from '../game/trails';
import { grant } from './profile';

/*
 * "Frostnacht": the December event. A door of the advent calendar opens every day from the 1st to the
 * 24th; doors that were missed can still be opened until New Year's Eve. Door 24 holds the Snow
 * trail, which is not available anywhere else.
 */

export const ADVENT_DOORS = 24;

export interface AdventReward {
  coins?: number;
  diamonds?: number;
  trail?: TrailId;
}

const C = (coins: number): AdventReward => ({ coins });
const D = (diamonds: number): AdventReward => ({ diamonds });

/** Door 6 (St. Nicholas) and door 24 (Christmas Eve) are the big ones. */
export const ADVENT_REWARDS: AdventReward[] = [
  C(150), D(3), C(200), D(3), C(250), D(10), C(250), D(3),
  C(300), D(4), C(300), D(5), C(350), D(5), C(350), D(5),
  C(400), D(6), C(400), D(6), C(450), D(8), C(500), { trail: 'snow', diamonds: 25 },
];

/** Month (1–12) and day of a local date key "YYYY-MM-DD". */
const parts = (dateKey: string): [number, number, number] => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return [y, m, d];
};

/** The event runs through all of December. */
export const isFrostnacht = (dateKey: string): boolean => parts(dateKey)[1] === 12;

/** The highest door that is open today (0 outside December). */
export function doorsOpenUntil(dateKey: string): number {
  const [, m, d] = parts(dateKey);
  return m === 12 ? Math.min(ADVENT_DOORS, d) : 0;
}

/** A new December starts a new calendar. */
export function ensureAdvent(s: SaveData, dateKey: string): void {
  if (!isFrostnacht(dateKey)) return;
  const year = parts(dateKey)[0];
  if (s.advent.year !== year) s.advent = { year, opened: [] };
}

export function canOpenDoor(s: SaveData, door: number, dateKey: string): boolean {
  if (door < 1 || door > ADVENT_DOORS || door > doorsOpenUntil(dateKey)) return false;
  return s.advent.year === parts(dateKey)[0] && !s.advent.opened.includes(door);
}

/** Doors that can be opened right now (for the badge in the menu). */
export function doorsReady(s: SaveData, dateKey: string): number {
  let n = 0;
  for (let d = 1; d <= doorsOpenUntil(dateKey); d++) if (canOpenDoor(s, d, dateKey)) n++;
  return n;
}

export function openDoor(s: SaveData, door: number, dateKey: string): AdventReward | null {
  ensureAdvent(s, dateKey);
  if (!canOpenDoor(s, door, dateKey)) return null;
  const r = ADVENT_REWARDS[door - 1];
  s.advent.opened.push(door);
  grant(s, { coins: r.coins, diamonds: r.diamonds });
  if (r.trail && !s.trails.includes(r.trail)) s.trails.push(r.trail);
  return r;
}

/** Everything in the calendar together (shown on the calendar screen). */
export function adventTotals(): { coins: number; diamonds: number } {
  let coins = 0;
  let diamonds = 0;
  for (const r of ADVENT_REWARDS) {
    coins += r.coins ?? 0;
    diamonds += r.diamonds ?? 0;
  }
  return { coins, diamonds };
}
