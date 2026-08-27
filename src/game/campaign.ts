import { CLASSICS } from "./catalog";

export type DiffId = "easy" | "medium" | "hard" | "expert";

export type Act = {
  id: DiffId;
  label: string;
  lives: number;
  bombs: number;
  rank: number;
  spawn: number;
  hp: number;
  score: number;
  tint: string;
};

export const ACTS: Record<DiffId, Act> = {
  easy: { id: "easy", label: "Easy", lives: 5, bombs: 4, rank: 0.16, spawn: 1.18, hp: 0.7, score: 1, tint: "#9ec4e0" },
  medium: { id: "medium", label: "Medium", lives: 3, bombs: 3, rank: 0.3, spawn: 1, hp: 1, score: 1.4, tint: "#d8c48a" },
  hard: { id: "hard", label: "Hard", lives: 2, bombs: 2, rank: 0.48, spawn: 0.8, hp: 1.35, score: 2, tint: "#d08a6a" },
  expert: { id: "expert", label: "Expert", lives: 1, bombs: 1, rank: 0.66, spawn: 0.6, hp: 1.75, score: 3, tint: "#c45b5b" },
};

export const DIFFS: DiffId[] = ["easy", "medium", "hard", "expert"];

export type Stage = {
  id: number;
  act: DiffId;
  n: number;
  name: string;
  quota: number;
};

export const STAGES: Stage[] = Array.from({ length: 40 }, (_, i) => {
  const act = DIFFS[Math.floor(i / 10)]!;
  const n = (i % 10) + 1;
  const name = CLASSICS[i % CLASSICS.length]!.name;
  return { id: i + 1, act, n, name, quota: 8 + n * 3 + Math.floor(i / 10) * 5 };
});

const PROG_KEY = "barrage-progress";

export function loadProgress(): Record<DiffId, number> {
  const base: Record<DiffId, number> = { easy: 1, medium: 1, hard: 1, expert: 1 };
  try {
    const raw = JSON.parse(localStorage.getItem(PROG_KEY) || "{}") as Partial<Record<DiffId, number>>;
    for (const d of DIFFS) {
      const n = Number(raw[d] || 1);
      base[d] = Math.max(1, Math.min(10, Number.isFinite(n) ? n : 1));
    }
  } catch {
    /* ignore */
  }
  return base;
}

export function unlockStage(act: DiffId, n: number) {
  const p = loadProgress();
  p[act] = Math.max(p[act], Math.min(10, n));
  try {
    localStorage.setItem(PROG_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function stagesFor(act: DiffId) {
  return STAGES.filter((s) => s.act === act);
}

export function findStage(act: DiffId, n: number) {
  return STAGES.find((s) => s.act === act && s.n === n) ?? STAGES[0]!;
}

export function comboMul(combo: number) {
  return 1 + Math.floor(combo / 4);
}
