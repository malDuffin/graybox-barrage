import type { Enemy, World } from "./world";

export function formationKind(w: World): World["formKind"] {
  if (w.classic.id === "experiment") return null;
  if (w.classic.id === "galax-wing") return "galaxian";
  if (w.mode === "invader" || w.classic.id === "star-descent" || w.classic.pattern === "formation") return "invaders";
  return null;
}

function takeEnemy(w: World): Enemy | null {
  return w.enemies.find((e) => !e.alive) ?? null;
}

function place(
  e: Enemy,
  opts: {
    col: number;
    row: number;
    hx: number;
    hy: number;
    role: string;
    scale: number;
    sx: number;
    sy: number;
    hue: number;
    elite?: boolean;
    hp?: number;
  },
) {
  e.alive = true;
  e.boss = false;
  e.elite = opts.elite ?? false;
  e.hp = opts.hp ?? (e.elite ? 2 : 1);
  e.maxHp = e.hp;
  e.timer = 0.3 + Math.random() * 0.8;
  e.phase = 0;
  e.letter = "";
  e.z = 0;
  e.vx = 0;
  e.vy = 0;
  e.pods = 0;
  e.col = opts.col;
  e.row = opts.row;
  e.formX = opts.hx;
  e.formY = opts.hy;
  e.x = opts.hx;
  e.y = opts.hy;
  e.role = opts.role;
  e.scale = opts.scale;
  e.sx = opts.sx;
  e.sy = opts.sy;
  e.hue = opts.hue;
  e.formState = 0;
}

export function spawnFormation(w: World) {
  const kind = w.formKind;
  if (!kind) return;
  for (const e of w.enemies) e.alive = false;
  const { minX, maxX, minY, maxY } = w.play;
  const cx = (minX + maxX) * 0.5;
  const top = maxY - 1.35;
  let n = 0;

  if (kind === "invaders") {
    const cols = 11;
    const rows = 5;
    const gapX = Math.min(1.42, (maxX - minX - 2.2) / (cols - 1));
    const gapY = Math.min(1.18, (maxY - minY) * 0.085);
    const left = cx - ((cols - 1) * gapX) * 0.5;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const e = takeEnemy(w);
        if (!e) return;
        const role = row === 0 ? "squid" : row <= 2 ? "crab" : "octo";
        place(e, {
          col,
          row,
          hx: left + col * gapX,
          hy: top - row * gapY,
          role,
          scale: role === "squid" ? 0.78 : role === "crab" ? 0.95 : 1.12,
          sx: role === "squid" ? 0.62 : role === "crab" ? 1.18 : 1.22,
          sy: role === "squid" ? 0.92 : role === "crab" ? 0.62 : 0.88,
          hue: role === "squid" ? 0.48 : role === "crab" ? 0.88 : 0.32,
        });
        n += 1;
      }
    }
  } else {
    const gapX = Math.min(1.28, (maxX - minX - 2.4) / 9);
    const gapY = Math.min(1.05, (maxY - minY) * 0.075);
    const left10 = cx - 4.5 * gapX;
    const left8 = cx - 3.5 * gapX;
    const flags = [1.5, 3.5, 5.5, 7.5];
    for (const col of flags) {
      const e = takeEnemy(w);
      if (!e) return;
      place(e, {
        col,
        row: 0,
        hx: left10 + col * gapX,
        hy: top,
        role: "flag",
        scale: 1.35,
        sx: 1.4,
        sy: 0.72,
        hue: 0.12,
        elite: true,
        hp: 2,
      });
      n += 1;
    }
    for (const row of [1, 2]) {
      for (let col = 0; col < 8; col++) {
        const e = takeEnemy(w);
        if (!e) return;
        place(e, {
          col,
          row,
          hx: left8 + col * gapX,
          hy: top - row * gapY,
          role: "red",
          scale: 0.98,
          sx: 1.05,
          sy: 0.7,
          hue: 0.98,
        });
        n += 1;
      }
    }
    for (const row of [3, 4, 5]) {
      for (let col = 0; col < 10; col++) {
        const e = takeEnemy(w);
        if (!e) return;
        place(e, {
          col,
          row,
          hx: left10 + col * gapX,
          hy: top - row * gapY,
          role: "blue",
          scale: 0.82,
          sx: 0.82,
          sy: 0.58,
          hue: 0.58,
        });
        n += 1;
      }
    }
  }

  w.formDir = 1;
  w.formOx = 0;
  w.formOy = 0;
  w.formStep = 0;
  w.diveCd = 1.4;
  w.ufoCd = 7 + Math.random() * 4;
  if (!w.lab) {
    w.quota = n;
    w.kills = 0;
    w.bossArmed = true;
  }
}

export function spawnCluster(w: World, count = 12) {
  const { minX, maxX, minY, maxY } = w.play;
  for (let i = 0; i < count; i++) {
    const e = takeEnemy(w);
    if (!e) return;
    e.alive = true;
    e.boss = false;
    e.elite = Math.random() < 0.22;
    e.hp = e.elite ? 2 : 1;
    e.maxHp = e.hp;
    e.timer = Math.random();
    e.phase = 0;
    e.letter = "";
    e.z = 0;
    e.vx = 0;
    e.vy = 0;
    e.pods = 0;
    e.role = "";
    e.formState = 0;
    e.scale = e.elite ? 1.2 : 1;
    e.sx = 1;
    e.sy = 1;
    e.hue = 0.95 + Math.random() * 0.08;
    e.x = minX + 1.4 + Math.random() * Math.max(1, maxX - minX - 2.8);
    e.y = minY + (maxY - minY) * (0.48 + Math.random() * 0.42);
    e.formX = e.x;
    e.formY = e.y;
    e.col = 0;
    e.row = 0;
  }
}

