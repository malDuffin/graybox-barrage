import type { Box3DModule, b3BodyId, b3Quat, b3Vec3 } from "box3d.js";
import type { PlayBounds } from "./world";

export const MAX_WRECKS = 220;

export type Wreck = {
  alive: boolean;
  body: b3BodyId | null;
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  hx: number;
  hy: number;
  hz: number;
  r: number;
  g: number;
  b: number;
};

const IDENT: b3Quat = [0, 0, 0, 1];
const posScratch: b3Vec3 = [0, 0, 0];
const rotScratch: b3Quat = [0, 0, 0, 1];
const velScratch: b3Vec3 = [0, 0, 0];

let b3: Box3DModule | null = null;
let worldId: { index1: number; generation: number } | null = null;
let playerBody: b3BodyId | null = null;
const walls: b3BodyId[] = [];
let ready = false;
let lastPx = 0;
let lastPy = 0;
let boundKey = "";

export const wrecks: Wreck[] = Array.from({ length: MAX_WRECKS }, emptyWreck);

function emptyWreck(): Wreck {
  return {
    alive: false,
    body: null,
    x: 0,
    y: 0,
    z: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    hx: 0.12,
    hy: 0.1,
    hz: 0.1,
    r: 0.7,
    g: 0.72,
    b: 0.78,
  };
}

export function isPhysicsReady() {
  return ready;
}

export async function initPhysics() {
  if (ready) return;
  const { default: Box3D } = await import("box3d.js/inline");
  b3 = await Box3D();
  const def = b3.b3DefaultWorldDef();
  def.enableSleep = true;
  def.enableContinuous = true;
  worldId = b3.b3CreateWorld(def);
  makePlayer();
  ready = true;
}

function makePlayer() {
  if (!b3 || !worldId) return;
  const bd = b3.b3DefaultBodyDef();
  bd.type = b3.b3BodyType.b3_kinematicBody;
  bd.position = [0, 0, 0];
  playerBody = b3.b3CreateBody(worldId, bd);
  const sd = b3.b3DefaultShapeDef();
  sd.density = 0;
  sd.baseMaterial.friction = 0.4;
  sd.baseMaterial.restitution = 0.08;
  b3.b3CreateBoxShape(playerBody, sd, 0.78, 0.36, 0.2);
}

function addStatic(x: number, y: number, z: number, hx: number, hy: number, hz: number) {
  if (!b3 || !worldId) return;
  const bd = b3.b3DefaultBodyDef();
  bd.type = b3.b3BodyType.b3_staticBody;
  bd.position = [x, y, z];
  const body = b3.b3CreateBody(worldId, bd);
  const sd = b3.b3DefaultShapeDef();
  sd.density = 0;
  sd.baseMaterial.friction = 0.85;
  sd.baseMaterial.restitution = 0.08;
  b3.b3CreateBoxShape(body, sd, hx, hy, hz);
  walls.push(body);
}

export function syncPlayBounds(play: PlayBounds) {
  if (!b3 || !worldId) return;
  const key = `${play.minX.toFixed(2)}:${play.maxX.toFixed(2)}:${play.minY.toFixed(2)}:${play.maxY.toFixed(2)}`;
  if (key === boundKey) return;
  boundKey = key;
  for (const w of walls) {
    if (b3.b3Body_IsValid(w)) b3.b3DestroyBody(w);
  }
  walls.length = 0;
  const { minX, maxX, minY, maxY } = play;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const hx = (maxX - minX) * 0.5 + 1.4;
  const hy = (maxY - minY) * 0.5 + 1.4;
  const thick = 0.7;
  const zHalf = 3.2;
  addStatic(cx, minY - thick, 0, hx, thick, zHalf + 1.8);
  addStatic(cx, maxY + 12, 0, hx, thick, zHalf + 1.8);
  addStatic(minX - thick, cy, 0, thick, hy + 8, zHalf + 1.8);
  addStatic(maxX + thick, cy, 0, thick, hy + 8, zHalf + 1.8);
  addStatic(cx, cy, 4.2, hx + 2, hy + 8, 0.6);
  addStatic(cx, cy, -4.2, hx + 2, hy + 8, 0.6);
}

