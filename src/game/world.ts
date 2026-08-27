import { CLASSICS, pickKeyFor, type BulletForm, type Classic, type ModeId } from "./catalog";
import { ACTS, findStage, type DiffId } from "./campaign";
import { clearWrecks, spawnWreck } from "./physics";
import { formationKind, spawnCluster, spawnFormation } from "./formation";
import { defaultLab, usesForce, usesSideGuns, usesTrail, type ExperimentCfg } from "./experiment";

export const MAX_EBULLETS = 420;
export const MAX_PBULLETS = 160;
export const MAX_ENEMIES = 56;
export const MAX_PARTICLES = 720;
export const PILE_BINS = 56;

export const CAM_MIN = 18;
export const CAM_MAX = 78;
export const CAM_DEFAULT = 52;

export type PlayBounds = { minX: number; maxX: number; minY: number; maxY: number };
export type PlayEdge = "minX" | "maxX" | "minY" | "maxY";

export function clampCam(d: number) {
  return Math.max(CAM_MIN, Math.min(CAM_MAX, d));
}

export function isHorizontal(w: { classic: Classic }) {
  return w.classic.axis === "horizontal";
}

export function isArena(w: { mode: ModeId; lab?: boolean; labCfg?: ExperimentCfg }) {
  return w.mode === "twin" || (!!w.lab && (w.labCfg?.axis === "arena" || w.labCfg?.stream === "flank"));
}

export function frameCamera(w: World) {
  if (w.mode === "tilt") {
    w.rotX = 0.21;
    w.rotY = -0.24;
    return;
  }
  if (isArena(w)) {
    w.rotX = 0.1;
    w.rotY = -0.07;
    return;
  }
  if (isHorizontal(w)) {
    w.rotX = 0.04;
    w.rotY = 0.22;
    return;
  }
  w.rotX = -0.22;
  w.rotY = 0.03;
}

export function defaultPlay(axis: Classic["axis"], camDist = CAM_DEFAULT, mode?: ModeId): PlayBounds {
  const aspect = typeof window !== "undefined" ? window.innerWidth / Math.max(1, window.innerHeight) : 1.35;
  const halfH = Math.tan((48 * Math.PI) / 360) * camDist * 0.92;
  const halfW = halfH * aspect * 0.96;
  const hx = Math.max(7.5, Math.min(38, halfW));
  const hy = Math.max(6.5, Math.min(24, halfH));
  if (mode === "twin") {
    const h = Math.max(hx, hy);
    return { minX: -h * 1.08, maxX: h * 1.08, minY: -h * 0.9, maxY: h * 0.9 };
  }
  if (axis === "horizontal") {
    return { minX: -hx, maxX: hx * 0.94, minY: -hy * 0.86, maxY: hy * 0.86 };
  }
  return { minX: -hx * 0.97, maxX: hx * 0.97, minY: -hy * 1.02, maxY: hy * 0.92 };
}

export function copyPlay(p: PlayBounds): PlayBounds {
  return { minX: p.minX, maxX: p.maxX, minY: p.minY, maxY: p.maxY };
}

export function placePlayer(w: World) {
  const pad = 1.55;
  if (isArena(w)) {
    w.player.x = (w.play.minX + w.play.maxX) * 0.5;
    w.player.y = (w.play.minY + w.play.maxY) * 0.5;
  } else if (isHorizontal(w)) {
    w.player.x = w.play.minX + (w.play.maxX - w.play.minX) * 0.15;
    w.player.y = (w.play.minY + w.play.maxY) * 0.5;
  } else {
    w.player.x = (w.play.minX + w.play.maxX) * 0.5;
    w.player.y = w.play.minY + pad;
  }
  w.player.z = 0;
}

export function clampPlayer(w: World) {
  const px = 0.9;
  const py = 0.7;
  w.player.x = Math.max(w.play.minX + px, Math.min(w.play.maxX - px, w.player.x));
  w.player.y = Math.max(w.play.minY + py, Math.min(w.play.maxY - py, w.player.y));
}

