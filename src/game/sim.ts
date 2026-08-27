import { ACTS, DIFFS, comboMul, findStage, unlockStage } from "./campaign";
import { bestWord, modeTitle, nextDemoPick } from "./catalog";
import { playSting, sfx, syncMusic } from "./audio";
import { consumeSecondary, consumeWipe, moveAxes, wantsFire } from "./input";
import { fireForce, firePattern, firePlayer, fireSecondary, randomLetter, releaseCharge } from "./patterns";
import { bladeCount, bitCount, clampPlayer, copyPlay, flankSlots, hasForce, isArena, oneShotMode, optionCount, pileIndex, placePlayer, resetRun, spawnExplosion, toast, writeHigh, type Enemy, type World } from "./world";
import { canFormationFire, formationAlive, spawnUfo, stepFormation } from "./formation";
import { usesForce, usesSideGuns, usesTrail } from "./experiment";
import { stepPhysics } from "./physics";

const STEP = 1 / 60;
let acc = 0;

export function tick(w: World, dtRaw: number) {
  const dt = Math.min(dtRaw, 0.08);
  syncMusic(w);
  stepPhysics(w.play, w.player, w.pbullets, Math.min(dt, 0.05));
  if (!w.running || w.paused || w.over || w.cleared) {
    w.trauma = Math.max(0, w.trauma - dt * 2);
    w.bombFlash = Math.max(0, w.bombFlash - dt * 2.4);
    return;
  }
  if (w.hitstop > 0) {
    w.hitstop -= dt;
    w.trauma = Math.max(0, w.trauma - dt * 1.5);
    w.bombFlash = Math.max(0, w.bombFlash - dt * 2.4);
    stepParticles(w, Math.min(dt, 0.05));
    return;
  }
  acc += dt;
  while (acc >= STEP) {
    step(w, STEP);
    acc -= STEP;
  }
}