export function formationAlive(w: World) {
  return w.enemies.filter((e) => e.alive && e.role && e.role !== "ufo").length;
}

export function stepFormation(w: World, dt: number) {
  if (!w.formKind) return;
  if (w.formKind === "invaders") stepInvaders(w, dt);
  else stepGalaxian(w, dt);
}

function stepInvaders(w: World, dt: number) {
  const members = w.enemies.filter((e) => e.alive && e.role && e.role !== "ufo");
  const n = members.length;
  if (!n) return;
  const frac = n / 55;
  const interval = 0.07 + 0.5 * frac * frac;
  w.formStep += dt;
  if (w.formStep < interval) {
    for (const e of members) {
      e.x = e.formX + w.formOx;
      e.y = e.formY + w.formOy;
    }
    return;
  }
  w.formStep = 0;
  const step = 0.32;
  let next = w.formOx + w.formDir * step;
  let hit = false;
  for (const e of members) {
    const x = e.formX + next;
    if (x > w.play.maxX - 0.7 || x < w.play.minX + 0.7) hit = true;
  }
  if (hit) {
    w.formDir *= -1;
    w.formOy -= 0.42;
    next = w.formOx;
  } else w.formOx = next;
  for (const e of members) {
    e.x = e.formX + w.formOx;
    e.y = e.formY + w.formOy;
  }
}

function stepGalaxian(w: World, dt: number) {
  w.formOx = Math.sin(w.time * 0.55) * 2.15;
  const members = w.enemies.filter((e) => e.alive && e.role && e.role !== "ufo");
  w.diveCd -= dt;
  if (w.diveCd <= 0) {
    w.diveCd = 1.15 + Math.random() * 1.1;
    const pool = members.filter((e) => e.formState === 0);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      pick.formState = 1;
      pick.phase = 0;
      pick.vx = (w.player.x - pick.x) * 0.35;
      pick.vy = -2.2;
      if (pick.role === "flag") {
        const escorts = pool.filter((e) => e.role === "red" && Math.abs(e.x - pick.x) < 2.4).slice(0, 2);
        for (const es of escorts) {
          es.formState = 1;
          es.phase = 0;
          es.vx = pick.vx;
          es.vy = pick.vy;
        }
      }
    }
  }
  for (const e of members) {
    const hx = e.formX + w.formOx;
    const hy = e.formY + w.formOy;
    if (e.formState === 0) {
      e.x += (hx - e.x) * (1 - Math.exp(-10 * dt));
      e.y += (hy - e.y) * (1 - Math.exp(-10 * dt));
      continue;
    }
    if (e.formState === 1) {
      const dx = w.player.x - e.x;
      const dy = w.player.y - e.y;
      const len = Math.hypot(dx, dy) || 1;
      const spd = 7.5 + (e.role === "flag" ? 1.2 : 0);
      e.vx += (dx / len * spd - e.vx) * 1.8 * dt;
      e.vy += ((dy / len) * spd - 2.4 - e.vy) * 1.6 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.phase += dt;
      if (e.y < w.play.minY - 1.4) {
        e.formState = 2;
        e.x = hx;
        e.y = w.play.maxY + 1.6;
        e.vx = 0;
        e.vy = -4;
      }
      continue;
    }
    e.x += (hx - e.x) * (1 - Math.exp(-3.5 * dt));
    e.y += (hy - e.y) * (1 - Math.exp(-3.2 * dt));
    if (Math.hypot(e.x - hx, e.y - hy) < 0.35) {
      e.formState = 0;
      e.x = hx;
      e.y = hy;
    }
  }
}

export function canFormationFire(w: World, e: Enemy) {
  if (!e.role || e.role === "ufo") return false;
  if (w.formKind === "galaxian") return e.formState === 1;
  if (w.formKind !== "invaders") return false;
  for (const o of w.enemies) {
    if (!o.alive || o === e || o.col !== e.col) continue;
    if (o.role && o.role !== "ufo" && o.formY < e.formY - 0.05) return false;
  }
  return true;
}

export function spawnUfo(w: World) {
  if (w.formKind !== "invaders") return;
  const e = takeEnemy(w);
  if (!e) return;
  const fromLeft = Math.random() < 0.5;
  e.alive = true;
  e.boss = false;
  e.elite = true;
  e.hp = 1;
  e.maxHp = 1;
  e.timer = 9;
  e.phase = 0;
  e.letter = "";
  e.z = 0;
  e.pods = 0;
  e.role = "ufo";
  e.formState = 0;
  e.scale = 1.35;
  e.sx = 1.7;
  e.sy = 0.45;
  e.hue = 0.04;
  e.y = w.play.maxY - 0.55;
  e.x = fromLeft ? w.play.minX - 1.4 : w.play.maxX + 1.4;
  e.vx = fromLeft ? 5.4 : -5.4;
  e.vy = 0;
  e.formX = e.x;
  e.formY = e.y;
  e.col = 0;
  e.row = 0;
}