export function applyPlayEdge(w: World, edge: PlayEdge, value: number) {
  const MIN = 7;
  const LIM = 46;
  if (edge === "minX") w.play.minX = Math.max(-LIM, Math.min(value, w.play.maxX - MIN));
  if (edge === "maxX") w.play.maxX = Math.min(LIM, Math.max(value, w.play.minX + MIN));
  if (edge === "minY") w.play.minY = Math.max(-LIM, Math.min(value, w.play.maxY - MIN));
  if (edge === "maxY") w.play.maxY = Math.min(LIM, Math.max(value, w.play.minY + MIN));
  clampPlayer(w);
}

export function resetPlayBounds(w: World) {
  w.play = defaultPlay(w.classic.axis, w.camDist, w.mode);
  clampPlayer(w);
}

/** Split n items across both flanks: 4 → 2/2, 5 → 2/3. */
export function flankOffsets(n: number, spacing = 1.12): number[] {
  const left = Math.floor(n / 2);
  const right = n - left;
  const out: number[] = [];
  for (let i = 1; i <= left; i++) out.push(-i * spacing);
  for (let j = 1; j <= right; j++) out.push(j * spacing);
  return out;
}

export function flankSlots(
  n: number,
  ox: number,
  oy: number,
  lateral: "x" | "y",
  behindSign: number,
  spacing = 1.12,
  behind = 0.32,
): { x: number; y: number }[] {
  return flankOffsets(n, spacing).map((lat) =>
    lateral === "x"
      ? { x: ox + lat, y: oy + behindSign * behind }
      : { x: ox + behindSign * behind, y: oy + lat },
  );
}

export const GUN_TINT = {
  main: [0.28, 1, 0.42] as const,
  option: [0.55, 1, 0.58] as const,
  bit: [0.18, 0.95, 0.72] as const,
  blade: [0.78, 1, 0.3] as const,
  home: [0.82, 1, 0.32] as const,
  missile: [0.95, 0.88, 0.22] as const,
  laser: [0.35, 1, 0.82] as const,
  grenade: [0.95, 0.72, 0.18] as const,
  charge: [0.08, 0.82, 0.34] as const,
  force: [0.42, 1, 0.78] as const,
  side: [0.62, 1, 0.5] as const,
};

export const BOSS_TINT = { r: 1, g: 0.48, b: 0.07 };
export const ELITE_TINT = { r: 0.92, g: 0.18, b: 0.72 };

export function enemyHullTint(hue: number) {
  const h = ((hue % 1) + 1) % 1;
  const s = 0.55;
  const l = 0.55;
  return hslRgb(h, s, l);
}

export function enemyShotTint(hue: number, boss: boolean, elite = false) {
  if (boss) return { ...BOSS_TINT };
  if (elite) return { ...ELITE_TINT };
  return hslRgb(((hue % 1) + 1) % 1, 0.88, 0.52);
}

function hslRgb(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h * 6;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) {
    r = c;
    g = x;
  } else if (hp < 2) {
    r = x;
    g = c;
  } else if (hp < 3) {
    g = c;
    b = x;
  } else if (hp < 4) {
    g = x;
    b = c;
  } else if (hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return { r: r + m, g: g + m, b: b + m };
}

export type Bullet = {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  letter: string;
  home: boolean;
  bounce: number;
  damage: number;
  pierce: boolean;
  beam: number;
  lock: number;
  missile: boolean;
  grenade: boolean;
  grav: number;
  seen: Set<number>;
  r: number;
  g: number;
  b: number;
};

export type Enemy = {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  maxHp: number;
  timer: number;
  phase: number;
  boss: boolean;
  elite: boolean;
  letter: string;
  formX: number;
  formY: number;
  hue: number;
  pods: number;
  scale: number;
  sx: number;
  sy: number;
  col: number;
  row: number;
  formState: number;
  role: string;
};

