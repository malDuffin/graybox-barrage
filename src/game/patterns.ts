import type { PatternKind } from "./catalog";
import { aimAxes } from "./input";
import {
  GUN_TINT,
  bladeCount,
  bitCount,
  enemyShotTint,
  isArena,
  laserSpan,
  optionCount,
  hasForce,
  spawnBullet,
  world,
  type Enemy,
  type World,
} from "./world";

const LETTERS = "EEEEEEEEETTTTTAAAAIIIINNNNOOOOSSSSRRRRHHDDLCCUUMMFFPPGYWBVKXJQZ";

export function randomLetter() {
  return LETTERS[Math.floor(Math.random() * LETTERS.length)] ?? "E";
}

export function firePattern(
  w: World,
  kind: PatternKind,
  e: Enemy,
  rank: number,
) {
  const ox = e.x;
  const oy = e.y;
  const px = w.player.x;
  const py = w.player.y;
  const speed = 3.4 + rank * 3.2;
  const color = enemyShotTint(e.hue, e.boss, e.elite);
  const mul = Math.min(2.75, Math.max(1, e.maxHp));
  const sz = (s: number) => s * mul;
  const axis = fireAxis(w, e, px, py);

  if (kind === "aimed" || kind === "letters") {
    spawnBullet(w.ebullets, ox, oy, 0, axis.vx, axis.vy, 0, speed + 1.4, 5, sz(0.22), kind === "letters" ? randomLetter() : "", { color });
    if (e.elite && kind === "aimed" && w.formKind !== "invaders") {
      const a = Math.atan2(axis.vy, axis.vx);
      for (const off of [-0.22, 0.22]) {
        spawnBullet(w.ebullets, ox, oy, 0, Math.cos(a + off), Math.sin(a + off), 0, speed + 0.6, 4.6, sz(0.2), "", { color });
      }
    }
    return;
  }
  if (kind === "fan") {
    const n = 5 + Math.floor(rank * 5);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      spawnBullet(w.ebullets, ox, oy, 0, axis.vx + axis.vy * t * 1.35, axis.vy - axis.vx * t * 1.35, 0, speed, 4.5, sz(0.2), "", { color });
    }
    return;
  }
  if (kind === "spiral") {
    if (w.formKind || w.classic.axis === "fixed") {
      spawnBullet(w.ebullets, ox, oy, 0, axis.vx, axis.vy, 0, speed * 0.85, 5, sz(0.18), "", { color });
      return;
    }
    const n = 10 + Math.floor(rank * 10);
    const spin = w.time * (1.4 + rank);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + spin;
      spawnBullet(w.ebullets, ox, oy, 0, Math.cos(a), Math.sin(a), 0, speed * 0.85, 5, sz(0.18), "", { color });
    }
    return;
  }
  if (kind === "circle") {
    if (w.formKind || w.classic.axis === "fixed") {
      spawnBullet(w.ebullets, ox, oy, 0, axis.vx, axis.vy, 0, speed * 0.75, 5, sz(0.18), "", { color });
      return;
    }
    const n = 14 + Math.floor(rank * 8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      spawnBullet(w.ebullets, ox, oy, 0, Math.cos(a), Math.sin(a), 0, speed * 0.75, 5, sz(0.18), "", { color });
    }
    return;
  }
  if (kind === "formation") {
    spawnBullet(w.ebullets, ox, oy, 0, axis.vx, axis.vy, 0, speed * 0.7, 5, sz(0.22), "", { color });
  }
}

function fireAxis(w: World, e: Enemy, px: number, py: number) {
  if (w.lab && w.labCfg.shot === "down") {
    return w.classic.axis === "horizontal" ? { vx: -1, vy: 0 } : { vx: 0, vy: -1 };
  }
  if (w.formKind === "invaders" || e.role === "ufo") return { vx: 0, vy: -1 };
  if (w.formKind === "galaxian") {
    const dx = Math.max(-0.28, Math.min(0.28, (px - e.x) * 0.08));
    return { vx: dx, vy: -1 };
  }
  if (isArena(w)) {
    return { vx: px - e.x, vy: py - e.y };
  }
  if (w.classic.axis === "horizontal") return { vx: -1, vy: 0 };
  return { vx: 0, vy: -1 };
}

