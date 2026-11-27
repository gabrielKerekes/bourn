// A small canvas particle system for battle effects: glows, sparks, shards, smoke, ash, shockwave rings
// and curved projectiles. The loop only runs while something is alive, so an idle board costs nothing.

export type PKind = 'glow' | 'spark' | 'shard' | 'smoke' | 'ash' | 'ring' | 'void';

interface P {
  k: PKind;
  x: number; y: number; vx: number; vy: number;
  ay: number; drag: number;
  life: number; t: number;
  size: number; grow: number;
  color: string; rot: number; vr: number; alpha: number;
  /** Ring line width. */
  w: number;
}

export interface BurstOpts {
  n: number;
  kind?: PKind;
  color: string | string[];
  speed?: [number, number];
  size?: [number, number];
  life?: [number, number];
  /** Spawn radius (circle) or ellipse when `ry` given. */
  r?: number;
  ry?: number;
  gravity?: number;
  drag?: number;
  grow?: number;
  /** Angle range in radians (default full circle). */
  angle?: [number, number];
  /** Move inward instead of outward (crystallization, gathering). */
  inward?: boolean;
  alpha?: number;
  delay?: number;
}

/** Visual recipe for a projectile, chosen by class. */
export interface BoltStyle {
  core: string;
  glow: string;
  trail: PKind;
  trailColor: string[];
  size: number;
  /** Sideways sine wobble amplitude in px. */
  wobble: number;
  /** Arc height factor relative to distance. */
  arc: number;
  /** px per ms */
  speed: number;
}

interface Proj {
  x0: number; y0: number; cx: number; cy: number; x1: number; y1: number;
  t: number; dur: number; s: BoltStyle; px: number; py: number; seed: number;
  done: () => void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pickc = (c: string | string[]) => (Array.isArray(c) ? c[(Math.random() * c.length) | 0] : c);
const MAX = 1100;

/** Flight time of a bolt, so callers can schedule what happens on impact. */
export const boltTime = (x0: number, y0: number, x1: number, y1: number, s: BoltStyle) =>
  Math.max(200, Math.min(480, Math.hypot(x1 - x0, y1 - y0) / s.speed));

export class Particles {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private ps: P[] = [];
  private projs: Proj[] = [];
  private raf = 0;
  private last = 0;
  private dpr = 1;
  private sprites = new Map<string, HTMLCanvasElement>();
  private ro: ResizeObserver | null = null;
  reduced = false;

  attach(canvas: HTMLCanvasElement | null) {
    if (canvas === this.canvas) return;
    this.ro?.disconnect();
    this.canvas = canvas;
    this.ctx = canvas?.getContext('2d') ?? null;
    if (canvas) {
      this.resize();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas);
    } else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private resize() {
    const c = this.canvas;
    if (!c) return;
    this.dpr = Math.min(1.5, window.devicePixelRatio || 1);
    c.width = Math.max(1, Math.round(c.clientWidth * this.dpr));
    c.height = Math.max(1, Math.round(c.clientHeight * this.dpr));
  }