export type Particle = {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  grav: number;
  r: number;
  g: number;
  b: number;
  debris: boolean;
  settled: boolean;
  rz: number;
};

export type World = {
  running: boolean;
  paused: boolean;
  over: boolean;
  cleared: boolean;
  mode: ModeId;
  classic: Classic;
  score: number;
  campaignScore: number;
  high: number;
  lives: number;
  rank: number;
  bombs: number;
  time: number;
  fireCd: number;
  spawnT: number;
  diff: DiffId;
  stageN: number;
  kills: number;
  quota: number;
  bossArmed: boolean;
  combo: number;
  comboT: number;
  rotX: number;
  rotY: number;
  camDist: number;
  trauma: number;
  hitstop: number;
  player: { x: number; y: number; z: number; bank: number; invuln: number };
  options: { x: number; y: number; z: number }[];
  bits: { x: number; y: number; z: number }[];
  blades: { x: number; y: number; z: number }[];
  force: { x: number; y: number; z: number; attached: boolean; recall: boolean; cd: number };
  maxLoadout: boolean;
  demo: boolean;
  demoTimer: boolean;
  demoSecs: number;
  demoLeft: number;
  pickKey: string;
  bulletForm: BulletForm;
  debrisPile: boolean;
  pile: number[];
  formKind: "invaders" | "galaxian" | null;
  formDir: number;
  formOx: number;
  formOy: number;
  formStep: number;
  diveCd: number;
  ufoCd: number;
  trail: { x: number; y: number }[];
  lab: boolean;
  labCfg: ExperimentCfg;
  charge: number;
  fireHeld: boolean;
  aimX: number;
  aimY: number;
  pbullets: Bullet[];
  ebullets: Bullet[];
  enemies: Enemy[];
  particles: Particle[];
  rack: string[];
  lastWord: string;
  lastWordScore: number;
  toast: string;
  toastT: number;
  toastAt: "center" | "top" | "bottom";
  keys: Set<string>;
  touchMx: number;
  touchMy: number;
  touchFire: boolean;
  touchBomb: boolean;
  touchSecondary: boolean;
  mouseDrag: boolean;
  lastMx: number;
  lastMy: number;
  play: PlayBounds;
  limitDrag: boolean;
  bombFlash: number;
};

function pool<T>(n: number, make: () => T): T[] {
  return Array.from({ length: n }, make);
}

function emptyBullet(): Bullet {
  return {
    alive: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    size: 0.2,
    letter: "",
    home: false,
    bounce: 0,
    damage: 1,
    pierce: false,
    beam: 0,
    lock: 0,
    missile: false,
    grenade: false,
    grav: 0,
    seen: new Set(),
    r: 0.28,
    g: 1,
    b: 0.42,
  };
}
function emptyEnemy(): Enemy {
  return {
    alive: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    hp: 1,
    maxHp: 1,
    timer: 0,
    phase: 0,
    boss: false,
    elite: false,
    letter: "",
    formX: 0,
    formY: 0,
    hue: 0,
    pods: 0,
    scale: 1,
    sx: 1,
    sy: 1,
    col: 0,
    row: 0,
    formState: 0,
    role: "",
  };
}
function emptyParticle(): Particle {
  return {
    alive: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    size: 0.22,
    grav: 22,
    r: 1,
    g: 0.7,
    b: 0.2,
    debris: false,
    settled: false,
    rz: 0,
  };
}

const HIGH_KEY = "barrage-high";

