// The FX director turns engine fx events and battle moves into choreographed visuals:
// class-coloured bolts, AoE novas, impacts, summon portals, ash dissolves, card flights, the finale.
// Everything is imperative DOM + Web Animations + a canvas particle layer, so React never re-renders
// for a transient effect.
import { CARDS } from '../../game/core';
import type { Fx, Game } from '../../game/types';
import { ICONS } from '../icons.generated';
import { Particles, boltTime, type BoltStyle } from './particles';
import { BIND_BOLT, BUFF_BOLT, CLASS_FX, FROST_BOLT, HEAL_BOLT, MOON_FX, type ClassFx } from './styles';

export const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Hints from the battle controller about the move whose state change is being processed. */
export interface FxContext {
  /** Damage exchanged between these two is melee: impact at contact, no bolts. */
  melee?: { attacker: string; target: string };
  /** A bolt already flew from `src` to `target` before the state change. */
  precast?: { src: string; target: string };
  /** Launch bolts for a source from another element (e.g. the hero power disc instead of the hero). */
  origin?: Record<string, string>;
  /** A card ghost (from hand or showcase) that should fly into the first summoned minion. */
  playedFrom?: HTMLElement;
}

export interface Pt { x: number; y: number; w: number; h: number }

const TRAVEL = new Set<Fx['kind']>(['damage', 'heal', 'buff', 'freeze', 'bind', 'ward']);
const PI = Math.PI;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function glyphSvg(icon: string, cls = 'glyph') {
  const d = ICONS[icon.replace(/^gi:/, '')];
  return d ? `<svg class="${cls}" viewBox="0 0 ${d.w} ${d.h}" aria-hidden="true">${d.body}</svg>` : '';
}

// icons used by effects (referenced so the icon extractor bundles them)
const IC = {
  chains: 'gi:crossed-chains', trap: 'gi:wolf-trap', shield: 'gi:checked-shield', sun: 'gi:sun', moon: 'gi:moon',
  skull: 'gi:skull-crossed-bones', broken: 'gi:broken-shield', snow: 'gi:snowflake-2', tomb: 'gi:tombstone', gears: 'gi:gears',
};

export class FxDirector {
  readonly p = new Particles();
  private rects = new Map<string, DOMRect>();
  private clones = new Map<string, { node: HTMLElement; parentCls: string; w: number; h: number }>();
  /** Ghosts of minions that just left the DOM, attached to the ghost layer. */
  private live = new Map<string, HTMLElement>();
  private clsFx = new Map<string, ClassFx>();
  private ctx: FxContext = {};
  seen = 0;
  reduced = reducedMotion();
  ghostLayer: HTMLDivElement | null = null;
  floatLayer: HTMLDivElement | null = null;

  constructor(private root: () => HTMLElement | null, private game: () => Game, public pov: 0 | 1) {
    this.p.reduced = this.reduced;
    const g = game();
    this.seen = g.fx.length ? g.fx[g.fx.length - 1].id : 0;
  }

  // ------------------------------------------------------------------ geometry

