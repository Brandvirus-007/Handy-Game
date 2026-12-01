import { describe, expect, it } from 'vitest';
import { roundness } from '../src/core/geometry';
import { TUNING } from '../src/game/config';
import { World } from '../src/game/world';
import type { GameEvent } from '../src/game/types';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { MISSION_TEMPLATES } from '../src/economy/defs';
import { defaultSave, sanitize } from '../src/core/storage';

const ring = (n: number, rx: number, ry = rx, wobble = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const w = 1 + wobble * Math.sin(a * 7);
    return { x: 200 + Math.cos(a) * rx * w, y: 300 + Math.sin(a) * ry * w };
  });

const isPerfect = (poly: { x: number; y: number }[]) => {
  const r = roundness(poly);
  const p = TUNING.perfect;
  return r.circularity >= p.circularity && r.spread <= p.spread && r.radius >= p.minRadius;
};

describe('perfect circle', () => {
  it('accepts round loops and slightly squashed ones', () => {
    expect(isPerfect(ring(40, 60))).toBe(true);
    expect(isPerfect(ring(40, 60, 50))).toBe(true);
  });

  it('rejects ovals, squares, wobbly and tiny loops', () => {
    expect(isPerfect(ring(40, 60, 35))).toBe(false);
    expect(isPerfect([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }])).toBe(false);
    expect(isPerfect(ring(60, 60, 60, 0.25))).toBe(false);
    expect(isPerfect(ring(30, 15))).toBe(false);
  });

  it('a perfect loop that catches a shadow scores half as much again and is counted', () => {
    const score = (perfect: boolean) => {
      const w = new World({ width: 420, height: 760, character: 'spark', seed: 7, modifiers: [], meta: {}, daily: false, tutorial: false });
      w.start();
      for (const e of w.enemies) e.dead = true;
      const e = w.spawnDirect('mote', 200, 300);
      e.t = 1;
      w.drainEvents();
      const before = w.run.score;
      (w as unknown as { resolveLoop(p: { x: number; y: number }[], echo: boolean): void }).resolveLoop(perfect ? ring(40, 60) : ring(40, 60, 30), false);
      const loop = w.drainEvents().find((ev) => ev.type === 'loop') as Extract<GameEvent, { type: 'loop' }>;
      return { gained: w.run.score - before, perfect: loop.perfect, count: w.run.perfects };
    };
    const a = score(true);
    const b = score(false);
    expect(a.perfect).toBe(true);
    expect(a.count).toBe(1);
    expect(b.perfect).toBe(false);
    expect(b.count).toBe(0);
    expect(a.gained).toBe(Math.round(b.gained * TUNING.perfect.mult));
  });

  it('has a mission type, an achievement and a saved counter', () => {
    expect(MISSION_TEMPLATES.some((m) => m.type === 'perfect')).toBe(true);
    expect(ACHIEVEMENTS).toContain('perfect');
    const s = defaultSave();
    s.stats.perfects = 7;
    expect(sanitize(JSON.parse(JSON.stringify(s))).stats.perfects).toBe(7);
  });
});

describe('perfect circle with a real finger', () => {
  // Hand-drawn: the radius wobbles slowly, slightly oval, small jitter per point, a point every ~6 units.
  const human = (seed: number, wobble: number, oval: number, jitter: number) => {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const r = 60;
    const n = Math.round((2 * Math.PI * r) / 6);
    const ph = rnd() * 3;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 + wobble * Math.sin(a * 2 + ph));
      return { x: Math.cos(a) * rr * (1 + oval) + rnd() * jitter, y: Math.sin(a) * rr * (1 - oval) + rnd() * jitter };
    });
  };
  const share = (wobble: number, oval: number, jitter: number) => {
    let ok = 0;
    for (let i = 1; i <= 200; i++) if (isPerfect(human(i * 7919, wobble, oval, jitter))) ok++;
    return ok / 200;
  };

  it('a normal hand-drawn circle usually counts, an egg never does', () => {
    expect(share(0.04, 0.05, 1.5)).toBeGreaterThan(0.95);
    expect(share(0.08, 0.1, 2.5)).toBeGreaterThan(0.5);
    expect(share(0.1, 0.25, 2.5)).toBe(0);
  });
});