function fwd(w: World) {
  return w.classic.axis === "horizontal" ? { vx: 1, vy: 0 } : { vx: 0, vy: 1 };
}

function shot(
  w: World,
  x: number,
  y: number,
  vx: number,
  vy: number,
  speed = 22,
  size = 0.2,
  extra?: { home?: boolean; bounce?: number; damage?: number; pierce?: boolean; life?: number; tint?: readonly [number, number, number]; beam?: number; missile?: boolean; grenade?: boolean; grav?: number },
) {
  const missile = extra?.missile ?? extra?.home ?? false;
  const t = extra?.tint ?? (missile ? GUN_TINT.missile : extra?.grenade ? GUN_TINT.grenade : GUN_TINT.main);
  spawnBullet(w.pbullets, x, y, 0, vx, vy, 0, speed, extra?.life ?? 2.4, size, "", {
    home: extra?.home,
    missile,
    grenade: extra?.grenade,
    grav: extra?.grav,
    bounce: extra?.bounce,
    damage: extra?.damage,
    pierce: extra?.pierce,
    beam: extra?.beam,
    color: { r: t[0], g: t[1], b: t[2] },
  });
}

export function firePlayer(w: World) {
  const p = w.player;
  const max = w.maxLoadout;
  const { vx, vy } = fwd(w);
  if (w.lab) {
    fireLab(w, vx, vy, max);
    return;
  }
  const id = w.classic.id;
  const nOpt = optionCount(w);
  const nBit = bitCount(w);
  const nBlade = bladeCount(w);
  const span = laserSpan(w);

  if (w.mode === "invader" || id === "star-descent" || id === "galax-wing") {
    shot(w, p.x, p.y, vx, vy, 22, 0.16, { tint: GUN_TINT.main });
    return;
  }

  if (id === "letter-rack" || w.mode === "letters") {
    shot(w, p.x, p.y, vx, vy, 24, 0.16, { tint: GUN_TINT.main });
    if (max) {
      shot(w, p.x - 0.28, p.y, vx, vy, 22, 0.14, { tint: GUN_TINT.option });
      shot(w, p.x + 0.28, p.y, vx, vy, 22, 0.14, { tint: GUN_TINT.option });
    }
    if (!w.pbullets.some((b) => b.alive && b.grenade)) {
      shot(w, p.x, p.y, vx * 0.45, vy * 0.45 + 0.35, 6.2, 0.34, {
        grenade: true,
        grav: 22,
        life: 4.5,
        damage: 3,
        tint: GUN_TINT.grenade,
      });
    }
    return;
  }

  if (id === "xevi-field") {
    shot(w, p.x, p.y, vx, vy, 24, 0.18, { tint: GUN_TINT.main });
    if (!w.pbullets.some((b) => b.alive && b.grenade)) {
      shot(w, p.x, p.y, 0, 0.35, 5, 0.3, { grenade: true, grav: 18, life: 4, damage: 3, tint: GUN_TINT.grenade });
    }
    return;
  }

  if (id === "mega-blast" || w.mode === "megablast") {
    const a = w.options[0];
    const b = w.options[1];
    if (a) shot(w, a.x, a.y, vx, vy, 24, 0.18, { tint: GUN_TINT.side });
    if (b) shot(w, b.x, b.y, vx, vy, 24, 0.18, { tint: GUN_TINT.option });
    if (max) {
      shot(w, p.x, p.y, vx, vy, 28, 0.1, { damage: 2, pierce: true, beam: span, life: 0.45, tint: GUN_TINT.laser });
      shot(w, p.x - 0.55, p.y, -0.45, 0.9, 18, 0.16, { tint: GUN_TINT.main });
      shot(w, p.x + 0.55, p.y, 0.45, 0.9, 18, 0.16, { tint: GUN_TINT.main });
    }
    return;
  }

  if (w.mode === "powerline" || id === "power-line" || id === "thunder-rail" || id === "gate-thunder") {
    if (max) {
      shot(w, p.x, p.y, vx, vy, 40, 0.08, { pierce: true, beam: span, life: 0.4, damage: 2, tint: GUN_TINT.laser });
      shot(w, p.x, p.y, vx * 0.55 - vy * 0.55, vy * 0.55 + vx * 0.55, 16, 0.2, {
        home: true,
        missile: true,
        life: 3,
        tint: GUN_TINT.missile,
      });
    } else {
      shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
    }
    for (let i = 0; i < nOpt; i++) {
      const o = w.options[i];
      if (!o) continue;
      if (max) shot(w, o.x, o.y, vx, vy, 40, 0.07, { pierce: true, beam: span * 0.85, life: 0.35, tint: GUN_TINT.option });
      else shot(w, o.x, o.y, vx, vy, 20, 0.18, { tint: GUN_TINT.option });
    }
    return;
  }

  if (w.mode === "forcecore" || id === "force-core" || id === "dragon-hull") {
    shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
    for (let i = 0; i < nBit; i++) {
      const b = w.bits[i];
      if (b) shot(w, b.x, b.y, vx, vy, 18, 0.16, { tint: GUN_TINT.bit });
    }
    return;
  }

  if (id === "wide-fish" || id === "year-1942" || id === "twin-bell" || id === "soldier-star" || id === "pro-gear" || id === "cotton-field") {
    const spread = max ? 3 : 2;
    for (let i = 0; i < spread; i++) {
      const t = i / (spread - 1) - 0.5;
      shot(w, p.x + t * 0.45, p.y, vx - vy * t * 0.35, vy + vx * t * 0.35, 22, 0.18, {
        tint: i === 0 ? GUN_TINT.main : GUN_TINT.option,
      });
    }
    if (max) shot(w, p.x, p.y, vx, vy, 18, 0.2, { home: true, missile: true, life: 3, tint: GUN_TINT.missile });
    return;
  }

  if (id === "raid-storm") {
    shot(w, p.x - 0.22, p.y, vx, vy, 26, 0.16, { tint: GUN_TINT.main });
    shot(w, p.x + 0.22, p.y, vx, vy, 26, 0.16, { tint: GUN_TINT.option });
    if (max) {
      shot(w, p.x - 0.4, p.y, vx - 0.15, vy, 14, 0.2, { home: true, missile: true, life: 3.2, tint: GUN_TINT.missile });
      shot(w, p.x + 0.4, p.y, vx + 0.15, vy, 14, 0.2, { home: true, missile: true, life: 3.2, tint: GUN_TINT.missile });
    }
    return;
  }

  if (id === "laser-blaze" || id === "layer-cut" || id === "lane-cutter" || w.mode === "laser") {
    const lanes = max ? [-0.7, -0.35, 0, 0.35, 0.7] : [-0.32, 0, 0.32];
    for (const off of lanes) {
      const core = off === 0;
      shot(w, p.x - vy * off, p.y + vx * off, vx, vy, 52, core ? 0.1 : 0.07, {
        beam: span,
        pierce: true,
        life: 0.42,
        damage: core ? 1.4 : 1,
        tint: core ? GUN_TINT.laser : GUN_TINT.option,
      });
    }
    return;
  }

  if (
    w.mode === "danmaku" ||
    id === "bee-hive" ||
    id === "insect-hive" ||
    id === "recca-rush" ||
    id === "metal-frame" ||
    id === "silver-gun" ||
    id === "polarity" ||
    id === "battle-gear" ||
    id === "bat-rider" ||
    id === "point-blank"
  ) {
    const n = max ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const tint = i === Math.floor(n / 2) ? GUN_TINT.main : Math.abs(t) > 0.4 ? GUN_TINT.side : GUN_TINT.option;
      shot(w, p.x, p.y, vx - vy * t * 0.7, vy + vx * t * 0.7, 26, 0.13, { tint });
    }
    if (max) shot(w, p.x, p.y, vx, vy, 44, 0.08, { pierce: true, beam: span, life: 0.38, tint: GUN_TINT.laser });
    return;
  }

  if (w.mode === "tilt" || id === "geometry-grid") {
    shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
    for (let i = 0; i < nOpt; i++) {
      const o = w.options[i];
      if (o) shot(w, o.x, o.y, vx, vy, 20, 0.18, { tint: GUN_TINT.option });
    }
    if (max && w.force.attached && !hasForce(w)) shot(w, w.force.x, w.force.y, vx, vy, 28, 0.24, { damage: 2, tint: GUN_TINT.force });
    return;
  }

  if (w.mode === "homing" || id === "seeker-pack") {
    const n = max ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      shot(w, p.x + t * 0.5, p.y, t * 0.4, 1, 9 + Math.abs(t), 0.22, { home: true, missile: true, life: 3.8, tint: GUN_TINT.missile });
    }
    return;
  }

  if (w.mode === "orbit" || id === "orbit-ring") {
    shot(w, p.x, p.y, vx, vy, 20, 0.2, { tint: GUN_TINT.main });
    for (let i = 0; i < nBlade; i++) {
      const bl = w.blades[i];
      if (!bl) continue;
      shot(w, bl.x, bl.y, bl.x - p.x, bl.y - p.y + 1, 16, 0.16, { tint: GUN_TINT.blade });
    }
    return;
  }

  if (w.mode === "ricochet" || id === "bank-shot") {
    const n = max ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const tint = i === Math.floor(n / 2) ? GUN_TINT.main : GUN_TINT.option;
      shot(w, p.x, p.y, Math.sin(t * 1.2), 1, 16, 0.2, { bounce: max ? 5 : 3, life: 4.5, tint });
    }
    return;
  }

  if (w.mode === "twin" || id === "twin-vector") {
    const aim = aimAxes();
    const ax = aim.x;
    const ay = aim.y;
    const n = max ? 5 : 2;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const ox = -ay * t * 0.35;
      const oy = ax * t * 0.35;
      const tint = i === Math.floor(n / 2) ? GUN_TINT.main : GUN_TINT.option;
      shot(w, p.x + ox, p.y + oy, ax + ox * 0.4, ay + oy * 0.4, 22, 0.2, { tint });
    }
    if (max) shot(w, p.x, p.y, ax, ay, 12, 0.22, { home: true, missile: true, life: 3, tint: GUN_TINT.missile });
    return;
  }

  if (w.mode === "charge" || id === "charge-rail" || id === "image-fight") {
    shot(w, p.x, p.y, vx, vy, 18, 0.18, { tint: GUN_TINT.main });
    if (max) {
      shot(w, p.x - 0.3, p.y, vx, vy, 16, 0.16, { tint: GUN_TINT.option });
      shot(w, p.x + 0.3, p.y, vx, vy, 16, 0.16, { tint: GUN_TINT.option });
    }
    return;
  }

  shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
  if (max) {
    shot(w, p.x - vy * 0.35, p.y + vx * 0.35, vx, vy, 22, 0.18, { tint: GUN_TINT.side });
    shot(w, p.x + vy * 0.35, p.y - vx * 0.35, vx, vy, 22, 0.18, { tint: GUN_TINT.option });
  }
}