  private sprite(color: string, dark = false): HTMLCanvasElement {
    const key = color + (dark ? '#d' : '');
    let s = this.sprites.get(key);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 64;
    const x = s.getContext('2d')!;
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (dark) {
      gr.addColorStop(0, color);
      gr.addColorStop(0.5, color.length === 7 ? color + '88' : color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.18, color);
      gr.addColorStop(0.45, color.length === 7 ? color + '55' : color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
    }
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    this.sprites.set(key, s);
    return s;
  }

  private kick() {
    if (!this.raf && this.ctx) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  add(p: Partial<P> & { x: number; y: number; color: string }) {
    if (this.ps.length >= MAX) this.ps.splice(0, this.ps.length - MAX + 1);
    this.ps.push({
      k: 'glow', vx: 0, vy: 0, ay: 0, drag: 0, life: 600, t: 0, size: 10, grow: 0, rot: 0, vr: 0, alpha: 1, w: 3, ...p,
    } as P);
    this.kick();
  }

  burst(x: number, y: number, o: BurstOpts) {
    const n = Math.max(1, Math.round(o.n * (this.reduced ? 0.35 : 1)));
    const go = () => {
      for (let i = 0; i < n; i++) {
        const a = o.angle ? rnd(o.angle[0], o.angle[1]) : Math.random() * Math.PI * 2;
        const r = (o.r ?? 0) * Math.sqrt(Math.random());
        const ry = o.ry ?? o.r ?? 0;
        const sp = rnd(...(o.speed ?? [0.05, 0.3]));
        const ox = Math.cos(a) * r, oy = Math.sin(a) * (o.r ? (r * ry) / (o.r || 1) : 0);
        const life = rnd(...(o.life ?? [400, 900]));
        let px = x + ox, py = y + oy, vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
        if (o.inward) {
          // start on the rim and fly toward the centre, arriving as life ends
          const R = (o.r ?? 60) * rnd(0.8, 1.3);
          px = x + Math.cos(a) * R; py = y + Math.sin(a) * R * ((o.ry ?? R) / (o.r ?? R));
          vx = (x - px) / life; vy = (y - py) / life;
        }
        this.add({
          k: o.kind ?? 'glow', x: px, y: py, vx, vy, ay: o.gravity ?? 0, drag: o.drag ?? 0,
          life, size: rnd(...(o.size ?? [4, 10])), grow: o.grow ?? 0, color: pickc(o.color),
          rot: Math.random() * 6.28, vr: rnd(-0.01, 0.01), alpha: o.alpha ?? 1,
        });
      }
    };
    if (o.delay) setTimeout(go, o.delay); else go();
  }

  ring(x: number, y: number, color: string, radius: number, life = 500, w = 4, delay = 0) {
    const go = () => this.add({ k: 'ring', x, y, color, size: 4, grow: radius / life, life, w });
    if (delay) setTimeout(go, delay); else go();
  }

  /** Fly a projectile from (x0,y0) to (x1,y1); resolves on impact. */
  bolt(x0: number, y0: number, x1: number, y1: number, s: BoltStyle, dur = boltTime(x0, y0, x1, y1, s)): Promise<void> {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    // control point: perpendicular offset for an arc, always bowing "up" the screen a little
    const nx = -dy / (dist || 1), ny = dx / (dist || 1);
    const side = Math.random() < 0.5 ? -1 : 1;
    const bow = dist * s.arc * side;
    const cx = (x0 + x1) / 2 + nx * bow, cy = (y0 + y1) / 2 + ny * bow - dist * s.arc * 0.4;
    return new Promise((done) => {
      this.projs.push({ x0, y0, cx, cy, x1, y1, t: 0, dur, s, px: x0, py: y0, seed: Math.random() * 10, done });
      this.kick();
    });
  }

  private loop = (now: number) => {
    const ctx = this.ctx, c = this.canvas;
    if (!ctx || !c) { this.raf = 0; return; }
    const dt = Math.min(40, now - this.last);
    this.last = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // projectiles first (they spawn trail particles)
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.t += dt;
      const u = Math.min(1, p.t / p.dur);
      const e = u * u * (1.6 - 0.6 * u); // gentle ease-in: gathers speed toward the target
      const inv = 1 - e;
      let x = inv * inv * p.x0 + 2 * inv * e * p.cx + e * e * p.x1;
      let y = inv * inv * p.y0 + 2 * inv * e * p.cy + e * e * p.y1;
      if (p.s.wobble) {
        const w = Math.sin(e * 14 + p.seed) * p.s.wobble * Math.sin(e * Math.PI);
        const ddx = x - p.px, ddy = y - p.py, l = Math.hypot(ddx, ddy) || 1;
        x += (-ddy / l) * w; y += (ddx / l) * w;
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(x - p.px, y - p.py) / 6));
      for (let k = 0; k < steps; k++) {
        const tx = p.px + ((x - p.px) * k) / steps, ty = p.py + ((y - p.py) * k) / steps;
        if (Math.random() < (this.reduced ? 0.25 : 0.7)) {
          this.add({
            k: p.s.trail, x: tx + rnd(-2, 2), y: ty + rnd(-2, 2), vx: rnd(-0.03, 0.03), vy: rnd(-0.05, 0.01),
            life: rnd(220, 480), size: p.s.size * rnd(0.35, 0.8), grow: p.s.trail === 'smoke' ? 0.02 : -0.01,
            color: pickc(p.s.trailColor), rot: Math.random() * 6, vr: 0.02,
          });
        }
      }
      p.px = x; p.py = y;
      // head
      ctx.globalCompositeOperation = 'lighter';
      const hs = p.s.size * 3.2;
      ctx.drawImage(this.sprite(p.s.glow), x - hs, y - hs, hs * 2, hs * 2);
      ctx.drawImage(this.sprite(p.s.core), x - hs * 0.45, y - hs * 0.45, hs * 0.9, hs * 0.9);
      if (u >= 1) { this.projs.splice(i, 1); p.done(); }
    }

    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.t += dt;
      if (p.t >= p.life) { this.ps.splice(i, 1); continue; }
      const f = 1 - p.drag * dt;
      p.vx *= f; p.vy = p.vy * f + p.ay * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.size = Math.max(0.2, p.size + p.grow * dt);
      p.rot += p.vr * dt;
      const k = p.t / p.life;
      const a = p.alpha * (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88);
      if (a <= 0) continue;
      ctx.globalAlpha = Math.min(1, a);
      switch (p.k) {
        case 'glow': {
          ctx.globalCompositeOperation = 'lighter';
          const s = p.size * 2;
          ctx.drawImage(this.sprite(p.color), p.x - s, p.y - s, s * 2, s * 2);
          break;
        }
        case 'spark': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, p.size * 0.3);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 28, p.y - p.vy * 28);
          ctx.stroke();
          break;
        }
        case 'shard': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = p.color;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.55, p.size * 0.7);
          ctx.lineTo(-p.size * 0.5, p.size * 0.35);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'smoke':
        case 'void': {
          ctx.globalCompositeOperation = 'source-over';
          const s = p.size * 2;
          ctx.drawImage(this.sprite(p.color, true), p.x - s, p.y - s, s * 2, s * 2);
          break;
        }
        case 'ash': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = p.color;
          const s = p.size * (0.6 + 0.4 * Math.abs(Math.sin(p.rot * 3)));
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.7);
          break;
        }
        case 'ring': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.w * (1 - k) + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (this.ps.length || this.projs.length) this.raf = requestAnimationFrame(this.loop);
    else { this.raf = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); }
  };
}