  el = (eid: string) => this.root()?.querySelector<HTMLElement>(`[data-eid="${eid}"]`) ?? null;
  private o = () => this.root()?.getBoundingClientRect() ?? new DOMRect();
  private rel(r: DOMRect): Pt {
    const o = this.o();
    return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: r.width, h: r.height };
  }
  /** Where an eid is now (live element, dying ghost, or last snapshot). */
  box = (eid: string): Pt | null => {
    const n = this.el(eid) ?? this.live.get(eid);
    const r = n?.getBoundingClientRect() ?? this.rects.get(eid);
    return r ? this.rel(r) : null;
  };
  private node = (eid: string) => this.el(eid) ?? this.live.get(eid) ?? null;

  private fxOf(eid: string | undefined): ClassFx {
    if (!eid) return CLASS_FX.neutral;
    const g = this.game();
    const h = /^h([01])$/.exec(eid);
    if (h) {
      const p = g.players[+h[1]];
      return p.cls === 'lightbearer' && p.stance === 'moon' ? MOON_FX : CLASS_FX[p.cls];
    }
    const m = /^m(\d+)$/.exec(eid);
    if (m) {
      for (const p of g.players) {
        const x = p.board.find((b) => b.uid === +m[1]);
        if (x) return CLASS_FX[CARDS[x.cardId]?.cls ?? 'neutral'];
      }
    }
    return this.clsFx.get(eid) ?? CLASS_FX.neutral;
  }

  // ------------------------------------------------------------------ bookkeeping

  setContext = (c: FxContext) => { this.ctx = { ...this.ctx, ...c }; };

  snapshot = () => {
    const root = this.root();
    if (!root) return;
    this.rects.clear();
    this.clones.clear();
    root.querySelectorAll<HTMLElement>('[data-eid]').forEach((e) => {
      const eid = e.dataset.eid!;
      if (e.closest('.fx-layer')) return;
      this.rects.set(eid, e.getBoundingClientRect());
      if (eid[0] === 'm') {
        this.clones.set(eid, { node: e.cloneNode(true) as HTMLElement, parentCls: e.parentElement?.className ?? '', w: e.offsetWidth, h: e.offsetHeight });
        this.clsFx.set(eid, this.fxOf(eid));
      }
    });
  };

  markSeen = (g: Game) => { if (g.fx.length) this.seen = Math.max(this.seen, g.fx[g.fx.length - 1].id); };

  private at(ms: number, fn: () => void) {
    if (ms <= 0) fn(); else setTimeout(() => { if (this.root()) fn(); }, ms);
  }

  // ------------------------------------------------------------------ DOM helpers

  private ghostFromClone(src: HTMLElement, center: Pt, parentCls: string, w: number, h: number): HTMLElement | null {
    if (!this.ghostLayer) return null;
    const wrap = document.createElement('div');
    // Deliberately not copying the parent's classes (board/hand): ghosts must never match game selectors
    // such as `.board .minion` or `.hand-card`, which tests and input code rely on.
    wrap.className = `fx-ghost-wrap ${parentCls ? 'fx-ghost-of' : ''}`;
    const c = src.cloneNode(true) as HTMLElement;
    c.removeAttribute('data-eid');
    c.querySelectorAll('[data-eid]').forEach((n) => n.removeAttribute('data-eid'));
    c.classList.remove('targetable', 'selected', 'ready', 'playable', 'hand-card');
    c.classList.add('fx-ghost');
    Object.assign(c.style, {
      position: 'absolute', margin: '0', left: `${center.x - w / 2}px`, top: `${center.y - h / 2}px`, width: `${w}px`, height: `${h}px`,
      transition: 'none', transform: 'none', zIndex: '', visibility: 'visible', translate: 'none', scale: 'none', animation: 'none',
    });
    wrap.appendChild(c);
    this.ghostLayer.appendChild(wrap);
    return c;
  }

  /** Detached copy of a live element (a hand card, the showcase…) placed exactly over it. */
  ghostOf = (eidOrEl: string | HTMLElement | null): HTMLElement | null => {
    const e = typeof eidOrEl === 'string' ? this.el(eidOrEl) : eidOrEl;
    if (!e) return null;
    const r = this.rel(e.getBoundingClientRect());
    const g = this.ghostFromClone(e, r, e.parentElement?.className ?? '', e.offsetWidth, e.offsetHeight);
    if (g) g.dataset.s0 = String(e.offsetHeight ? r.h / e.offsetHeight : 1);
    return g;
  };

  static drop(ghost: HTMLElement | null | undefined) {
    const w = ghost?.parentElement;
    if (w?.classList.contains('fx-ghost-wrap')) w.remove(); else ghost?.remove();
  }

  /** Fly a ghost to a point. Resolves when it lands. */
  fly = async (ghost: HTMLElement | null, to: Pt, o: { dur?: number; scale?: number; arc?: number; spin?: number; fade?: boolean; keep?: boolean; flip?: boolean } = {}) => {
    if (!ghost) return;
    const left = parseFloat(ghost.style.left), top = parseFloat(ghost.style.top);
    const cx = left + ghost.offsetWidth / 2, cy = top + ghost.offsetHeight / 2;
    const dx = to.x - cx, dy = to.y - cy;
    const s0 = +(ghost.dataset.s0 ?? 1), s1 = o.scale ?? 1, arc = o.arc ?? 40, spin = o.spin ?? 0;
    const dur = this.reduced ? Math.min(220, o.dur ?? 380) : (o.dur ?? 380);
    const flip = o.flip ? ' rotateY(90deg)' : '';
    const a = ghost.animate(
      [
        { transform: `translate(0,0) scale(${s0}) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.5 - arc}px) scale(${(s0 + s1) / 2 + 0.06}) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px,${dy}px) scale(${s1}) rotate(${spin}deg)${flip}`, opacity: o.fade ? 0 : 1 },
      ],
      { duration: dur, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    );
    if (!this.reduced) {
      // a faint ember wake behind the card
      const steps = 5;
      for (let i = 1; i <= steps; i++) this.at((dur * i) / (steps + 1), () => {
        const k = i / (steps + 1);
        this.p.burst(cx + dx * k, cy + dy * k - arc * Math.sin(k * PI) * 1.6, { n: 3, color: ['#ffb070', '#ffe0a0'], size: [2, 4], speed: [0.01, 0.05], life: [250, 450] });
      });
    }
    await a.finished.catch(() => undefined);
    if (!o.keep) FxDirector.drop(ghost);
  };

  private floatText(x: number, y: number, html: string, cls: string, ms = 0) {
    this.at(ms, () => {
      if (!this.floatLayer) return;
      const d = document.createElement('div');
      d.className = `fxn ${cls}`;
      d.style.left = `${x}px`;
      d.style.top = `${y}px`;
      d.style.setProperty('--tilt', `${(Math.random() * 10 - 5).toFixed(1)}deg`);
      d.innerHTML = html;
      this.floatLayer.appendChild(d);
      const kill = () => d.remove();
      d.addEventListener('animationend', (e) => { if (e.target === d) kill(); });
      setTimeout(kill, 3200);
    });
  }

  /** A self-removing decorative element (CSS-animated) centred on a point. */
  private overlay(cls: string, pt: Pt, html = '', ms = 0, vars: Record<string, string> = {}, life = 1600) {
    this.at(ms, () => {
      if (!this.floatLayer) return;
      const d = document.createElement('div');
      d.className = `fxo ${cls}`;
      Object.assign(d.style, { left: `${pt.x}px`, top: `${pt.y}px`, width: `${pt.w}px`, height: `${pt.h}px` });
      for (const [k, v] of Object.entries(vars)) d.style.setProperty(k, v);
      d.innerHTML = html;
      this.floatLayer.appendChild(d);
      setTimeout(() => d.remove(), life);
    });
  }

  shake = (px: number) => {
    if (this.reduced || px <= 0) return;
    const f = this.root()?.querySelector<HTMLElement>('.field');
    if (!f) return;
    const k = Math.min(12, px);
    const frames = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = k * (1 - i / 6);
      return { translate: `${(Math.random() * 2 - 1) * d}px ${(Math.random() * 2 - 1) * d}px` };
    });
    frames[frames.length - 1] = { translate: '0px 0px' };
    f.animate(frames, { duration: 220 + k * 18, easing: 'ease-out' });
  };

  private flash(n: HTMLElement | null, filter: string, dur = 260) {
    n?.animate([{ filter }, { filter: 'none' }], { duration: dur, easing: 'ease-out' });
  }

  private jolt(n: HTMLElement | null, k: number) {
    if (!n || this.reduced) return;
    const d = Math.min(9, 2 + k);
    n.animate(
      [{ translate: '0 0' }, { translate: `${-d}px ${d * 0.3}px` }, { translate: `${d * 0.8}px ${-d * 0.2}px` }, { translate: `${-d * 0.4}px 0` }, { translate: '0 0' }],
      { duration: 280, easing: 'ease-out' },
    );
  }

  // ------------------------------------------------------------------ the event pipeline

  process = (g: Game) => {
    const fresh = g.fx.filter((f) => f.id > this.seen);
    const ctx = this.ctx;
    this.ctx = {};
    if (fresh.length) this.seen = fresh[fresh.length - 1].id;

    // minions that left the DOM keep a ghost until their death plays out
    const dying = new Set(fresh.filter((f) => f.kind === 'death').map((f) => f.eid!));
    for (const [eid, c] of this.clones) {
      if (this.el(eid) || this.live.has(eid)) continue;
      const r = this.rects.get(eid);
      if (!r) continue;
      const ghost = this.ghostFromClone(c.node, this.rel(r), c.parentCls, c.w, c.h);
      if (!ghost) continue;
      this.live.set(eid, ghost);
      if (!dying.has(eid)) {
        // left without dying (consumed, returned…): fade away
        ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.85)' }], { duration: 380, fill: 'forwards' }).finished
          .then(() => { FxDirector.drop(ghost); this.live.delete(eid); }).catch(() => undefined);
      }
    }

    const busy = new Map<string, number>();
    const due = (eid: string) => busy.get(eid) ?? 0;
    const bump = (eid: string, t: number) => busy.set(eid, Math.max(due(eid), t));
    const cursor = new Map<string, number>();
    const isMelee = (f: Fx) => !!ctx.melee && !!f.src && ((f.src === ctx.melee.attacker && f.eid === ctx.melee.target) || (f.src === ctx.melee.target && f.eid === ctx.melee.attacker));
    const isPre = (f: Fx) => !!ctx.precast && f.src === ctx.precast.src && f.eid === ctx.precast.target;
    const exhumed = new Set(fresh.filter((f) => f.kind === 'exhume').map((f) => f.eid!));

    // AoE: many targets from one source in one go → a nova instead of a fan of bolts
    const targets = new Map<string, Set<string>>();
    for (const f of fresh) {
      if (f.kind !== 'damage' || !f.src || !f.eid || f.src === f.eid || isMelee(f)) continue;
      if (!targets.has(f.src)) targets.set(f.src, new Set());
      targets.get(f.src)!.add(f.eid);
    }
    const nova = new Set([...targets].filter(([, s]) => s.size >= 3).map(([k]) => k));
    for (const f of fresh) if (f.kind === 'overheat' && f.eid) nova.add(f.eid);
    const novaT = new Map<string, number>();
    let playedFrom = ctx.playedFrom;

    fresh.forEach((f, i) => {
      if (!f.eid) return;
      const eid = f.eid;
      const next = fresh[i + 1];
      // mirrored damage through a Sympathist binding: a chain pulse from the hurt minion to its partner
      if (f.kind === 'bind' && next && next.kind === 'damage' && next.eid === eid && !next.src) {
        const prev = [...fresh.slice(0, i)].reverse().find((x) => x.kind === 'damage' && x.eid !== eid);
        const from = prev?.eid;
        const t0 = from ? due(from) : 0;
        this.at(t0, () => {
          const a = from ? this.box(from) : null, b = this.box(eid);
          if (a && b) void this.p.bolt(a.x, a.y, b.x, b.y, { ...BIND_BOLT, speed: 3 }, 170);
        });
        this.at(t0 + 170, () => this.impact(f, ctx));
        bump(eid, t0 + 190);
        return;
      }
      const srcEid = f.src && f.src !== eid ? f.src : undefined;
      const launch = srcEid ? (ctx.origin?.[srcEid] ?? srcEid) : undefined;
      const travels = !!launch && TRAVEL.has(f.kind) && !isMelee(f) && !isPre(f) && !!this.box(launch);
      if (travels && nova.has(srcEid!)) {
        let t0 = novaT.get(srcEid!);
        if (t0 === undefined) {
          t0 = Math.max(due(srcEid!), 0);
          novaT.set(srcEid!, t0);
          this.at(t0, () => this.novaBurst(launch!, srcEid!));
        }
        const a = this.box(launch!), b = this.box(eid);
        const dist = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 200;
        const hit = t0 + 120 + dist / 1.5;
        this.at(hit, () => this.impact(f, ctx));
        bump(eid, hit + 60);
        return;
      }
      if (travels) {
        const t0 = Math.max(cursor.get(srcEid!) ?? due(srcEid!), 0);
        cursor.set(srcEid!, t0 + 95);
        const a = this.box(launch!), b = this.box(eid);
        const style = this.boltFor(f);
        const dur = a && b ? boltTime(a.x, a.y, b.x, b.y, style) : 260;
        this.at(t0, () => {
          const s = this.box(launch!), t = this.box(eid);
          if (s && t) {
            this.p.burst(s.x, s.y, { n: 8, color: [style.glow, style.core], size: [3, 6], speed: [0.05, 0.18], life: [200, 380] });
            void this.p.bolt(s.x, s.y, t.x, t.y, style, dur);
          }
        });
        this.at(t0 + dur, () => this.impact(f, ctx));
        bump(eid, t0 + dur + 40);
        return;
      }
      if (f.kind === 'summon') {
        if (exhumed.has(eid)) return; // the exhume event plays the entrance
        const flight = playedFrom ? 300 : 0;
        const t0 = due(eid);
        const n = this.el(eid);
        if (playedFrom && n) {
          const pf = playedFrom;
          this.at(t0, () => { const b = this.box(eid); if (b) void this.fly(pf, b, { dur: flight, scale: 0.55, arc: 30, fade: true }); });
        } else if (playedFrom) FxDirector.drop(playedFrom);
        playedFrom = undefined;
        this.enter(eid, t0 + flight);
        bump(eid, t0 + flight + 420);
        return;
      }
      const t = f.kind === 'death' ? due(eid) + 120 : due(eid);
      this.at(t, () => this.impact(f, ctx));
      bump(eid, t + (f.kind === 'death' ? 450 : f.kind === 'exhume' ? 650 : f.kind === 'overheat' ? 220 : 110));
    });
    if (playedFrom) FxDirector.drop(playedFrom);

    this.flip(ctx);
  };

  /** FLIP: minions and hand cards that moved because of the change slide to their new places. */
  private flip(ctx: FxContext) {
    if (this.reduced) return;
    const root = this.root();
    if (!root) return;
    const o = this.o();
    root.querySelectorAll<HTMLElement>('[data-eid^="m"], [data-eid^="hand-"]').forEach((e) => {
      const eid = e.dataset.eid!;
      if (eid === ctx.melee?.attacker || e.closest('.fx-layer')) return;
      const old = this.rects.get(eid);
      if (!old) return;
      const now = e.getBoundingClientRect();
      const dx = old.left + old.width / 2 - (now.left + now.width / 2), dy = old.top + old.height / 2 - (now.top + now.height / 2);
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      if (Math.abs(dx) > o.width * 0.6) return;
      e.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.3,.7,.3,1)' });
    });
  }

  private boltFor(f: Fx): BoltStyle {
    if (f.kind === 'heal') return HEAL_BOLT;
    if (f.kind === 'buff') return BUFF_BOLT;
    if (f.kind === 'freeze') return FROST_BOLT;
    if (f.kind === 'bind') return BIND_BOLT;
    return this.fxOf(f.src).bolt;
  }

  private novaBurst(launch: string, src: string) {
    const a = this.box(launch);
    if (!a) return;
    const c = this.fxOf(src);
    this.p.ring(a.x, a.y, c.accent, 700, 650, 10);
    this.p.ring(a.x, a.y, '#ffffff', 500, 420, 4, 60);
    this.p.burst(a.x, a.y, { n: 40, kind: c.hit.kind === 'void' ? 'void' : 'spark', color: c.hit.colors, speed: [0.35, 0.9], drag: 0.002, life: [380, 700], size: [3, 7] });
    this.p.burst(a.x, a.y, { n: 18, color: [c.accent, c.bolt.core], speed: [0.1, 0.4], size: [6, 14], life: [300, 600] });
    this.overlay('fxo-nova', { ...a, w: 10, h: 10 }, '', 0, { '--c': c.accent }, 900);
    this.shake(4);
  }

  // ------------------------------------------------------------------ impacts

  private impact(f: Fx, ctx: FxContext) {
    const eid = f.eid!;
    const b = this.box(eid);
    if (!b) return;
    const n = this.node(eid);
    const hero = eid[0] === 'h';
    const top = b.y - b.h * 0.18;
    const melee = (() => !!ctx.melee && !!f.src && (f.src === ctx.melee.attacker || f.src === ctx.melee.target))();
    switch (f.kind) {
      case 'damage': {
        const sfx = f.src ? this.fxOf(f.src) : null;
        if (f.text) {
          // destroy
          this.p.burst(b.x, b.y, { n: 30, kind: 'void', color: ['#120808', '#2a0a0a', '#000000'], speed: [0.05, 0.25], size: [8, 16], grow: 0.02, life: [500, 900] });
          this.p.ring(b.x, b.y, '#a01818', 120, 500, 6);
          this.floatText(b.x, top, `<span class="fxn-skull">${glyphSvg(IC.skull)}</span>`, 'fxn-doom');
          this.flash(n, 'brightness(0.3) saturate(0)', 500);
          break;
        }
        const amt = f.amount ?? 0;
        const big = amt >= 5;
        this.floatText(b.x, top, `<i class="fxn-sig"></i><b>${amt}</b>`, `fxn-dmg${big ? ' fxn-big' : ''}${hero ? ' fxn-on-hero' : ''}`);
        if (melee) {
          this.p.ring(b.x, b.y, '#fff2d8', 90 + amt * 6, 300, 6);
          this.p.burst(b.x, b.y, { n: 18 + amt * 3, kind: 'spark', color: ['#fff2d0', '#ffb070', '#ff5a3a'], speed: [0.25, 0.75], drag: 0.003, life: [250, 520], size: [3, 6] });
          this.p.burst(b.x, b.y, { n: 10, kind: 'ash', color: ['#2a2420', '#5a4c40'], speed: [0.05, 0.2], gravity: 0.0004, life: [500, 900], size: [2, 4] });
        } else {
          const c = sfx ?? CLASS_FX.neutral;
          this.p.ring(b.x, b.y, c.accent, 70 + amt * 6, 380, 5);
          this.p.burst(b.x, b.y, { n: 16 + amt * 3, kind: c.hit.kind, color: c.hit.colors, speed: [0.12, 0.55], drag: 0.002, life: [300, 650], size: [3, 8] });
          this.p.burst(b.x, b.y, { n: 6, color: [c.bolt.core], speed: [0, 0.05], size: [14, 22], life: [160, 260] });
        }
        this.flash(n, 'brightness(2.4) saturate(0.4)', 240);
        this.jolt(n, amt);
        if (hero) {
          this.overlay('fxo-hurt', b, '', 0, {}, 900);
          if (+eid.slice(1) === this.pov && amt >= 4) this.overlay('fxo-vignette', { x: 0, y: 0, w: 0, h: 0 }, '', 0, {}, 1000);
        }
        if (amt >= 4 || (melee && amt >= 3)) this.shake(amt * (hero ? 1.1 : 0.8));
        break;
      }
      case 'heal': {
        this.floatText(b.x, top, `<b>+${f.amount}</b>`, 'fxn-heal');
        this.p.burst(b.x, b.y + b.h * 0.2, { n: 22, color: ['#9dffb0', '#ffe9a0', '#d8ffd8'], r: b.w * 0.4, ry: b.h * 0.2, speed: [0.01, 0.04], angle: [-PI * 0.8, -PI * 0.2], gravity: -0.00025, life: [600, 1100], size: [3, 7] });
        this.p.ring(b.x, b.y, '#9dffb0', b.w * 0.75, 600, 3);
        this.flash(n, 'brightness(1.6) sepia(0.4) hue-rotate(60deg)', 520);
        break;
      }
      case 'armor': {
        this.floatText(b.x, top, `<b>+${f.amount}</b><small>Armor</small>`, 'fxn-armor');
        this.overlay('fxo-glyph fxo-armor', b, glyphSvg(IC.shield), 0, {}, 1000);
        this.p.burst(b.x, b.y, { n: 22, kind: 'spark', color: ['#ffffff', '#c8ccd4', '#8a9098'], speed: [0.2, 0.6], drag: 0.003, gravity: 0.0008, life: [300, 600], size: [2, 5] }, );
        this.p.ring(b.x, b.y, '#dfe4ec', b.w * 0.7, 360, 6);
        this.jolt(n, 2);
        break;
      }
      case 'ward': {
        this.floatText(b.x, top, 'Ward Breaks', 'fxn-word fxn-ward');
        this.p.ring(b.x, b.y, '#ffe9a0', b.w * 0.9, 380, 7);
        this.p.burst(b.x, b.y, { n: 26, kind: 'shard', color: ['#ffe9b0', '#ffd36a', '#fff8e0'], r: b.w * 0.45, speed: [0.15, 0.45], drag: 0.002, gravity: 0.0006, life: [500, 900], size: [4, 9] });
        this.p.burst(b.x, b.y, { n: 8, color: ['#fff2c0'], speed: [0, 0.04], size: [16, 26], life: [180, 320] });
        this.flash(n, 'brightness(2)', 300);
        break;
      }
      case 'freeze': {
        this.p.burst(b.x, b.y, { n: 24, kind: 'shard', color: ['#ffffff', '#bfe8ff', '#7ec8ff'], r: b.w * 0.9, inward: true, life: [220, 300], size: [4, 8] });
        this.at(240, () => {
          this.p.ring(b.x, b.y, '#bfe8ff', b.w * 0.8, 420, 5);
          this.p.burst(b.x, b.y, { n: 14, color: ['#dff4ff', '#9fd8ff'], r: b.w * 0.4, speed: [0.01, 0.05], life: [500, 900], size: [3, 6] });
          this.overlay('fxo-frost', b, glyphSvg(IC.snow), 0, {}, 900);
          this.floatText(b.x, top, 'Frozen', 'fxn-word fxn-freeze');
          this.flash(this.node(eid), 'brightness(1.8) saturate(0.2) hue-rotate(170deg)', 600);
        });
        break;
      }
      case 'bind': {
        this.overlay('fxo-glyph fxo-chain', b, glyphSvg(IC.chains), 0, {}, 900);
        this.p.burst(b.x, b.y, { n: 18, kind: 'spark', color: ['#e5c4ff', '#a25cff', '#ffffff'], speed: [0.15, 0.45], drag: 0.003, life: [300, 600], size: [2, 5] });
        this.p.ring(b.x, b.y, '#a25cff', b.w * 0.6, 360, 4);
        break;
      }
      case 'buff': {
        this.floatText(b.x, top, esc(f.text ?? ''), 'fxn-buff');
        this.p.burst(b.x, b.y + b.h * 0.3, { n: 20, kind: 'spark', color: ['#ffe9a8', '#9dffb0', '#ffffff'], r: b.w * 0.45, ry: 6, speed: [0.08, 0.22], angle: [-PI * 0.75, -PI * 0.25], drag: 0.002, life: [400, 800], size: [2, 4] });
        this.p.burst(b.x, b.y, { n: 6, color: ['#fff2c0'], r: b.w * 0.4, speed: [0, 0.03], size: [6, 10], life: [300, 600] });
        n?.animate([{ scale: '1' }, { scale: '1.14' }, { scale: '1' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
        this.flash(n, 'brightness(1.5) saturate(1.3)', 420);
        break;
      }
      case 'text': {
        const t = f.text ?? '';
        this.floatText(b.x, b.y - b.h * 0.55, esc(t), 'fxn-word fxn-rune');
        const c = this.fxOf(eid);
        if (/Metal|Burn/.test(t)) this.p.burst(b.x, b.y, { n: 18, kind: 'spark', color: ['#ffb35a', '#ff6a2a', '#ffe0b0'], speed: [0.1, 0.4], gravity: 0.0006, life: [400, 700], size: [2, 5] });
        else if (/Oath/.test(t)) { this.p.ring(b.x, b.y, '#bfe0ff', b.w, 700, 5); this.p.burst(b.x, b.y, { n: 24, color: ['#e8f4ff', '#8ec4ff'], r: b.w * 0.5, speed: [0.02, 0.08], angle: [-PI, 0], life: [600, 1000] }); }
        else if (/Trap Set/.test(t)) this.p.burst(b.x, b.y, { n: 12, kind: 'shard', color: ['#8a4a26', '#c26b3e'], speed: [0.05, 0.2], life: [400, 700], size: [3, 6] });
        else if (/Dark/.test(t)) this.p.burst(b.x, b.y, { n: 30, kind: 'void', color: ['#000000', '#140a10'], r: b.w * 0.6, speed: [0.01, 0.06], grow: 0.02, life: [700, 1200], size: [10, 18] });
        else this.p.burst(b.x, b.y, { n: 10, color: [c.accent], speed: [0.03, 0.12], life: [400, 700] });
        break;
      }
      case 'flip': {
        const sun = /Sun/.test(f.text ?? '');
        this.overlay(`fxo-wash ${sun ? 'fxo-sun' : 'fxo-moon'}`, { x: b.x, y: b.y, w: 0, h: 0 }, '', 0, {}, 1500);
        this.overlay('fxo-glyph fxo-orb', b, glyphSvg(sun ? IC.sun : IC.moon), 0, { '--c': sun ? '#ffd76a' : '#aab8ff' }, 1300);
        this.floatText(b.x, b.y - b.h * 0.6, esc(f.text ?? ''), `fxn-word fxn-rune ${sun ? 'fxn-sun' : 'fxn-moon'}`, 120);
        this.p.ring(b.x, b.y, sun ? '#ffd76a' : '#aab8ff', 520, 900, 8);
        this.p.burst(b.x, b.y, { n: 36, color: sun ? ['#fff4c8', '#ffd76a', '#ff9a3a'] : ['#e8ecff', '#aab8ff', '#7a86b8'], r: b.w * 0.6, speed: [0.05, 0.25], life: [700, 1200], size: [3, 8] });
        break;
      }
      case 'trap': {
        this.overlay('fxo-jaws', b, '<i class="fxo-jaw fxo-jaw-top"></i><i class="fxo-jaw fxo-jaw-bot"></i>', 0, {}, 900);
        this.at(160, () => {
          this.p.burst(b.x, b.y, { n: 24, kind: 'shard', color: ['#c26b3e', '#e8c88a', '#5a2e16'], speed: [0.2, 0.6], drag: 0.003, gravity: 0.0007, life: [400, 800], size: [3, 7] });
          this.shake(4);
          this.flash(this.node(eid), 'brightness(2) sepia(1)', 300);
        });
        this.floatText(b.x, b.y - b.h * 0.6, `<small>Trap!</small> ${esc(f.text ?? '')}`, 'fxn-word fxn-trap');
        break;
      }
      case 'overheat': {
        this.p.burst(b.x, b.y, { n: 16, color: ['#ffffff'], speed: [0, 0.05], size: [20, 34], life: [140, 260] });
        this.p.ring(b.x, b.y, '#ffb35a', 260, 520, 12);
        this.p.ring(b.x, b.y, '#ffffff', 160, 300, 5);
        this.p.burst(b.x, b.y, { n: 60, kind: 'spark', color: ['#ffe08a', '#ff8a3a', '#9be86a', '#ffffff'], speed: [0.3, 1.0], drag: 0.0025, gravity: 0.0005, life: [400, 900], size: [3, 7] });
        this.p.burst(b.x, b.y, { n: 24, kind: 'smoke', color: ['#2a2018', '#3a2a1a', '#140e0a'], r: 20, speed: [0.03, 0.12], grow: 0.03, life: [800, 1400], size: [12, 22] });
        this.p.burst(b.x, b.y, { n: 10, kind: 'shard', color: ['#c9a03c', '#6a5a3a', '#e8d090'], speed: [0.3, 0.7], gravity: 0.001, life: [600, 900], size: [5, 9] });
        this.overlay('fxo-glyph fxo-gears', b, glyphSvg(IC.gears), 0, {}, 900);
        this.floatText(b.x, top, 'Overheat!', 'fxn-word fxn-overheat');
        this.shake(9);
        break;
      }
      case 'exhume': {
        const c = CLASS_FX.gravewarden;
        const n2 = this.el(eid);
        n2?.animate(
          [
            { transform: 'translateY(75%)', clipPath: 'inset(-30% -30% 75% -30%)', filter: 'brightness(0.4) saturate(0) blur(2px)', opacity: 0.4 },
            { transform: 'translateY(10%)', clipPath: 'inset(-30% -30% 10% -30%)', filter: 'brightness(1.3) saturate(0.4)', opacity: 1, offset: 0.7 },
            { transform: 'translateY(0)', clipPath: 'inset(-30% -30% 0% -30%)', filter: 'none', opacity: 1 },
          ],
          { duration: this.reduced ? 250 : 720, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'backwards' },
        );
        const base: Pt = { x: b.x, y: b.y + b.h * 0.45, w: b.w * 1.4, h: b.h * 0.35 };
        this.overlay('fxo-grave', base, '', 0, {}, 1100);
        this.p.burst(base.x, base.y, { n: 26, kind: 'smoke', color: ['#5a6e78', '#8fa8b4', '#3a4850'], r: b.w * 0.5, ry: 8, speed: [0.01, 0.05], angle: [-PI * 0.9, -PI * 0.1], grow: 0.02, gravity: -0.0001, life: [800, 1400], size: [8, 16], alpha: 0.7 });
        this.p.burst(base.x, base.y, { n: 18, kind: 'ash', color: ['#56666e', '#8fa8b4', '#2a3034'], r: b.w * 0.5, ry: 4, speed: [0.08, 0.25], angle: [-PI * 0.85, -PI * 0.15], gravity: 0.0007, life: [500, 900], size: [2, 4] });
        this.p.burst(b.x, b.y, { n: 14, color: [c.accent, '#ffffff'], r: b.w * 0.4, speed: [0.01, 0.05], gravity: -0.0002, life: [700, 1200], size: [3, 6], delay: 300 });
        this.floatText(b.x, top, 'Exhumed', 'fxn-word fxn-exhume', 380);
        break;
      }
      case 'death': this.die(eid, b); break;
      case 'summon': this.enter(eid, 0); break;
    }
  }

  /** Minion entrance: rises out of a smoky portal of its class colour. */
  private enter(eid: string, ms: number) {
    const n = this.el(eid);
    if (!n) return;
    const c = this.fxOf(eid);
    n.animate(
      [
        { opacity: 0, transform: 'translateY(1.6em) scale(0.55)', filter: 'blur(6px) brightness(2.2)' },
        { opacity: 1, transform: 'translateY(-0.4em) scale(1.07)', filter: 'blur(0) brightness(1.5)', offset: 0.6 },
        { opacity: 1, transform: 'none', filter: 'none' },
      ],
      { duration: this.reduced ? 200 : 560, delay: ms, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' },
    );
    this.at(ms, () => {
      const b = this.box(eid);
      if (!b) return;
      const base: Pt = { x: b.x, y: b.y + b.h * 0.38, w: b.w * 1.5, h: b.h * 0.4 };
      this.overlay('fxo-portal', base, '', 0, { '--c': c.accent }, 900);
      this.p.burst(base.x, base.y, { n: 22, kind: 'smoke', color: ['#16120e', '#2a221a', '#0a0806'], r: b.w * 0.55, ry: 10, speed: [0.01, 0.05], angle: [-PI * 0.95, -PI * 0.05], grow: 0.025, life: [600, 1100], size: [8, 16], alpha: 0.8 });
      this.p.burst(base.x, base.y, { n: 16, color: [c.accent, c.bolt.core], r: b.w * 0.45, ry: 8, speed: [0.03, 0.12], angle: [-PI * 0.9, -PI * 0.1], gravity: -0.0002, life: [500, 900], size: [2, 5] });
      this.at(300, () => this.p.burst(base.x, base.y, { n: 12, kind: 'ash', color: ['#5a4c40', '#2a2420'], r: b.w * 0.5, ry: 4, speed: [0.06, 0.2], angle: [-PI, 0], gravity: 0.0006, life: [400, 700], size: [2, 4] }));
    });
  }

  /** Death: the minion's ghost chars, then crumbles to ash from the bottom up. */
  private die(eid: string, b: Pt) {
    const ghost = this.live.get(eid);
    if (ghost) {
      ghost.classList.add('fx-dissolve');
      setTimeout(() => { FxDirector.drop(ghost); this.live.delete(eid); }, 1100);
    }
    const rows = this.reduced ? 2 : 6;
    for (let k = 0; k < rows; k++) {
      const y = b.y + b.h * 0.45 - (k * b.h * 0.9) / rows;
      this.p.burst(b.x, y, { n: 10, kind: 'ash', color: ['#3a332c', '#6a5e50', '#1a1612', '#8a7a66'], r: b.w * 0.42, ry: 4, speed: [0.01, 0.06], angle: [-PI * 0.9, -PI * 0.1], gravity: -0.00006, drag: 0.0005, life: [800, 1500], size: [2, 5], delay: 120 + k * 95 });
      this.p.burst(b.x, y, { n: 3, color: ['#ff8a3a', '#ffb35a'], r: b.w * 0.4, ry: 3, speed: [0.01, 0.04], angle: [-PI * 0.8, -PI * 0.2], gravity: -0.0001, life: [500, 900], size: [2, 4], delay: 120 + k * 95 });
    }
    this.p.burst(b.x, b.y - b.h * 0.2, { n: 7, kind: 'smoke', color: ['#141210', '#221e1a'], r: b.w * 0.3, speed: [0.01, 0.04], angle: [-PI, 0], grow: 0.02, life: [900, 1400], size: [8, 14], alpha: 0.35, delay: 350 });
  }

  // ------------------------------------------------------------------ move-level choreography

  /** Attack: wind-up, strike, hit-stop at contact (where `impact` applies the state), recoil. */
  lunge = async (attackerEid: string, targetEid: string, impact: () => void) => {
    const a = this.el(attackerEid);
    const t = this.el(targetEid);
    if (!a || !t) { impact(); return; }
    const ar = a.getBoundingClientRect();
    const tr = t.getBoundingClientRect();
    const fx = tr.left + tr.width / 2 - (ar.left + ar.width / 2);
    const fy = tr.top + tr.height / 2 - (ar.top + ar.height / 2);
    const dist = Math.hypot(fx, fy) || 1;
    // stop when the edges meet rather than centre-to-centre
    const reach = Math.max(0, dist - (ar.height + tr.height) * 0.44) / dist;
    const k = this.reduced ? 0.25 : 1;
    const dx = fx * reach * k, dy = fy * reach * k;
    const tilt = Math.max(-14, Math.min(14, (fx / dist) * 14));
    const wind = 230, strike = 130, stop = this.reduced ? 0 : 80, back = 320;
    const total = wind + strike + stop + back;
    a.style.zIndex = '50';
    const anim = a.animate(
      [
        { transform: 'translate(0,0) scale(1) rotate(0deg)', filter: 'none', easing: 'cubic-bezier(.2,.7,.3,1)' },
        { transform: `translate(${-dx * 0.1}px,${-dy * 0.1 - 10}px) scale(1.16) rotate(${-tilt * 0.6}deg)`, filter: 'brightness(1.25) drop-shadow(0 1.2em 0.8em rgba(0,0,0,.7))', offset: wind / total, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: `translate(${dx}px,${dy}px) scale(1.04) rotate(${tilt * 0.4}deg)`, filter: 'brightness(1.4)', offset: (wind + strike) / total },
        { transform: `translate(${dx * 0.97}px,${dy * 0.97}px) scale(1.02) rotate(${tilt * 0.3}deg)`, filter: 'brightness(1.2)', offset: (wind + strike + stop) / total, easing: 'cubic-bezier(.3,.6,.3,1)' },
        { transform: 'translate(0,0) scale(1) rotate(0deg)', filter: 'none' },
      ],
      { duration: total },
    );
    const a0 = this.rel(ar);
    // wind-up dust and a streak during the strike
    this.at(wind - 40, () => {
      this.p.burst(a0.x, a0.y + a0.h * 0.4, { n: 10, kind: 'ash', color: ['#5a4c40', '#3a322a'], r: a0.w * 0.4, ry: 3, speed: [0.05, 0.15], angle: [-PI, 0], gravity: 0.0005, life: [300, 600], size: [2, 4] });
    });
    await delay(wind + strike);
    const tp = this.box(targetEid);
    if (tp) {
      const cx = tp.x - (fx / dist) * tp.h * 0.3, cy = tp.y - (fy / dist) * tp.h * 0.3;
      this.p.burst(cx, cy, { n: 10, color: ['#ffffff', '#fff0d0'], speed: [0, 0.04], size: [14, 24], life: [120, 220] });
    }
    this.setContext({ melee: { attacker: attackerEid, target: targetEid } });
    impact();
    await anim.finished.catch(() => undefined);
    a.style.zIndex = '';
  };

  /** A charged bolt from a caster to a chosen target before the state change. */
  cast = async (src: string, target: string, from?: string) => {
    const s = this.box(from ?? src), t = this.box(target);
    if (!s || !t) return;
    const c = this.fxOf(src);
    const style: BoltStyle = { ...c.bolt, size: c.bolt.size * 1.25 };
    this.p.burst(s.x, s.y, { n: 18, color: [style.glow, style.core], r: 70, inward: true, life: [160, 220], size: [3, 6] });
    this.p.ring(s.x, s.y, c.accent, 60, 260, 3);
    await delay(this.reduced ? 60 : 170);
    const dur = boltTime(s.x, s.y, t.x, t.y, style);
    const t2 = this.box(target) ?? t;
    await this.p.bolt(s.x, s.y, t2.x, t2.y, style, dur);
    this.setContext({ precast: { src, target } });
  };

  /** Hero power activation flare on the power disc. */
  powerFlare = async (idx: 0 | 1) => {
    const eid = `power-${idx}`;
    const b = this.box(eid);
    const c = this.fxOf(`h${idx}`);
    const n = this.el(eid);
    n?.animate([{ scale: '1', filter: 'none' }, { scale: '1.28', filter: 'brightness(1.9)', offset: 0.35 }, { scale: '1', filter: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    if (b) {
      this.p.ring(b.x, b.y, c.accent, b.w * 1.3, 420, 6);
      this.p.ring(b.x, b.y, '#ffffff', b.w * 0.9, 300, 3, 80);
      this.p.burst(b.x, b.y, { n: 26, kind: 'spark', color: [c.accent, c.bolt.core, ...c.hit.colors], r: b.w * 0.3, speed: [0.15, 0.45], drag: 0.003, life: [300, 600], size: [2, 5] });
      this.overlay('fxo-flare', b, '', 0, { '--c': c.accent }, 700);
    }
    await delay(this.reduced ? 80 : 240);
  };

  /** End-turn button press: a heavy thunk and sparks. */
  press = (n: HTMLElement | null) => {
    if (!n) return;
    n.animate([{ scale: '1' }, { scale: '0.9', offset: 0.3 }, { scale: '1.05', offset: 0.7 }, { scale: '1' }], { duration: 360, easing: 'ease-out' });
    const b = this.rel(n.getBoundingClientRect());
    this.p.burst(b.x, b.y, { n: 24, kind: 'spark', color: ['#ffd98a', '#ff9a3a', '#fff2d0'], r: b.w * 0.35, ry: b.h * 0.3, speed: [0.12, 0.4], drag: 0.003, gravity: 0.0006, life: [300, 600], size: [2, 4] });
    this.p.ring(b.x, b.y, '#ffd98a', b.w * 0.8, 380, 4);
  };

  /** Turn start: the active side's hero kindles and its mana re-fills. */
  turnStart = (mine: boolean, heroIdx: 0 | 1) => {
    const b = this.box(`h${heroIdx}`);
    const c = this.fxOf(`h${heroIdx}`);
    if (b) {
      this.p.ring(b.x, b.y, mine ? '#ffd98a' : '#ff4a3a', b.w * 1.2, 700, 5, 200);
      this.p.burst(b.x, b.y, { n: 26, color: mine ? ['#ffd98a', c.accent] : ['#ff5a3a', '#7a1010'], r: b.w * 0.55, speed: [0.01, 0.05], angle: [-PI, 0], gravity: -0.0002, life: [700, 1200], size: [3, 6], delay: 200 });
    }
    if (mine && !this.reduced) {
      this.root()?.querySelectorAll<HTMLElement>('.hero-row.mine .gem.full').forEach((gm, i) =>
        gm.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2.6)' }, { filter: 'brightness(1)' }], { duration: 420, delay: 250 + i * 55 }));
    }
  };

  /** Freshly drawn cards fly in from their deck. */
  dealIn = (cards: { node: HTMLElement; from: DOMRect | null; inner: boolean }[]) => {
    cards.forEach(({ node, from, inner }, i) => {
      const target = inner ? (node.firstElementChild as HTMLElement | null) ?? node : node;
      if (!from) return;
      const r = node.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (r.left + r.width / 2), dy = from.top + from.height / 2 - (r.top + r.height / 2);
      const d = this.reduced ? 0 : i * 110;
      target.animate(
        [
          { translate: `${dx}px ${dy}px`, scale: '0.35', rotate: '-25deg', opacity: 0.2, filter: 'brightness(0.4)' },
          { translate: `${dx * 0.35}px ${dy * 0.35 - 60}px`, scale: '0.8', rotate: '-8deg', opacity: 1, filter: 'brightness(1.4)', offset: 0.55 },
          { translate: '0 0', scale: '1', rotate: '0deg', opacity: 1, filter: 'none' },
        ],
        { duration: this.reduced ? 180 : 560, delay: d, fill: 'backwards', easing: 'cubic-bezier(.3,.7,.3,1)' },
      );
    });
  };

  /** A Sympathist binding snaps when one side dies. */
  chainSnap = (x1: number, y1: number, x2: number, y2: number) => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    this.p.burst(mx, my, { n: 26, kind: 'shard', color: ['#e5c4ff', '#a25cff', '#ffffff'], speed: [0.15, 0.5], drag: 0.002, gravity: 0.0008, life: [400, 800], size: [3, 6] });
    this.p.burst(mx, my, { n: 10, kind: 'spark', color: ['#ffffff', '#e5c4ff'], speed: [0.3, 0.6], life: [200, 400], size: [2, 4] });
    this.overlay('fxo-glyph fxo-chain fxo-snap', { x: mx, y: my, w: 80, h: 80 }, glyphSvg(IC.chains), 0, {}, 900);
  };

  /** The end: the fallen hero's portrait cracks, burns and shatters; the victor is lit. */
  finale = async (losers: (0 | 1)[], winner: 0 | 1 | null) => {
    const short = this.reduced;
    for (const idx of losers) {
      const eid = `h${idx}`;
      const n = this.el(eid);
      const b = this.box(eid);
      if (!n || !b) continue;
      const cracks = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * PI * 2 + Math.random() * 0.5;
        let x = 50, y = 50, d = `M50 50`;
        for (let s = 0; s < 4; s++) {
          const r = 9 + Math.random() * 6;
          x += Math.cos(a + (Math.random() - 0.5) * 0.9) * r;
          y += Math.sin(a + (Math.random() - 0.5) * 0.9) * r;
          d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        return `<path d="${d}" style="animation-delay:${(i * 0.07).toFixed(2)}s"/>`;
      }).join('');
      this.overlay('fxo-cracks', b, `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${cracks}</svg>`, 0, {}, 2600);
      n.animate(
        [
          { filter: 'none', translate: '0 0' },
          { filter: 'brightness(1.4) sepia(0.6) saturate(1.6)', translate: '-3px 1px', offset: 0.3 },
          { filter: 'brightness(1.8) sepia(1) saturate(2) hue-rotate(-20deg)', translate: '3px -1px', offset: 0.6 },
          { filter: 'brightness(2.4) sepia(1)', translate: '-2px 0', offset: 0.9 },
          { filter: 'brightness(3) sepia(1)', translate: '0 0' },
        ],
        { duration: short ? 300 : 1100, fill: 'forwards' },
      );
      for (let k = 0; k < (short ? 1 : 5); k++) {
        this.p.burst(b.x, b.y, { n: 14, color: ['#ff8a3a', '#ffb35a', '#ff4a1a'], r: b.w * 0.45, speed: [0.01, 0.06], angle: [-PI * 0.9, -PI * 0.1], gravity: -0.0003, life: [600, 1100], size: [2, 5], delay: k * 200 });
      }
      this.at(short ? 300 : 1150, () => {
        this.p.burst(b.x, b.y, { n: 20, color: ['#ffffff', '#ffe0b0'], speed: [0, 0.05], size: [26, 40], life: [160, 280] });
        this.p.ring(b.x, b.y, '#ffb35a', 420, 700, 12);
        this.p.burst(b.x, b.y, { n: 70, kind: 'shard', color: ['#4a4036', '#7a6a58', '#2a241e', '#b89a70', '#ff8a3a'], r: b.w * 0.35, speed: [0.2, 0.8], drag: 0.0015, gravity: 0.0012, life: [800, 1500], size: [5, 12] });
        this.p.burst(b.x, b.y, { n: 40, kind: 'ash', color: ['#3a332c', '#6a5e50', '#1a1612'], r: b.w * 0.4, speed: [0.02, 0.1], gravity: -0.0001, life: [1200, 2000], size: [2, 5] });
        this.p.burst(b.x, b.y, { n: 24, kind: 'smoke', color: ['#141210', '#221e1a'], r: b.w * 0.3, speed: [0.02, 0.08], grow: 0.03, life: [1200, 1800], size: [14, 26] });
        n.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.12' }], { duration: 300, fill: 'forwards' });
        this.shake(11);
      });
    }
    if (winner !== null) {
      const b = this.box(`h${winner}`);
      if (b) {
        this.overlay('fxo-pillar', b, '', short ? 200 : 900, {}, 2400);
        this.p.burst(b.x, b.y, { n: 40, color: ['#fff4c8', '#ffd98a'], r: b.w * 0.5, speed: [0.01, 0.06], angle: [-PI, 0], gravity: -0.0003, life: [900, 1500], size: [2, 6], delay: short ? 200 : 1000 });
      }
    }
    await delay(short ? 600 : 1900);
  };
}