function fireLab(w: World, vx: number, vy: number, max: boolean) {
  const p = w.player;
  const span = laserSpan(w);
  const load = w.labCfg.loadout;
  const guns = (kind: "single" | "twin" | "spread" | "laser" | "missiles" | "grenade" | "options" | "force" | "sideguns") => {
    if (kind === "single") shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
    if (kind === "twin") {
      shot(w, p.x - 0.28, p.y, vx, vy, 24, 0.18, { tint: GUN_TINT.main });
      shot(w, p.x + 0.28, p.y, vx, vy, 24, 0.18, { tint: GUN_TINT.option });
    }
    if (kind === "spread") {
      const n = max ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) - 0.5;
        shot(w, p.x, p.y, vx - vy * t * 0.7, vy + vx * t * 0.7, 24, 0.16, { tint: i === Math.floor(n / 2) ? GUN_TINT.main : GUN_TINT.option });
      }
    }
    if (kind === "laser") {
      const lanes = max ? [-0.5, 0, 0.5] : [0];
      for (const off of lanes) {
        shot(w, p.x - vy * off, p.y + vx * off, vx, vy, 52, 0.09, { beam: span, pierce: true, life: 0.4, tint: GUN_TINT.laser });
      }
    }
    if (kind === "missiles") {
      const n = max ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n - 1) - 0.5;
        shot(w, p.x + t * 0.4, p.y, vx + t * 0.3, vy, 12, 0.2, { home: true, missile: true, life: 3.4, tint: GUN_TINT.missile });
      }
    }
    if (kind === "grenade") {
      shot(w, p.x, p.y, vx, vy, 22, 0.16, { tint: GUN_TINT.main });
      if (!w.pbullets.some((b) => b.alive && b.grenade)) {
        shot(w, p.x, p.y, vx * 0.4, vy * 0.4 + 0.35, 6, 0.34, { grenade: true, grav: 22, life: 4.5, damage: 3, tint: GUN_TINT.grenade });
      }
    }
    if (kind === "options") {
      shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
      for (const o of w.options.slice(0, optionCount(w))) shot(w, o.x, o.y, vx, vy, 20, 0.18, { tint: GUN_TINT.option });
    }
    if (kind === "force") {
      shot(w, p.x, p.y, vx, vy, 24, 0.2, { tint: GUN_TINT.main });
    }
    if (kind === "sideguns") {
      const a = w.options[0];
      const b = w.options[1];
      if (a) shot(w, a.x, a.y, vx, vy, 24, 0.18, { tint: GUN_TINT.side });
      if (b) shot(w, b.x, b.y, vx, vy, 24, 0.18, { tint: GUN_TINT.option });
    }
  };
  if (load === "full") {
    guns("twin");
    guns("options");
    if (max) guns("laser");
    guns("missiles");
    return;
  }
  guns(load);
}

