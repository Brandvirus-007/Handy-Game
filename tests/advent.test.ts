import { describe, expect, it } from 'vitest';
import { defaultSave, sanitize } from '../src/core/storage';
import { ADVENT_DOORS, ADVENT_REWARDS, adventTotals, canOpenDoor, doorsOpenUntil, doorsReady, ensureAdvent, isFrostnacht, openDoor } from '../src/economy/advent';
import { TRAILS } from '../src/game/trails';

describe('Frostnacht advent calendar', () => {
  it('runs in December only', () => {
    expect(isFrostnacht('2026-12-01')).toBe(true);
    expect(isFrostnacht('2026-12-31')).toBe(true);
    expect(isFrostnacht('2026-11-30')).toBe(false);
    expect(isFrostnacht('2027-01-01')).toBe(false);
    expect(doorsOpenUntil('2026-11-30')).toBe(0);
    expect(doorsOpenUntil('2026-12-01')).toBe(1);
    expect(doorsOpenUntil('2026-12-24')).toBe(24);
    expect(doorsOpenUntil('2026-12-30')).toBe(24);
  });

  it('opens one door a day, never early, and missed doors can be caught up', () => {
    const s = defaultSave();
    ensureAdvent(s, '2026-12-03');
    expect(doorsReady(s, '2026-12-03')).toBe(3);
    expect(openDoor(s, 4, '2026-12-03')).toBeNull();
    const bank = s.bank;
    expect(openDoor(s, 1, '2026-12-03')).toEqual(ADVENT_REWARDS[0]);
    expect(s.bank).toBe(bank + (ADVENT_REWARDS[0].coins ?? 0));
    expect(openDoor(s, 1, '2026-12-03')).toBeNull();
    expect(doorsReady(s, '2026-12-03')).toBe(2);
    // Days later the missed doors are still there.
    expect(canOpenDoor(s, 2, '2026-12-28')).toBe(true);
    expect(doorsReady(s, '2026-12-28')).toBe(ADVENT_DOORS - 1);
    // Not outside December.
    expect(openDoor(s, 2, '2027-01-02')).toBeNull();
  });

  it('door 24 gives the Snowflake trail that is not for sale anywhere', () => {
    const s = defaultSave();
    expect(s.trails).not.toContain('snow');
    expect(openDoor(s, 24, '2026-12-24')?.trail).toBe('snow');
    expect(s.trails).toContain('snow');
    const def = TRAILS.find((t) => t.id === 'snow');
    expect(def?.price).toBe(0);
    expect(def?.from).toBe('advent');
  });

  it('starts fresh every December and survives saving', () => {
    const s = defaultSave();
    openDoor(s, 1, '2026-12-01');
    expect(s.advent).toEqual({ year: 2026, opened: [1] });
    const back = sanitize(JSON.parse(JSON.stringify(s)));
    expect(back.advent).toEqual({ year: 2026, opened: [1] });
    ensureAdvent(back, '2027-12-01');
    expect(back.advent).toEqual({ year: 2027, opened: [] });
    expect(sanitize({ advent: { year: 'x', opened: [0, 3, 3, 99, 'a'] } }).advent).toEqual({ year: 0, opened: [3] });
  });

  it('has 24 doors with a reward each', () => {
    expect(ADVENT_REWARDS).toHaveLength(ADVENT_DOORS);
    for (const r of ADVENT_REWARDS) expect((r.coins ?? 0) + (r.diamonds ?? 0)).toBeGreaterThan(0);
    const t = adventTotals();
    expect(t.coins).toBe(3900);
    expect(t.diamonds).toBe(83);
  });
});