export function readHigh(): number {
  try {
    return Number(localStorage.getItem(HIGH_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

export function writeHigh(n: number) {
  try {
    localStorage.setItem(HIGH_KEY, String(n));
  } catch {
    /* ignore */
  }
}

export function createWorld(): World {
  return {
    running: false,
    paused: false,
    over: false,
    cleared: false,
    mode: "powerline",
    classic: CLASSICS[4]!,
    score: 0,
    campaignScore: 0,
    high: 0,
    lives: 5,
    rank: 0.16,
    bombs: 4,
    time: 0,
    fireCd: 0,
    spawnT: 0,
    diff: "easy",
    stageN: 1,
    kills: 0,
    quota: 12,
    bossArmed: false,
    combo: 0,
    comboT: 0,
    rotX: 0.18,
    rotY: -0.22,
    camDist: CAM_DEFAULT,
    trauma: 0,
    hitstop: 0,
    player: { x: 0, y: -5.2, z: 0, bank: 0, invuln: 0 },
    options: [
      { x: -1.4, y: -5.2, z: 0 },
      { x: -2.4, y: -5.2, z: 0 },
      { x: -3.4, y: -5.2, z: 0 },
      { x: -4.4, y: -5.2, z: 0 },
    ],
    bits: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ],
    blades: Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0 })),
    force: { x: 1.3, y: -5.2, z: 0, attached: true, recall: false, cd: 0 },
    maxLoadout: false,
    demo: false,
    demoTimer: true,
    demoSecs: 5,
    demoLeft: 5,
    pickKey: "c:power-line",
    bulletForm: "pellet",
    debrisPile: true,
    pile: Array(PILE_BINS).fill(0),
    formKind: null,
    formDir: 1,
    formOx: 0,
    formOy: 0,
    formStep: 0,
    diveCd: 1.6,
    ufoCd: 9,
    trail: [],
    lab: false,
    labCfg: defaultLab(),
    charge: 0,
    fireHeld: false,
    aimX: 0,
    aimY: 1,
    pbullets: pool(MAX_PBULLETS, emptyBullet),
    ebullets: pool(MAX_EBULLETS, emptyBullet),
    enemies: pool(MAX_ENEMIES, emptyEnemy),
    particles: pool(MAX_PARTICLES, emptyParticle),
    rack: [],
    lastWord: "",
    lastWordScore: 0,
    toast: "",
    toastT: 0,
    toastAt: "center",
    keys: new Set(),
    touchMx: 0,
    touchMy: 0,
    touchFire: false,
    touchBomb: false,
    touchSecondary: false,
    mouseDrag: false,
    lastMx: 0,
    lastMy: 0,
    play: defaultPlay("horizontal"),
    limitDrag: false,
    bombFlash: 0,
  };
}

export const world = createWorld();

