import type { Classic, ModeId, PatternKind, ScrollAxis } from "./catalog";

export type LabAxis = "vertical" | "horizontal" | "fixed" | "arena";
export type LabShip = "fighter" | "wide" | "needle" | "core";
export type LabLoadout =
  | "single"
  | "twin"
  | "spread"
  | "laser"
  | "options"
  | "force"
  | "missiles"
  | "sideguns"
  | "grenade"
  | "full";
export type LabPlaced = "none" | "invaders" | "galaxian" | "cluster";
export type LabStream = "none" | "drip" | "swarm" | "flank";
export type LabShot = "none" | "down" | "aimed" | "fan" | "spiral" | "circle";

export type ExperimentCfg = {
  axis: LabAxis;
  ship: LabShip;
  loadout: LabLoadout;
  placed: LabPlaced;
  stream: LabStream;
  shot: LabShot;
};

export const LAB_AXES: { id: LabAxis; label: string }[] = [
  { id: "vertical", label: "Vertical" },
  { id: "horizontal", label: "Horizontal" },
  { id: "fixed", label: "Fixed" },
  { id: "arena", label: "Arena" },
];
export const LAB_SHIPS: { id: LabShip; label: string }[] = [
  { id: "fighter", label: "Fighter" },
  { id: "wide", label: "Wide" },
  { id: "needle", label: "Needle" },
  { id: "core", label: "Core" },
];
export const LAB_LOADOUTS: { id: LabLoadout; label: string }[] = [
  { id: "single", label: "Single" },
  { id: "twin", label: "Twin" },
  { id: "spread", label: "Spread" },
  { id: "laser", label: "Laser" },
  { id: "options", label: "Trail options" },
  { id: "force", label: "Force pod" },
  { id: "missiles", label: "Missiles" },
  { id: "sideguns", label: "Side guns" },
  { id: "grenade", label: "Grenade" },
  { id: "full", label: "Full mix" },
];
export const LAB_PLACED: { id: LabPlaced; label: string }[] = [
  { id: "none", label: "None" },
  { id: "invaders", label: "Invaders grid" },
  { id: "galaxian", label: "Galaxian" },
  { id: "cluster", label: "Cluster" },
];
export const LAB_STREAM: { id: LabStream; label: string }[] = [
  { id: "none", label: "None" },
  { id: "drip", label: "Drip" },
  { id: "swarm", label: "Swarm" },
  { id: "flank", label: "All sides" },
];
export const LAB_SHOTS: { id: LabShot; label: string }[] = [
  { id: "none", label: "None" },
  { id: "down", label: "Down / back" },
  { id: "aimed", label: "Aimed" },
  { id: "fan", label: "Fan" },
  { id: "spiral", label: "Spiral" },
  { id: "circle", label: "Circle" },
];

export const defaultLab = (): ExperimentCfg => ({
  axis: "vertical",
  ship: "fighter",
  loadout: "twin",
  placed: "none",
  stream: "drip",
  shot: "aimed",
});

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

export function randomLab(): ExperimentCfg {
  return {
    axis: pick(LAB_AXES).id,
    ship: pick(LAB_SHIPS).id,
    loadout: pick(LAB_LOADOUTS).id,
    placed: pick(LAB_PLACED).id,
    stream: pick(LAB_STREAM).id,
    shot: pick(LAB_SHOTS).id,
  };
}

export function labMode(cfg: ExperimentCfg): ModeId {
  if (cfg.axis === "arena") return "twin";
  if (cfg.loadout === "laser") return "laser";
  if (cfg.loadout === "missiles") return "homing";
  if (cfg.loadout === "force") return "forcecore";
  if (cfg.loadout === "options") return "powerline";
  if (cfg.loadout === "sideguns") return "megablast";
  if (cfg.placed === "invaders" || cfg.placed === "galaxian") return "invader";
  return cfg.axis === "horizontal" ? "powerline" : "megablast";
}

export function labClassic(cfg: ExperimentCfg): Classic {
  const axis: ScrollAxis = cfg.axis === "arena" ? "vertical" : cfg.axis === "fixed" ? "fixed" : cfg.axis;
  const pattern: PatternKind =
    cfg.shot === "fan" || cfg.shot === "spiral" || cfg.shot === "circle" || cfg.shot === "aimed"
      ? cfg.shot
      : cfg.placed === "invaders" || cfg.placed === "galaxian"
        ? "formation"
        : "aimed";
  return {
    id: "experiment",
    name: "Experiment",
    year: 2026,
    axis,
    pattern,
    blurb: "Custom lab",
    mode: labMode(cfg),
  };
}

export function usesTrail(cfg: ExperimentCfg) {
  return cfg.loadout === "options" || cfg.loadout === "full";
}

export function usesSideGuns(cfg: ExperimentCfg) {
  return cfg.loadout === "sideguns" || cfg.loadout === "full";
}

export function usesForce(cfg: ExperimentCfg) {
  return cfg.loadout === "force" || cfg.loadout === "full";
}