function step(w: World, dt: number) {
  w.time += dt;
  w.toastT = Math.max(0, w.toastT - dt);
  w.trauma = Math.max(0, w.trauma - dt * 1.8);
  w.player.invuln = Math.max(0, w.player.invuln - dt);
  w.fireCd = Math.max(0, w.fireCd - dt);
  w.comboT = Math.max(0, w.comboT - dt);
  if (w.comboT <= 0) w.combo = 0;
  w.bombFlash = Math.max(0, w.bombFlash - dt * 2.4);

  if (w.demo && w.demoTimer) {
    w.demoLeft -= dt;
    if (!w.bossArmed && w.demoLeft <= 2.5) {
      w.bossArmed = true;
      spawnEnemy(w, true);
      toast(w, "BOSS", 2.4, "top");
      playSting("boss");
    }
    if (w.demoLeft <= 0) {
      chainDemo(w, { advanceStage: false });
      return;
    }
  }

  const horiz = w.classic.axis === "horizontal";
  const move = moveAxes();
  const spd = 11.5 * (1 + w.rank * 0.25);
  w.player.x += move.x * spd * dt;
  w.player.y += move.y * spd * dt;
  clampPlayer(w);
  w.player.z = 0;
  w.player.bank += ((-move.x * 0.4) - w.player.bank) * (1 - Math.exp(-14 * dt));

  if (w.lab ? usesTrail(w.labCfg) : w.mode === "powerline" || w.mode === "tilt" || w.classic.id === "gate-thunder" || w.classic.id === "thunder-rail" || w.classic.id === "pro-gear") {
    const last = w.trail[0];
    if (!last || Math.hypot(w.player.x - last.x, w.player.y - last.y) > 0.09) {
      w.trail.unshift({ x: w.player.x, y: w.player.y });
      if (w.trail.length > 140) w.trail.pop();
    }
    const n = optionCount(w);
    const gap = 10;
    w.options.forEach((o, i) => {
      if (i >= n) return;
      const node = w.trail[(i + 1) * gap] ?? w.trail[w.trail.length - 1] ?? w.player;
      o.x = node.x;
      o.y = node.y;
      o.z = 0;
    });
  } else if (w.lab ? usesSideGuns(w.labCfg) : w.mode === "megablast" || w.classic.id === "mega-blast") {
    const n = optionCount(w);
    const lat = horiz ? "y" : "x";
    w.options.forEach((o, i) => {
      if (i >= n) return;
      const side = i === 0 ? -1 : 1;
      if (lat === "y") {
        o.x = w.player.x;
        o.y = w.player.y + side * 0.62;
      } else {
        o.x = w.player.x + side * 0.62;
        o.y = w.player.y;
      }
      o.z = 0;
    });
  }

  const nBits = bitCount(w);
  if (nBits > 0) {
    const slots = flankSlots(nBits, w.player.x, w.player.y, horiz ? "y" : "x", -1, 1.05, 0.2);
    for (let i = 0; i < nBits; i++) {
      const b = w.bits[i];
      const slot = slots[i];
      if (!b || !slot) continue;
      b.x = slot.x;
      b.y = slot.y;
      b.z = 0;
    }
  }

  const nBlades = bladeCount(w);
  for (let i = 0; i < nBlades; i++) {
    const bl = w.blades[i];
    if (!bl) continue;
    const ang = w.time * 3.4 + (i / nBlades) * Math.PI * 2;
    const r = 1.55 + (w.maxLoadout ? 0.25 : 0);
    bl.x = w.player.x + Math.cos(ang) * r;
    bl.y = w.player.y + Math.sin(ang) * r;
    bl.z = 0;
    for (const e of w.enemies) {
      if (!e.alive) continue;
      if (dist2(bl.x, bl.y, e.x, e.y) < (e.boss ? 1.9 : 0.8)) {
        e.hp -= 7 * dt;
        if (e.hp <= 0) killEnemy(w, e);
      }
    }
  }

  if (w.mode === "forcecore" || (w.mode === "tilt" && w.maxLoadout) || (w.lab && usesForce(w.labCfg)) || hasForce(w)) {
    const dockX = w.player.x + (horiz ? 1.35 : 0);
    const dockY = w.player.y + (horiz ? 0 : 1.2);
    if (w.force.attached) {
      w.force.x = dockX;
      w.force.y = dockY;
      w.force.z = 0;
      w.force.recall = false;
    } else if (w.force.recall) {
      const dx = dockX - w.force.x;
      const dy = dockY - w.force.y;
      const len = Math.hypot(dx, dy) || 1;
      const spd = 22;
      w.force.x += (dx / len) * spd * dt;
      w.force.y += (dy / len) * spd * dt;
      w.force.z = 0;
      if (len < 0.45) {
        w.force.attached = true;
        w.force.recall = false;
      }
    } else {
      if (horiz) w.force.x += 14 * dt;
      else w.force.y += 14 * dt;
      w.force.z = 0;
      if (horiz) w.force.x = Math.min(w.force.x, w.play.maxX - 0.5);
      else w.force.y = Math.min(w.force.y, w.play.maxY - 0.5);
    }
    for (const e of w.enemies) {
      if (!e.alive) continue;
      if (dist2(w.force.x, w.force.y, e.x, e.y) < (e.boss ? 2.2 : 1.1)) {
        e.hp -= 10 * dt;
        if (e.hp <= 0) killEnemy(w, e);
      }
    }
    w.force.cd -= dt;
    if (w.force.cd <= 0) {
      w.force.cd = 0.13;
      fireForce(w);
    }
  }

  const firing = wantsFire();
  if (w.mode === "charge") {
    if (firing) {
      w.charge = Math.min(1, w.charge + dt * (w.maxLoadout ? 0.85 : 0.55));
      w.fireCd = Math.max(0, w.fireCd - dt);
      if (w.fireCd <= 0) {
        w.fireCd = 0.16;
        firePlayer(w);
        sfx.shoot();
      }
    } else if (w.fireHeld) {
      releaseCharge(w);
      sfx.bomb();
    }
  } else if (firing) {
    if (oneShotMode(w)) {
      const busy = w.pbullets.some((b) => b.alive && !b.grenade);
      if (!busy) {
        firePlayer(w);
        sfx.shoot();
      }
    } else if (w.fireCd <= 0) {
      const rate = w.mode === "laser" ? 0.05 : w.mode === "homing" ? 0.2 : 0.11;
      w.fireCd = Math.max(0.04, rate - w.rank * 0.03);
      firePlayer(w);
      sfx.shoot();
    }
  }
  w.fireHeld = firing;

  if (consumeSecondary()) {
    if (hasForce(w)) {
      if (w.force.attached) {
        w.force.attached = false;
        w.force.recall = false;
        sfx.bomb();
      } else {
        w.force.recall = true;
        sfx.shoot();
      }
    } else if (w.mode === "letters") {
      playRack(w);
    } else {
      fireSecondary(w);
      sfx.shoot();
    }
  }

  if (consumeWipe()) {
    if (w.bombs > 0) w.bombs -= 1;
    detonateBomb(w);
  }

  for (const b of w.pbullets) {
    if (!b.alive) continue;
    if (b.home) {
      if (b.lock > 0) b.lock -= dt;
      let best: Enemy | null = null;
      let bestD = 1e9;
      if (b.lock <= 0) {
        for (const e of w.enemies) {
          if (!e.alive) continue;
          const d = dist2(b.x, b.y, e.x, e.y);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
      }
      const spdNow = Math.hypot(b.vx, b.vy);
      const spd = Math.min(26, spdNow + 18 * dt);
      if (best) {
        const want = Math.atan2(best.y - b.y, best.x - b.x);
        const ang = Math.atan2(b.vy, b.vx);
        let d = want - ang;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const maxTurn = (b.missile ? 5.2 : 8) * dt;
        d = Math.max(-maxTurn, Math.min(maxTurn, d));
        const n = ang + d;
        b.vx = Math.cos(n) * spd;
        b.vy = Math.sin(n) * spd;
      } else {
        const ang = Math.atan2(b.vy, b.vx);
        b.vx = Math.cos(ang) * spd;
        b.vy = Math.sin(ang) * spd;
      }
    }
    if (b.grav) b.vy -= b.grav * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z = 0;
    if (b.grenade && b.y <= w.play.minY + 0.35) {
      boomGrenade(w, b.x, b.y);
      b.alive = false;
      continue;
    }
    if (b.bounce > 0) {
      if (b.x < w.play.minX || b.x > w.play.maxX) {
        b.vx *= -1;
        b.x = clamp(b.x, w.play.minX, w.play.maxX);
        b.bounce -= 1;
      }
      if (b.y < w.play.minY || b.y > w.play.maxY) {
        b.vy *= -1;
        b.y = clamp(b.y, w.play.minY, w.play.maxY);
        b.bounce -= 1;
      }
    }
    b.life -= dt;
    if (b.life <= 0 || out(w, b.x, b.y)) b.alive = false;
  }

  for (const b of w.ebullets) {
    if (!b.alive) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z = 0;
    b.life -= dt;
    if (b.life <= 0 || out(w, b.x, b.y)) b.alive = false;
    if (w.player.invuln > 0) continue;
    if (dist2(b.x, b.y, w.player.x, w.player.y) < (w.mode === "danmaku" ? 0.32 : 0.48) * (b.size / 0.2)) {
      b.alive = false;
      hitPlayer(w);
    }
  }

  for (let ei = 0; ei < w.enemies.length; ei++) {
    const e = w.enemies[ei]!;
    if (!e.alive) continue;
    e.timer += dt;
    e.z = 0;
    if (e.role === "ufo") {
      e.x += e.vx * dt;
    } else if (!w.formKind || !e.role) {
      advanceEnemy(w, e, dt);
    }

    const kind = w.classic.pattern;
    const interval = e.boss ? 0.95 - w.rank * 0.2 : e.elite ? 1.25 - w.rank * 0.5 : 1.65 - w.rank * 0.65;
    const formOk = !w.formKind || canFormationFire(w, e) || e.role === "ufo";
    const labMute = w.lab && w.labCfg.shot === "none";
    if (!labMute && formOk && e.timer > (w.formKind === "invaders" ? 0.85 + Math.random() * 0.9 : interval)) {
      e.timer = 0;
      e.phase = (e.phase + 1) % 5;
      if (w.lab && w.labCfg.shot !== "none" && w.labCfg.shot !== "down") {
        firePattern(w, w.labCfg.shot === "aimed" ? "aimed" : w.labCfg.shot, e, w.rank);
      } else if (e.boss) {
        const cycle = (["spiral", "fan", "circle", "aimed", "fan"] as const)[e.phase]!;
        firePattern(w, cycle, e, w.rank);
      } else if (w.formKind) {
        firePattern(w, "aimed", e, w.rank * 0.45);
      } else {
        firePattern(w, kind, e, w.rank);
      }
    }

    const hitR = e.boss ? 2.6 : e.elite ? 1.35 : 1.15;
    for (let bi = 0; bi < w.pbullets.length; bi++) {
      const b = w.pbullets[bi]!;
      if (!b.alive) continue;
      if (b.seen.has(ei)) continue;
      if (dist2(b.x, b.y, e.x, e.y) < hitR * (b.grenade ? 1.15 : 1)) {
        b.seen.add(ei);
        if (b.grenade) {
          boomGrenade(w, b.x, b.y);
          b.alive = false;
          break;
        }
        e.hp -= b.damage;
        w.trauma = Math.min(1, w.trauma + 0.08);
        sfx.hit();
        if (!b.pierce) b.alive = false;
        if (e.hp <= 0) {
          killEnemy(w, e);
          break;
        }
      }
    }

    if (e.role !== "ufo" && outFar(w, e.x, e.y) && (!w.formKind || e.formState !== 0)) e.alive = false;
    if (e.role === "ufo" && (e.x < w.play.minX - 2.4 || e.x > w.play.maxX + 2.4)) e.alive = false;
  }

  if (w.formKind) {
    stepFormation(w, dt);
    if (w.formKind === "invaders") {
      w.ufoCd -= dt;
      if (w.ufoCd <= 0) {
        w.ufoCd = 9 + Math.random() * 6;
        spawnUfo(w);
      }
    }
  }

  stepParticles(w, dt);

  const act = ACTS[w.diff];
  w.spawnT -= dt;
  const streamOn = !w.lab || w.labCfg.stream !== "none";
  if (w.spawnT <= 0 && streamOn && (!w.formKind || w.lab) && (!w.bossArmed || w.lab)) {
    const swarm = w.lab && w.labCfg.stream === "swarm";
    w.spawnT = swarm ? 0.2 : Math.max(0.22, (0.62 - w.rank * 0.28) * act.spawn);
    spawnEnemy(w, false);
  }
  if (!w.lab && !w.formKind && !w.bossArmed && w.kills >= w.quota) {
    w.bossArmed = true;
    spawnEnemy(w, true);
    toast(w, "BOSS", 2.4, "top");
    playSting("boss");
  }
}

function advanceEnemy(w: World, e: Enemy, dt: number) {
  if (isArena(w)) {
    const dx = w.player.x - e.x;
    const dy = w.player.y - e.y;
    const len = Math.hypot(dx, dy) || 1;
    const base = (e.boss ? 1.7 : e.elite ? 2.45 : 3.55) + w.rank * 1.35;
    const k = 1 - Math.exp(-(e.boss ? 1.6 : 3.2) * dt);
    e.vx += (dx / len * base - e.vx) * k;
    e.vy += (dy / len * base - e.vy) * k;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    return;
  }
  const axis = w.classic.axis;
  const spd = (e.boss ? 1.6 : e.elite ? 2.7 : 3.4) + w.rank * 1.6;
  if (axis === "horizontal") e.x -= spd * dt;
  else if (axis === "fixed") {
    e.x = e.formX + Math.sin(w.time * 0.8 + e.formY) * 0.6;
    e.y = e.formY + Math.sin(w.time * 1.4) * 0.15;
  } else e.y -= spd * dt;
}

function spawnEnemy(w: World, boss: boolean) {
  const e = w.enemies.find((item) => !item.alive);
  if (!e) return;
  const axis = w.classic.axis;
  const act = ACTS[w.diff];
  const elite = !boss && Math.random() < 0.22 + w.rank * 0.28 + (act.hp - 0.7) * 0.12;
  e.alive = true;
  e.boss = boss;
  e.elite = elite;
  e.hp = boss
    ? Math.max(1, Math.round((55 + Math.floor(w.rank * 40)) * act.hp))
    : elite
      ? 2
      : 1;
  e.maxHp = e.hp;
  e.timer = 0.2;
  e.phase = 0;
  e.letter = w.mode === "letters" ? randomLetter() : "";
  e.z = 0;
  e.vx = 0;
  e.vy = 0;
  e.hue = e.boss ? 0.07 : elite ? 0.88 + Math.random() * 0.08 : (0.985 + (Math.random() - 0.5) * 0.06 + Math.random() * 0.03) % 1;
  e.pods = e.boss ? 4 : elite ? (Math.random() < 0.45 ? 2 : 0) : Math.random() < 0.28 + w.rank * 0.22 ? (Math.random() < 0.35 ? 5 : 2) : 0;
  e.role = "";
  e.formState = 0;
  e.scale = 1;
  e.sx = 1;
  e.sy = 1;
  const { minX, maxX, minY, maxY } = w.play;
  const pad = 2.4;
  if (isArena(w)) {
    const edge = boss ? Math.floor(Math.random() * 4) : Math.floor(Math.random() * 4);
    if (edge === 0) {
      e.x = minX + Math.random() * Math.max(1, maxX - minX);
      e.y = maxY + pad;
    } else if (edge === 1) {
      e.x = maxX + pad;
      e.y = minY + Math.random() * Math.max(1, maxY - minY);
    } else if (edge === 2) {
      e.x = minX + Math.random() * Math.max(1, maxX - minX);
      e.y = minY - pad;
    } else {
      e.x = minX - pad;
      e.y = minY + Math.random() * Math.max(1, maxY - minY);
    }
    const dx = w.player.x - e.x;
    const dy = w.player.y - e.y;
    const len = Math.hypot(dx, dy) || 1;
    const spd = (boss ? 1.7 : elite ? 2.45 : 3.55) + w.rank * 1.35;
    e.vx = (dx / len) * spd;
    e.vy = (dy / len) * spd;
    return;
  }
  if (axis === "horizontal") {
    e.x = maxX + pad;
    e.y = minY + 1.4 + Math.random() * Math.max(1, maxY - minY - 2.8);
  } else if (axis === "fixed") {
    const col = Math.floor(Math.random() * 7);
    const row = Math.floor(Math.random() * 4);
    const spanX = Math.max(6, maxX - minX);
    const spanY = Math.max(5, maxY - minY);
    e.formX = minX + spanX * 0.14 + (col / 6) * spanX * 0.72;
    e.formY = minY + spanY * 0.52 + (row / 3) * spanY * 0.34;
    e.x = e.formX;
    e.y = e.formY;
  } else {
    e.x = minX + 1.4 + Math.random() * Math.max(1, maxX - minX - 2.8);
    e.y = maxY + pad;
  }
}

function boomGrenade(w: World, x: number, y: number) {
  spawnExplosion(w, x, y, { count: 18, power: 1.25 });
  w.trauma = Math.min(1, w.trauma + 0.28);
  sfx.boom();
  for (const e of w.enemies) {
    if (!e.alive) continue;
    if (dist2(x, y, e.x, e.y) < (e.boss ? 3.2 : 2.1)) {
      e.hp -= 4;
      if (e.hp <= 0) killEnemy(w, e);
    }
  }
}

function killEnemy(w: World, e: Enemy) {
  const wasBoss = e.boss;
  const wasElite = e.elite;
  e.alive = false;
  w.combo += 1;
  w.comboT = 2.2;
  const act = ACTS[w.diff];
  const mul = comboMul(w.combo);
  const base = wasBoss ? 2400 : wasElite ? 320 : 160;
  w.score += Math.round(base * act.score * mul);
  w.rank = Math.min(1, w.rank + (wasBoss ? 0.06 : wasElite ? 0.018 : 0.01));
  w.kills += 1;
  w.hitstop = wasBoss ? 0.08 : 0.03;
  w.trauma = Math.min(1, w.trauma + (wasBoss ? 0.55 : wasElite ? 0.26 : 0.18));
  spawnExplosion(w, e.x, e.y, { boss: wasBoss, scale: wasBoss ? 2.4 : wasElite ? 1.32 : 1 });
  if (w.mode === "letters" && e.letter) {
    if (w.rack.length >= 7) w.rack.shift();
    w.rack.push(e.letter);
  }
  if (w.score > w.high) {
    w.high = w.score;
    writeHigh(w.high);
  }
  sfx.boom();
  if (w.formKind) {
    if (formationAlive(w) === 0) clearStage(w);
  } else if (wasBoss && w.bossArmed) clearStage(w);
}

function clearStage(w: World) {
  if (w.cleared || w.over) return;
  const act = ACTS[w.diff];
  const stage = findStage(w.diff, w.stageN);
  const bonus = Math.round(800 * act.score * (1 + w.combo * 0.05) * Math.max(1, w.lives));
  w.score += bonus;
  w.campaignScore = w.score;
  unlockStage(w.diff, Math.min(10, stage.n + 1));
  if (w.score > w.high) {
    w.high = w.score;
    writeHigh(w.high);
  }
  if (w.demo) {
    chainDemo(w, { advanceStage: true });
    return;
  }
  w.cleared = true;
  w.running = false;
  toast(w, stage.n === 10 ? `${act.label.toUpperCase()} CROWN` : "STAGE CLEAR", 2.4);
  playSting("clear");
}

function chainDemo(w: World, opts: { advanceStage: boolean }) {
  if (opts.advanceStage) {
    if (w.stageN < 10) w.stageN += 1;
    else {
      const di = DIFFS.indexOf(w.diff);
      w.diff = DIFFS[(di + 1) % DIFFS.length]!;
      w.stageN = 1;
    }
  }
  const next = nextDemoPick(w.pickKey);
  const loadout = w.maxLoadout;
  const score = w.score;
  const cam = w.camDist;
  const play = copyPlay(w.play);
  const demoTimer = w.demoTimer;
  const demoSecs = w.demoSecs;
  resetRun(w, next.mode, next.classic, true);
  w.demo = true;
  w.demoTimer = demoTimer;
  w.demoSecs = demoSecs;
  w.demoLeft = demoSecs;
  w.maxLoadout = loadout;
  w.score = score;
  w.campaignScore = score;
  w.camDist = cam;
  w.play = play;
  placePlayer(w);
  const label = next.classic ? next.classic.name : modeTitle(next.mode);
  toast(w, `${label.toUpperCase()}  ·  ${ACTS[w.diff].label.toUpperCase()} ${w.stageN}`, 2.2, "top");
  playSting("clear");
}

function playRack(w: World) {
  const found = bestWord(w.rack);
  if (!found) {
    toast(w, "NO WORD");
    w.rack = [];
    return;
  }
  w.score += found.score;
  w.lastWord = found.word;
  w.lastWordScore = found.score;
  w.rack = [];
  toast(w, `${found.word}  +${found.score}`);
  sfx.word();
  if (w.score > w.high) {
    w.high = w.score;
    writeHigh(w.high);
  }
}

function hitPlayer(w: World) {
  spawnExplosion(w, w.player.x, w.player.y, { count: 18, power: 1.1, scale: 1.15 });
  w.lives -= 1;
  w.player.invuln = 1.6;
  w.trauma = 0.85;
  w.hitstop = 0.1;
  w.combo = 0;
  w.comboT = 0;
  sfx.hurt();
  if (w.lives <= 0) {
    w.over = true;
    w.running = false;
    toast(w, "HULL BREACH", 3);
    playSting("over");
    if (w.score > w.high) {
      w.high = w.score;
      writeHigh(w.high);
    }
  }
}

function stepParticles(w: World, dt: number) {
  const floor = w.play.minY + 0.1;
  const minX = w.play.minX + 0.2;
  const maxX = w.play.maxX - 0.2;
  for (const p of w.particles) {
    if (!p.alive) continue;
    if (p.settled) {
      p.x = Math.max(minX, Math.min(maxX, p.x));
      if (p.y < floor) p.y = floor;
      continue;
    }
    p.vy -= p.grav * dt * (p.debris ? 2.4 : 1);
    p.vz -= 10 * dt;
    p.vx *= p.debris ? 0.92 : 0.985;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.rz += dt * (p.debris ? 5 : 10);
    if (p.z < 0) {
      p.z = 0;
      p.vz *= -0.28;
      p.vx *= 0.72;
      p.vy *= 0.72;
    }
    if (w.debrisPile && p.debris) {
      p.x = Math.max(minX, Math.min(maxX, p.x));
      const i = pileIndex(w, p.x);
      const rest = floor + w.pile[i]!;
      if (p.y <= rest) {
        p.y = rest + p.size * 0.15;
        w.pile[i] = Math.min(5.4, w.pile[i]! + Math.min(0.5, p.size * 0.7));
        p.settled = true;
        p.vx = (Math.random() - 0.5) * 0.2;
        p.vy = 0;
        p.vz = 0;
        p.z = Math.min(0.42, Math.max(0, p.z));
        continue;
      }
    } else {
      p.life -= dt;
      if (p.life <= 0) p.alive = false;
    }
  }
}

function detonateBomb(w: World) {
  for (const b of w.ebullets) b.alive = false;
  w.trauma = 1;
  w.bombFlash = 1;
  w.hitstop = 0.16;
  toast(w, "PURGE");
  sfx.bomb();
  const cx = (w.play.minX + w.play.maxX) * 0.5;
  const cy = (w.play.minY + w.play.maxY) * 0.5;
  spawnExplosion(w, cx, cy, { count: 36, power: 1.6, boss: true });
  const victims = w.enemies.filter((e) => e.alive);
  for (const e of victims) {
    spawnExplosion(w, e.x, e.y, { boss: e.boss, power: 1.2 });
    killEnemy(w, e);
  }
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}
function dist2(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(ax - bx, ay - by);
}
function out(w: World, x: number, y: number) {
  const m = 4;
  return x < w.play.minX - m || x > w.play.maxX + m || y < w.play.minY - m || y > w.play.maxY + m;
}
function outFar(w: World, x: number, y: number) {
  const m = 10;
  return x < w.play.minX - m || x > w.play.maxX + m || y < w.play.minY - m || y > w.play.maxY + m;
}