export function resetRun(w: World, mode: ModeId, classic?: Classic, keepScore = false) {
  const act = ACTS[w.diff];
  const stage = findStage(w.diff, w.stageN);
  w.running = true;
  w.paused = false;
  w.over = false;
  w.cleared = false;
  w.mode = mode;
  w.classic = classic ?? CLASSICS.find((c) => c.mode === mode) ?? CLASSICS[0]!;
  w.lab = w.classic.id === "experiment";
  w.pickKey = w.lab ? "c:experiment" : pickKeyFor(mode, classic);
  if (!keepScore) {
    w.score = 0;
    w.campaignScore = 0;
  } else {
    w.score = w.campaignScore;
  }
  w.lives = act.lives;
  w.rank = Math.min(0.95, act.rank + (stage.n - 1) * 0.035);
  w.bombs = act.bombs;
  w.time = 0;
  w.fireCd = 0;
  w.spawnT = 0.4;
  w.kills = 0;
  w.quota = stage.quota;
  w.bossArmed = false;
  w.formKind = formationKind(w);
  if (w.lab) {
    if (w.labCfg.placed === "invaders") w.formKind = "invaders";
    else if (w.labCfg.placed === "galaxian") w.formKind = "galaxian";
    else w.formKind = null;
    w.quota = 9999;
    w.bossArmed = true;
  }
  w.formDir = 1;
  w.formOx = 0;
  w.formOy = 0;
  w.formStep = 0;
  w.diveCd = 1.6;
  w.ufoCd = 8;
  w.trail = [{ x: 0, y: 0 }];
  w.combo = 0;
  w.comboT = 0;
  frameCamera(w);
  w.camDist = CAM_DEFAULT;
  w.trauma = 0;
  w.hitstop = 0;
  w.bombFlash = 0;
  if (!keepScore) w.play = defaultPlay(w.classic.axis, CAM_DEFAULT, mode);
  placePlayer(w);
  w.player.bank = 0;
  w.player.invuln = 0.7;
  w.force.attached = true;
  w.force.recall = false;
  w.force.cd = 0;
  w.force.x = w.player.x + 1.35;
  w.force.y = w.player.y;
  w.force.z = 0;
  w.trail = [{ x: w.player.x, y: w.player.y }];
  w.charge = 0;
  w.fireHeld = false;
  w.aimX = 0;
  w.aimY = 1;
  for (const o of w.options) {
    o.z = 0;
    o.x = w.player.x;
    o.y = w.player.y;
  }
  for (const b of w.bits) {
    b.x = w.player.x;
    b.y = w.player.y;
    b.z = 0;
  }
  for (const b of w.blades) {
    b.x = w.player.x;
    b.y = w.player.y;
    b.z = 0;
  }
  w.rack = [];
  w.lastWord = "";
  w.lastWordScore = 0;
  w.toast = `${act.label.toUpperCase()} ${stage.n} · ${w.classic.name.toUpperCase()}${w.maxLoadout ? " · MAX" : ""}${w.demo ? " · DEMO" : ""}`;
  w.toastT = 1.6;
  w.toastAt = w.demo ? "top" : "center";
  if (w.demo && w.demoTimer) w.demoLeft = w.demoSecs;
  for (const b of w.pbullets) b.alive = false;
  for (const b of w.ebullets) b.alive = false;
  for (const e of w.enemies) e.alive = false;
  if (w.formKind) spawnFormation(w);
  if (w.lab && w.labCfg.placed === "cluster") spawnCluster(w, 14);
  if (!keepScore || !w.debrisPile) {
    for (const p of w.particles) p.alive = false;
    w.pile.fill(0);
    clearWrecks();
  } else {
    for (const p of w.particles) {
      if (!p.debris) p.alive = false;
    }
  }
}

export function backToHangar(w: World) {
  w.running = false;
  w.paused = false;
  w.over = false;
  w.cleared = false;
  w.touchFire = false;
  w.touchBomb = false;
  w.keys.clear();
}

export function switchGun(w: World, mode: ModeId, classic?: Classic) {
  const lives = w.lives;
  const bombs = w.bombs;
  const score = w.score;
  const loadout = w.maxLoadout;
  const cam = w.camDist;
  const prevAxis = w.classic.axis;
  const play = copyPlay(w.play);
  resetRun(w, mode, classic, true);
  w.lives = lives;
  w.bombs = bombs;
  w.score = score;
  w.maxLoadout = loadout;
  w.camDist = cam;
  frameCamera(w);
  if (mode === "twin") w.play = defaultPlay(w.classic.axis, w.camDist, mode);
  else if (w.classic.axis === prevAxis) w.play = play;
  else w.play = defaultPlay(w.classic.axis, w.camDist, mode);
  placePlayer(w);
  w.toast = classic ? classic.name.toUpperCase() : modeLabel(mode);
  w.toastT = 1.2;
  w.toastAt = w.demo ? "top" : "center";
}

function modeLabel(mode: ModeId) {
  const titles: Record<ModeId, string> = {
    powerline: "GRADIUS",
    forcecore: "R-TYPE",
    megablast: "XENON 2",
    danmaku: "DODONPACHI",
    invader: "SPACE INVADERS",
    letters: "SCRABBLE",
    tilt: "GEOMETRY WARS",
    homing: "HOMING SWARM",
    orbit: "ORBIT BLADES",
    charge: "CHARGE BEAM",
    ricochet: "RICOCHET",
    laser: "LASER GRID",
    twin: "TWIN STICK",
  };
  return titles[mode];
}