export function fireForce(w: World) {
  if (!hasForce(w)) return;
  const { vx, vy } = fwd(w);
  const max = w.maxLoadout;
  const span = laserSpan(w);
  shot(w, w.force.x, w.force.y, vx, vy, max ? 28 : 22, max ? 0.12 : 0.2, {
    damage: 2,
    pierce: max,
    beam: max ? span * 0.62 : 0,
    life: max ? 0.38 : 2.1,
    tint: GUN_TINT.force,
  });
}

export function fireSecondary(w: World) {
  const p = w.player;
  const { vx, vy } = fwd(w);
  const spread = 0.32;
  shot(w, p.x, p.y, vx - vy * spread, vy + vx * spread, 12, 0.22, {
    home: true,
    missile: true,
    life: 3.4,
    damage: 1,
    tint: GUN_TINT.missile,
  });
  shot(w, p.x, p.y, vx + vy * spread, vy - vx * spread, 12, 0.22, {
    home: true,
    missile: true,
    life: 3.4,
    damage: 1,
    tint: GUN_TINT.missile,
  });
  if (w.maxLoadout) {
    shot(w, p.x, p.y, vx, vy, 14, 0.26, { home: true, missile: true, life: 3.8, damage: 2, tint: GUN_TINT.missile });
    shot(w, p.x, p.y, -vy, vx, 11, 0.18, { home: true, missile: true, life: 3, tint: GUN_TINT.missile });
    shot(w, p.x, p.y, vy, -vx, 11, 0.18, { home: true, missile: true, life: 3, tint: GUN_TINT.missile });
  }
}