export function spawnWreck(
  x: number,
  y: number,
  opts: { scale: number; power?: number; r?: number; g?: number; b?: number },
) {
  if (!ready || !b3 || !worldId) return;
  let slot = wrecks.find((w) => !w.alive);
  if (!slot) {
    slot = wrecks[Math.floor(Math.random() * wrecks.length)]!;
    if (slot.body && b3.b3Body_IsValid(slot.body)) b3.b3DestroyBody(slot.body);
    slot.body = null;
  }
  const s = Math.max(0.45, opts.scale);
  const hx = (0.09 + Math.random() * 0.14) * s;
  const hy = (0.07 + Math.random() * 0.12) * s;
  const hz = (0.06 + Math.random() * 0.11) * s;
  const power = opts.power ?? 1;
  const bd = b3.b3DefaultBodyDef();
  bd.type = b3.b3BodyType.b3_dynamicBody;
  bd.position = [x + (Math.random() - 0.5) * 0.4 * s, y + (Math.random() - 0.5) * 0.3 * s, (Math.random() - 0.5) * 0.18];
  const kick = 2.8 * power;
  const ang = Math.random() * Math.PI * 2;
  bd.linearVelocity = [Math.cos(ang) * kick, Math.sin(ang) * kick, (Math.random() - 0.5) * 1.6];
  bd.angularVelocity = [(Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9];
  bd.isAwake = true;
  bd.enableSleep = false;
  const body = b3.b3CreateBody(worldId, bd);
  b3.b3Body_EnableSleep(body, false);
  b3.b3Body_SetAwake(body, true);
  const sd = b3.b3DefaultShapeDef();
  sd.density = 55;
  sd.baseMaterial.friction = 0.74;
  sd.baseMaterial.restitution = 0.14;
  b3.b3CreateBoxShape(body, sd, hx, hy, hz);
  slot.alive = true;
  slot.body = body;
  slot.hx = hx;
  slot.hy = hy;
  slot.hz = hz;
  slot.x = x;
  slot.y = y;
  slot.z = 0;
  slot.qx = 0;
  slot.qy = 0;
  slot.qz = 0;
  slot.qw = 1;
  slot.r = opts.r ?? 0.72;
  slot.g = opts.g ?? 0.76;
  slot.b = opts.b ?? 0.82;
}

export function clearWrecks() {
  if (!b3) {
    for (const w of wrecks) w.alive = false;
    return;
  }
  for (const w of wrecks) {
    if (w.body && b3.b3Body_IsValid(w.body)) b3.b3DestroyBody(w.body);
    w.body = null;
    w.alive = false;
  }
}

export function stepPhysics(
  play: PlayBounds,
  player: { x: number; y: number },
  bullets: { alive: boolean; x: number; y: number; vx: number; vy: number; size: number; damage: number }[],
  dt: number,
) {
  if (!ready || !b3 || !worldId) return;
  syncPlayBounds(play);
  const inv = 1 / Math.max(dt, 1 / 120);
  const pvx = (player.x - lastPx) * inv;
  const pvy = (player.y - lastPy) * inv;
  lastPx = player.x;
  lastPy = player.y;
  if (playerBody && b3.b3Body_IsValid(playerBody)) {
    b3.b3Body_SetTransform(playerBody, [player.x, player.y, 0], IDENT);
    b3.b3Body_SetLinearVelocity(playerBody, [pvx, pvy, 0]);
  }
  for (const b of bullets) {
    if (!b.alive) continue;
    const br = b.size * 0.9 + 0.12;
    for (const w of wrecks) {
      if (!w.alive || !w.body || !b3.b3Body_IsValid(w.body)) continue;
      const dx = b.x - w.x;
      const dy = b.y - w.y;
      const hit = Math.max(w.hx, w.hy) + br;
      if (dx * dx + dy * dy > hit * hit) continue;
      const spd = Math.hypot(b.vx, b.vy) || 1;
      const kick = (4.5 + b.damage * 3.2) * Math.max(0.4, w.hx + w.hy);
      b3.b3Body_ApplyLinearImpulseToCenter(w.body, [(b.vx / spd) * kick, (b.vy / spd) * kick, (Math.random() - 0.5) * kick * 0.2], true);
    }
  }
  b3.b3World_Step(worldId, Math.min(dt, 1 / 30), 4);
  for (const w of wrecks) {
    if (!w.alive || !w.body || !b3.b3Body_IsValid(w.body)) {
      if (w.alive && w.body && !b3.b3Body_IsValid(w.body)) {
        w.alive = false;
        w.body = null;
      }
      continue;
    }
    b3.b3Body_GetPosition(posScratch, w.body);
    b3.b3Body_GetRotation(rotScratch, w.body);
    w.x = posScratch[0];
    w.y = posScratch[1];
    w.z = posScratch[2];
    w.qx = rotScratch[0];
    w.qy = rotScratch[1];
    w.qz = rotScratch[2];
    w.qw = rotScratch[3];
    b3.b3Body_GetLinearVelocity(velScratch, w.body);
    if (w.y > play.minY + 0.8 && Math.abs(velScratch[1]) < 0.12) {
      b3.b3Body_SetAwake(w.body, true);
    }
    if (Math.abs(w.x) > 80 || w.y < play.minY - 8 || w.y > play.maxY + 20) {
      b3.b3DestroyBody(w.body);
      w.body = null;
      w.alive = false;
    }
  }
}