export function hasForce(w: World) {
  if (w.lab && usesForce(w.labCfg)) return true;
  return w.mode === "forcecore" || w.classic.id === "force-core" || w.classic.id === "dragon-hull" || (w.mode === "tilt" && w.maxLoadout);
}

export function hasSecondary(w: World) {
  if (hasForce(w)) return true;
  if (w.mode === "letters" || w.classic.id === "letter-rack") return true;
  if (oneShotMode(w)) return false;
  return true;
}

export function secondaryHint(w: World) {
  if (hasForce(w)) return w.force.attached ? "X launch" : "X recall";
  if (w.mode === "letters" || w.classic.id === "letter-rack") return "X word";
  return "X";
}

export function laserSpan(w: World) {
  const dx = w.play.maxX - w.play.minX;
  const dy = w.play.maxY - w.play.minY;
  return (isHorizontal(w) ? dx : dy) * 0.96;
}

export function oneShotMode(w: World) {
  if (w.lab) return false;
  return w.mode === "invader" || w.formKind === "invaders" || w.formKind === "galaxian" || w.classic.id === "star-descent" || w.classic.id === "galax-wing";
}

export function optionCount(w: World) {
  if (w.lab) {
    if (usesSideGuns(w.labCfg) && !usesTrail(w.labCfg)) return 2;
    if (usesTrail(w.labCfg)) return w.maxLoadout ? 4 : 2;
    return 0;
  }
  if (w.mode === "megablast" || w.classic.id === "mega-blast") return 2;
  if (w.mode === "powerline" || w.mode === "tilt") return w.maxLoadout ? 4 : 2;
  if (w.classic.id === "gate-thunder" || w.classic.id === "thunder-rail" || w.classic.id === "pro-gear") {
    return w.maxLoadout ? 4 : 2;
  }
  return 0;
}

export function bitCount(w: World) {
  if (w.lab && usesForce(w.labCfg) && w.maxLoadout) return 2;
  if (w.mode === "forcecore" && w.maxLoadout) return 2;
  if (w.mode === "tilt" && w.maxLoadout) return 2;
  return 0;
}

export function bladeCount(w: World) {
  if (w.mode === "orbit") return w.maxLoadout ? 6 : 3;
  return 0;
}

export function spawnBullet(
  poolArr: Bullet[],
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  speed: number,
  life: number,
  size: number,
  letter = "",
  extra?: { home?: boolean; bounce?: number; damage?: number; pierce?: boolean; color?: { r: number; g: number; b: number }; beam?: number; missile?: boolean; grenade?: boolean; grav?: number },
) {
  const b = poolArr.find((item) => !item.alive);
  if (!b) return;
  const len = Math.hypot(vx, vy, vz) || 1;
  b.alive = true;
  b.x = x;
  b.y = y;
  b.z = 0;
  b.vx = (vx / len) * speed;
  b.vy = (vy / len) * speed;
  b.vz = 0;
  b.life = life;
  b.size = size;
  b.letter = letter;
  b.home = extra?.home ?? false;
  b.missile = extra?.missile ?? extra?.home ?? false;
  b.grenade = extra?.grenade ?? false;
  b.grav = extra?.grav ?? 0;
  b.lock = b.missile ? 0.12 : 0;
  b.bounce = extra?.bounce ?? 0;
  b.damage = extra?.damage ?? 1;
  b.pierce = extra?.pierce ?? false;
  b.beam = extra?.beam ?? 0;
  b.seen.clear();
  const col = extra?.color;
  if (b.missile && !col) {
    b.r = 0.95;
    b.g = 0.88;
    b.b = 0.22;
  } else {
    b.r = col?.r ?? 0.28;
    b.g = col?.g ?? 1;
    b.b = col?.b ?? 0.42;
  }
}