export function releaseCharge(w: World) {
  if (w.charge < 0.15) {
    w.charge = 0;
    return;
  }
  const p = w.player;
  const power = w.charge;
  const { vx, vy } = fwd(w);
  const speed = 28 + power * 18;
  const dmg = 2 + Math.floor(power * 8);
  const span = laserSpan(w);
  shot(w, p.x, p.y, vx, vy, speed, 0.12 + power * 0.16, {
    damage: dmg,
    pierce: true,
    life: 0.55 + power * 0.35,
    beam: span * (0.55 + power * 0.45),
    tint: GUN_TINT.charge,
  });
  if (w.maxLoadout && power > 0.55) {
    shot(w, p.x, p.y, vx - vy * 0.22, vy + vx * 0.22, speed * 0.9, 0.1 + power * 0.1, {
      damage: dmg,
      pierce: true,
      life: 0.5 + power * 0.25,
      beam: span * 0.7,
      tint: GUN_TINT.side,
    });
    shot(w, p.x, p.y, vx + vy * 0.22, vy - vx * 0.22, speed * 0.9, 0.1 + power * 0.1, {
      damage: dmg,
      pierce: true,
      life: 0.5 + power * 0.25,
      beam: span * 0.7,
      tint: GUN_TINT.side,
    });
  }
  w.charge = 0;
}

export function playerShot(w: World, x: number, y: number, _z: number, extra = false) {
  const { vx, vy } = fwd(w);
  shot(w, x, y, vx, vy, extra ? 26 : 22, extra ? 0.22 : 0.2, extra ? { damage: 2 } : undefined);
}

export function _touch() {
  return world.time;
}
