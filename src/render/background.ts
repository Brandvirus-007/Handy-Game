import { makeCanvas } from './sprites';
import { noise1 } from '../core/math';
import { BIOMES } from '../game/config';

interface Star {
  x: number;
  y: number;
  size: number;
  layer: number;
  phase: number;
  speed: number;
}

/** Nebula + parallax star dust, rendered in screen space behind the arena. */
export class Background {
  /** December: slow snowfall in front of the nebula. */
  snow = false;
  private flakes: { x: number; y: number; r: number; speed: number; phase: number }[] = [];
  private nebula: HTMLCanvasElement | null = null;
  private stars: Star[] = [];
  private w = 0;
  private h = 0;
  private biome = 0;

  /** Switches the colour world (rebuilds the nebula only when it changes). */
  setBiome(index: number): void {
    if (index === this.biome) return;
    this.biome = index;
    if (this.w > 0) this.resize(this.w, this.h);
  }

  constructor() {
    for (let i = 0; i < 70; i++) {
      this.flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.4, speed: 12 + Math.random() * 22, phase: Math.random() * Math.PI * 2 });
    }
    for (let i = 0; i < 150; i++) {
      const layer = i < 80 ? 0 : i < 125 ? 1 : 2;
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        size: layer === 0 ? 0.8 : layer === 1 ? 1.3 : 2,
        layer,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.6,
      });
    }
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    // Low-res nebula, upscaled with smoothing – soft and cheap.
    const nw = 160;
    const nh = Math.max(1, Math.round((160 * h) / Math.max(1, w)));
    const c = makeCanvas(nw, nh);
    const g = c.getContext('2d')!;
    const pal = BIOMES[this.biome] ?? BIOMES[0];
    const base = g.createLinearGradient(0, 0, 0, nh);
    base.addColorStop(0, pal.top);
    base.addColorStop(0.55, '#070614');
    base.addColorStop(1, '#04030b');
    g.fillStyle = base;
    g.fillRect(0, 0, nw, nh);
    const pos: [number, number, number][] = [
      [0.2, 0.18, 0.75],
      [0.85, 0.35, 0.6],
      [0.35, 0.8, 0.8],
      [0.75, 0.9, 0.55],
      [0.55, 0.5, 0.45],
    ];
    const blobs = pos.map(([x, y, r], i) => [x, y, r, pal.blobs[i]] as [number, number, number, string]);
    for (const [bx, by, br, col] of blobs) {
      const r = br * Math.max(nw, nh);
      const grad = g.createRadialGradient(bx * nw, by * nh, 0, bx * nw, by * nh, r);
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, nw, nh);
    }
    this.nebula = c;
  }

  /** `px, py` in [-1, 1] – player offset from the arena centre, drives parallax. */
  draw(ctx: CanvasRenderingContext2D, time: number, px: number, py: number, intensity: number): void {
    const { w, h } = this;
    if (this.nebula) {
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      // Slow breathing drift of the nebula.
      const dx = noise1(time * 0.05, 1) * 14 - px * 10;
      const dy = noise1(time * 0.05, 2) * 14 - py * 10;
      ctx.drawImage(this.nebula, dx - 20, dy - 20, w + 40, h + 40);
    }
    ctx.globalCompositeOperation = 'lighter';
    const par = [6, 16, 34];
    for (const s of this.stars) {
      const drift = time * 4 * (s.layer + 1);
      let x = s.x * w - px * par[s.layer];
      let y = ((s.y * h + drift) % (h + 10)) - py * par[s.layer];
      x = ((x % w) + w) % w;
      y = ((y % h) + h) % h;
      const tw = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      const a = (s.layer === 2 ? 0.75 : s.layer === 1 ? 0.5 : 0.32) * tw * (0.7 + 0.3 * intensity);
      ctx.fillStyle = s.layer === 2 ? `rgba(190,210,255,${a})` : `rgba(160,150,255,${a})`;
      ctx.fillRect(x, y, s.size, s.size);
    }
    this.drawMeteor(ctx, time);
    ctx.globalCompositeOperation = 'source-over';
    if (this.snow) this.drawSnow(ctx, time, px, py);
  }

  private drawSnow(ctx: CanvasRenderingContext2D, time: number, px: number, py: number): void {
    const { w, h } = this;
    ctx.globalAlpha = 1;
    for (const f of this.flakes) {
      const y = ((f.y * h + time * f.speed) % (h + 10)) - 5 - py * f.r * 6;
      let x = f.x * w + Math.sin(time * 0.6 + f.phase) * 9 - px * f.r * 6;
      x = ((x % w) + w) % w;
      ctx.fillStyle = `rgba(225,236,255,${0.22 + 0.14 * f.r})`;
      ctx.beginPath();
      ctx.arc(x, y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** An occasional shooting star across the sky. */
  private meteor: { x: number; y: number; vx: number; vy: number; t: number; life: number } | null = null;
  private nextMeteor = 3;

  private drawMeteor(ctx: CanvasRenderingContext2D, time: number): void {
    if (!this.meteor && time > this.nextMeteor) {
      const fromLeft = Math.random() < 0.5;
      const speed = 520 + Math.random() * 380;
      const ang = (fromLeft ? 0.35 : Math.PI - 0.35) + (Math.random() - 0.5) * 0.3;
      this.meteor = {
        x: fromLeft ? Math.random() * this.w * 0.5 : this.w * (0.5 + Math.random() * 0.5),
        y: Math.random() * this.h * 0.45,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        t: time,
        life: 0.7 + Math.random() * 0.5,
      };
      this.nextMeteor = time + 5 + Math.random() * 9;
    }
    const m = this.meteor;
    if (!m) return;
    const k = (time - m.t) / m.life;
    if (k >= 1) {
      this.meteor = null;
      return;
    }
    const x = m.x + m.vx * (time - m.t);
    const y = m.y + m.vy * (time - m.t);
    const a = Math.sin(k * Math.PI) * 0.8;
    const g = ctx.createLinearGradient(x, y, x - m.vx * 0.12, y - m.vy * 0.12);
    g.addColorStop(0, `rgba(230,240,255,${a})`);
    g.addColorStop(1, 'rgba(160,150,255,0)');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - m.vx * 0.12, y - m.vy * 0.12);
    ctx.stroke();
  }
}