const BLAST_PALETTE = [
  [1, 1, 0.88],
  [1, 0.94, 0.28],
  [1, 0.58, 0.1],
  [1, 0.28, 0.05],
  [0.55, 0.1, 0.02],
];

const HULL_PALETTE = [
  [0.82, 0.86, 0.92],
  [0.58, 0.62, 0.7],
  [0.4, 0.43, 0.48],
  [0.72, 0.55, 0.38],
  [0.28, 0.3, 0.34],
];

function allocParticle(w: World): Particle | null {
  const free = w.particles.find((item) => !item.alive);
  if (free) return free;
  if (!w.debrisPile) return null;
  const old = w.particles.find((item) => item.debris && item.settled) ?? w.particles.find((item) => item.debris);
  if (old?.settled) {
    const i = pileIndex(w, old.x);
    w.pile[i] = Math.max(0, (w.pile[i] ?? 0) - old.size * 0.55);
    old.settled = false;
  }
  return old ?? null;
}

export function pileIndex(w: World, x: number) {
  const span = Math.max(0.01, w.play.maxX - w.play.minX);
  const t = (x - w.play.minX) / span;
  return Math.max(0, Math.min(PILE_BINS - 1, Math.floor(t * PILE_BINS)));
}

export function spawnParticle(w: World, x: number, y: number, _z: number) {
  spawnExplosion(w, x, y, { count: 1, power: 0.55 });
}

export function spawnExplosion(
  w: World,
  x: number,
  y: number,
  opts?: { count?: number; power?: number; boss?: boolean; scale?: number },
) {
  const n = opts?.count ?? (opts?.boss ? 30 : 16);
  const power = opts?.power ?? (opts?.boss ? 1.35 : 1);
  for (let i = 0; i < n; i++) {
    const p = allocParticle(w);
    if (!p) return;
    const pal = BLAST_PALETTE[Math.floor(Math.random() * BLAST_PALETTE.length)]!;
    const ang = Math.random() * Math.PI * 2;
    const spd = (3 + Math.random() * 11) * power;
    p.alive = true;
    p.debris = false;
    p.settled = false;
    p.x = x + (Math.random() - 0.5) * 0.35;
    p.y = y + (Math.random() - 0.5) * 0.35;
    p.z = Math.random() * 0.6;
    p.vx = Math.cos(ang) * spd;
    p.vy = Math.sin(ang) * spd + 4.5 * power;
    p.vz = (Math.random() * 7 + 2) * power;
    p.life = 0.35 + Math.random() * 0.55;
    p.maxLife = p.life;
    p.size = (0.16 + Math.random() * 0.38) * (opts?.boss ? 1.35 : 1);
    p.grav = 22 + Math.random() * 16;
    p.r = pal[0]!;
    p.g = pal[1]!;
    p.b = pal[2]!;
    p.rz = Math.random() * Math.PI * 2;
  }
  if (!w.debrisPile) return;
  const scale = opts?.scale ?? (opts?.boss ? 2.4 : 1);
  const chunks = opts?.boss ? 14 : Math.max(4, Math.round(5 * scale));
  for (let i = 0; i < chunks; i++) {
    const pal = HULL_PALETTE[Math.floor(Math.random() * HULL_PALETTE.length)]!;
    spawnWreck(x, y, {
      scale,
      power,
      r: pal[0],
      g: pal[1],
      b: pal[2],
    });
  }
}

export function setDebrisPile(w: World, on: boolean) {
  w.debrisPile = on;
  if (on) return;
  for (const p of w.particles) {
    if (!p.debris) continue;
    p.debris = false;
    p.settled = false;
    p.life = 0.35 + Math.random() * 0.25;
    p.maxLife = p.life;
  }
  w.pile.fill(0);
  clearWrecks();
}

export function toast(w: World, msg: string, t = 1.2, at: World["toastAt"] = "center") {
  w.toast = msg;
  w.toastT = t;
  w.toastAt = at;
}
