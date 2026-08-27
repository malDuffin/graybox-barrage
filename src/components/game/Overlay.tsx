import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { UserButton, SignedIn, SignedOut } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ACTS, DIFFS, comboMul, findStage, loadProgress, stagesFor } from "@/game/campaign";
import { CLASSICS, parsePick, type ModeId } from "@/game/catalog";
import { CAM_DEFAULT, backToHangar, hasSecondary, readHigh, resetPlayBounds, resetRun, secondaryHint, setDebrisPile, switchGun, toast, world } from "@/game/world";
import { isMusicEnabled, setMusicEnabled, unlockAudio } from "@/game/audio";
import { nudgeZoom } from "@/game/input";
import {
  LAB_AXES,
  LAB_LOADOUTS,
  LAB_PLACED,
  LAB_SHIPS,
  LAB_SHOTS,
  LAB_STREAM,
  defaultLab,
  labMode,
  randomLab,
  type ExperimentCfg,
} from "@/game/experiment";

function MusicBtn({ compact = false, refresh }: { compact?: boolean; refresh: () => void }) {
  const on = isMusicEnabled();
  return (
    <button
      type="button"
      aria-label={on ? "Mute music" : "Play music"}
      aria-pressed={on}
      title={on ? "Mute" : "Music on"}
      className={
        compact
          ? "touch-none rounded-lg px-2 py-1 font-display text-sm font-semibold text-ice"
          : "liquid-glass touch-none rounded-full px-3 py-2 text-xs tracking-wide text-ice"
      }
      style={{ WebkitTouchCallout: "none" }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        unlockAudio();
        setMusicEnabled(!on);
        refresh();
      }}
    >
      {on ? "♪ ON" : "♪ OFF"}
    </button>
  );
}

function ChipRow<T extends string>({
  label,
  value,
  items,
  onPick,
}: {
  label: string;
  value: T;
  items: { id: T; label: string }[];
  onPick: (id: T) => void;
}) {
  return (
    <div className="mt-2">
      <p className="mb-1 font-mono text-[10px] tracking-[0.18em] text-subtle uppercase">{label}</p>
      <div className="flex flex-wrap gap-1">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => onPick(it.id)}
            className={`rounded-lg px-2 py-1 font-display text-xs font-semibold ${
              value === it.id ? "bg-ice text-accent-fg" : "liquid-glass"
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Overlay({
  tick,
  onStart,
  refresh,
}: {
  tick: number;
  onStart: (mode: ModeId, classicId?: string) => void;
  refresh: () => void;
}) {
  const { user, isPending } = useCurrentUserState();
  const menu = !world.running && !world.over && !world.cleared;
  const hud = world.running || world.over || world.cleared;
  const stage = findStage(world.diff, world.stageN);
  const act = ACTS[world.diff];
  const progress = loadProgress();
  const open = progress[world.diff];
  const mul = comboMul(world.combo);
  const [labOpen, setLabOpen] = useState(false);
  const [draft, setDraft] = useState<ExperimentCfg>(defaultLab);
  void tick;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape") return;
      if (!world.running && !world.over && !world.cleared) return;
      backToHangar(world);
      refresh();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [refresh]);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none text-fg" data-ui>
      <div className="pointer-events-auto absolute top-4 right-4 z-20 flex items-center gap-2">
        {menu && <MusicBtn refresh={refresh} />}
        {menu &&
          (isPending ? (
            <div className="h-8 w-8 animate-pulse rounded-full bg-elevated" />
          ) : user ? (
            <SignedIn>
              <UserButton />
            </SignedIn>
          ) : (
            <SignedOut>
              <Link
                to="/login"
                className="liquid-glass rounded-full px-3 py-2 text-xs tracking-wide text-muted"
              >
                Sign in
              </Link>
            </SignedOut>
          ))}
      </div>

      {menu && (
        <div className="pointer-events-auto flex h-full flex-col overflow-y-auto px-4 pt-14 pb-6 sm:px-8">
          <div className="mx-auto w-full max-w-5xl">
            <p className="font-display text-xs tracking-[0.28em] text-muted uppercase">Graybox museum</p>
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight sm:text-6xl">BARRAGE</h1>
            <p className="mt-2 hidden max-w-xl text-sm leading-relaxed text-muted sm:block">
              Forty stages. Four difficulties. Pick a ship and go.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {DIFFS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    world.diff = d;
                    world.stageN = 1;
                    refresh();
                  }}
                  className={`liquid-glass min-w-[88px] rounded-2xl px-3 py-2 text-left ${
                    world.diff === d ? "border-ice/50" : ""
                  }`}
                >
                  <span className="font-display text-sm font-semibold tracking-wide uppercase">{ACTS[d].label}</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted">
                    {ACTS[d].lives} lives · 10 stages
                  </span>
                </button>
              ))}
            </div>

            <p className="mt-4 mb-2 font-mono text-[10px] tracking-[0.18em] text-subtle uppercase">
              {act.label} · stage {stage.n} / 10 — {stage.name}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {stagesFor(world.diff).map((s) => {
                const locked = s.n > open;
                const current = s.n === world.stageN;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={locked}
                    title={s.name}
                    onClick={() => {
                      if (locked) return;
                      world.stageN = s.n;
                      refresh();
                    }}
                    className={`h-9 w-9 rounded-xl font-mono text-xs ${
                      current
                        ? "bg-ice text-accent-fg"
                        : locked
                          ? "bg-elevated text-subtle"
                          : "liquid-glass"
                    }`}
                  >
                    {s.n}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                world.maxLoadout = !world.maxLoadout;
                refresh();
              }}
              className={`liquid-glass mt-5 flex w-full max-w-xl items-center gap-3 rounded-[20px] px-4 py-3 text-left ${
                world.maxLoadout ? "border-ice/40" : ""
              }`}
              aria-pressed={world.maxLoadout}
            >
              <span
                className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  world.maxLoadout ? "bg-ice" : "bg-elevated"
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-fg transition-transform ${
                    world.maxLoadout ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
              <span>
                <span className="font-display text-base font-semibold tracking-wide">Max loadout</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Start fully powered — extra options, bits, seekers, and beams for that genre
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDebrisPile(world, !world.debrisPile);
                refresh();
              }}
              className={`liquid-glass mt-2 flex w-full max-w-xl items-center gap-3 rounded-[20px] px-4 py-3 text-left ${
                world.debrisPile ? "border-ice/40" : ""
              }`}
              aria-pressed={world.debrisPile}
            >
              <span
                className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  world.debrisPile ? "bg-ice" : "bg-elevated"
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-fg transition-transform ${
                    world.debrisPile ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
              <span>
                <span className="font-display text-base font-semibold tracking-wide">Debris pile</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Hull fragments stay and stack along the bottom of the field
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                world.demo = !world.demo;
                refresh();
              }}
              className={`liquid-glass mt-2 flex w-full max-w-xl items-center gap-3 rounded-[20px] px-4 py-3 text-left ${
                world.demo ? "border-ice/40" : ""
              }`}
              aria-pressed={world.demo}
            >
              <span
                className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  world.demo ? "bg-ice" : "bg-elevated"
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-fg transition-transform ${
                    world.demo ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
              <span>
                <span className="font-display text-base font-semibold tracking-wide">Demo mode</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Auto-chain stages and guns — skip the clear panel, toast the next type
                </span>
              </span>
            </button>

            {world.demo && (
              <div className="liquid-glass mt-2 flex w-full max-w-xl flex-wrap items-center gap-3 rounded-[20px] px-4 py-3">
                <button
                  type="button"
                  aria-pressed={world.demoTimer}
                  onClick={() => {
                    world.demoTimer = !world.demoTimer;
                    refresh();
                  }}
                  className="flex items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      world.demoTimer ? "bg-ice" : "bg-elevated"
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-fg transition-transform ${
                        world.demoTimer ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </span>
                  <span>
                    <span className="font-display text-sm font-semibold tracking-wide">Auto timer</span>
                    <span className="mt-0.5 block text-xs text-muted">Swap game type after a set time</span>
                  </span>
                </button>
                <label className="ml-auto flex items-center gap-2 font-mono text-[10px] tracking-widest text-muted uppercase">
                  secs
                  <input
                    type="number"
                    min={1}
                    max={120}
                    step={1}
                    value={world.demoSecs}
                    disabled={!world.demoTimer}
                    onChange={(e) => {
                      const n = Math.max(1, Math.min(120, Number(e.target.value) || 5));
                      world.demoSecs = n;
                      world.demoLeft = n;
                      refresh();
                    }}
                    className="h-8 w-16 rounded-lg border border-border bg-bg/70 px-2 text-center font-display text-sm text-fg tabular"
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLabOpen((v) => !v)}
              className={`liquid-glass mt-2 flex w-full max-w-xl items-center justify-between rounded-[20px] px-4 py-3 text-left ${
                labOpen ? "border-ice/40" : ""
              }`}
            >
              <span>
                <span className="font-display text-base font-semibold tracking-wide">Experiment level</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Build a custom stage — ship, axis, loadout, enemies, fire
                </span>
              </span>
              <span className="font-mono text-[10px] tracking-widest text-muted uppercase">{labOpen ? "close" : "open"}</span>
            </button>

            {labOpen && (
              <div className="liquid-glass mt-2 w-full max-w-xl rounded-[20px] px-4 py-3">
                <ChipRow label="Game type" value={draft.axis} items={LAB_AXES} onPick={(axis) => setDraft((d) => ({ ...d, axis }))} />
                <ChipRow label="Player ship" value={draft.ship} items={LAB_SHIPS} onPick={(ship) => setDraft((d) => ({ ...d, ship }))} />
                <ChipRow label="Loadout" value={draft.loadout} items={LAB_LOADOUTS} onPick={(loadout) => setDraft((d) => ({ ...d, loadout }))} />
                <ChipRow label="Enemies pre-placed" value={draft.placed} items={LAB_PLACED} onPick={(placed) => setDraft((d) => ({ ...d, placed }))} />
                <ChipRow label="Enemies over time" value={draft.stream} items={LAB_STREAM} onPick={(stream) => setDraft((d) => ({ ...d, stream }))} />
                <ChipRow label="They shoot" value={draft.shot} items={LAB_SHOTS} onPick={(shot) => setDraft((d) => ({ ...d, shot }))} />
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft(randomLab())}
                    className="liquid-glass rounded-xl px-3 py-2 font-display text-sm font-semibold"
                  >
                    Random
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      world.labCfg = { ...draft };
                      world.lab = true;
                      unlockAudio();
                      onStart(labMode(draft), "experiment");
                    }}
                    className="rounded-xl bg-ice px-3 py-2 font-display text-sm font-semibold text-accent-fg"
                  >
                    Launch
                  </button>
                </div>
              </div>
            )}

            <p className="mt-4 mb-1.5 font-mono text-[10px] tracking-[0.2em] text-subtle uppercase">
              Games
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
              {CLASSICS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    onStart(c.mode, c.id);
                  }}
                  className="liquid-glass rounded-2xl px-3 py-2 text-left"
                >
                  <div className="font-mono text-[10px] text-subtle">{c.year}</div>
                  <div className="font-display text-sm font-medium">{c.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {hud && (
        <>
          <div className="pointer-events-auto absolute top-2 right-2 left-2 z-30 flex items-center gap-2">
            <div className="liquid-glass flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-2.5 py-1.5 sm:gap-3 sm:px-3">
              <div className="min-w-0">
                <div className="font-mono text-[9px] tracking-widest text-muted uppercase">
                  {act.label} {stage.n}/10
                  {world.demo ? " · DEMO" : ""}
                  {world.demo && world.demoTimer ? ` · ${Math.max(0, world.demoLeft).toFixed(1)}s` : ""}
                  {world.maxLoadout ? " · MAX" : ""}
                </div>
                <div className="font-display truncate text-sm font-semibold leading-tight">
                  {world.classic.name}
                </div>
              </div>
              <div className="hidden gap-1 sm:flex">
                {Array.from({ length: act.lives }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-2 rounded-sm ${i < world.lives ? "bg-ice" : "bg-elevated"}`}
                  />
                ))}
              </div>
              <button
                type="button"
                className="touch-none rounded-lg px-2 py-1 font-display text-xs font-semibold tracking-wide text-muted hover:text-fg"
                style={{ WebkitTouchCallout: "none" }}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  backToHangar(world);
                  refresh();
                }}
              >
                Menu
              </button>
              <select
                id="gun-select"
                className="gun-select max-w-[42vw] rounded-lg bg-transparent px-1.5 py-1 font-display text-xs font-semibold tracking-wide sm:max-w-[16rem]"
                value={world.pickKey}
                aria-label="Game type"
                onFocus={() => {
                  world.paused = true;
                }}
                onBlur={() => {
                  world.paused = false;
                }}
                onChange={(e) => {
                  const pick = parsePick(e.target.value);
                  world.paused = false;
                  e.currentTarget.blur();
                  if (pick.key === world.pickKey) return;
                  unlockAudio();
                  switchGun(world, pick.mode, pick.classic);
                  refresh();
                }}
              >
                <optgroup label="Games">
                  {world.lab && <option value="c:experiment">Experiment</option>}
                  {CLASSICS.map((c) => (
                    <option key={c.id} value={`c:${c.id}`}>
                      {c.year} · {c.name}
                    </option>
                  ))}
                </optgroup>
              </select>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {hasSecondary(world) && (
                  <button
                    type="button"
                    className="touch-none rounded-lg bg-ice/90 px-2.5 py-1 font-display text-xs font-bold tracking-wide text-accent-fg"
                    style={{ WebkitTouchCallout: "none" }}
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      world.touchSecondary = true;
                    }}
                    aria-label={secondaryHint(world)}
                    title={secondaryHint(world)}
                  >
                    X
                  </button>
                )}
                <MusicBtn compact refresh={refresh} />
                <div className="text-right">
                  <div className="font-display tabular text-xl font-semibold leading-none sm:text-2xl">
                    {world.score.toLocaleString()}
                  </div>
                  <div className="font-mono text-[9px] text-muted">HI {world.high.toLocaleString()}</div>
                </div>
              </div>
            </div>
          </div>
          {world.mode === "letters" && (
            <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 liquid-glass rounded-xl px-3 py-1.5">
              <div className="font-display text-lg tracking-[0.25em]">{world.rack.join(" ") || "—"}</div>
            </div>
          )}
          <div className="pointer-events-auto absolute right-2 bottom-16 flex flex-col gap-1.5 select-none sm:bottom-3">
            <button
              type="button"
              className="liquid-glass h-9 w-9 touch-none select-none rounded-xl text-base font-medium"
              style={{ WebkitTouchCallout: "none" }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => nudgeZoom(-5)}
              aria-label="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              className="liquid-glass h-9 w-9 touch-none select-none rounded-xl text-base font-medium"
              style={{ WebkitTouchCallout: "none" }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => nudgeZoom(5)}
              aria-label="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              className="liquid-glass h-9 w-9 touch-none select-none rounded-xl font-mono text-[9px]"
              style={{ WebkitTouchCallout: "none" }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                world.camDist = CAM_DEFAULT;
              }}
              aria-label="Reset zoom"
            >
              1:1
            </button>
            <button
              type="button"
              className="liquid-glass h-9 w-9 touch-none select-none rounded-xl font-mono text-[8px] leading-tight"
              style={{ WebkitTouchCallout: "none" }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                resetPlayBounds(world);
                refresh();
              }}
              aria-label="Reset field limits"
            >
              field
            </button>
          </div>
          {world.combo >= 4 && world.running && (
            <div className="pointer-events-none absolute top-16 right-3 text-right">
              <div className="font-display text-2xl font-semibold text-ice">x{mul}</div>
            </div>
          )}
          {world.running && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 w-40 -translate-x-1/2">
              <div className="h-1 overflow-hidden rounded-full bg-elevated">
                <div
                  className="h-full bg-ice"
                  style={{ width: `${Math.min(100, (world.kills / Math.max(1, world.quota)) * 100)}%` }}
                />
              </div>
            </div>
          )}
          {world.mode === "charge" && world.running && (
            <div className="pointer-events-none absolute bottom-6 left-1/2 w-36 -translate-x-1/2">
              <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                <div className="h-full bg-ice" style={{ width: `${world.charge * 100}%` }} />
              </div>
            </div>
          )}
          {world.toastT > 0 && (
            <div
              className={`pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 font-display font-semibold tracking-[0.16em] text-ice ${
                world.toastAt === "top"
                  ? "top-14 text-lg sm:text-xl"
                  : world.toastAt === "bottom"
                    ? "bottom-10 text-lg sm:text-xl"
                    : "top-1/2 -translate-y-1/2 text-2xl sm:text-3xl"
              }`}
            >
              <div className="liquid-glass rounded-2xl px-4 py-2">{world.toast}</div>
            </div>
          )}
        </>
      )}

      {world.cleared && !world.demo && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-bg/50">
          <div className="liquid-glass w-[min(92vw,380px)] rounded-[28px] p-6 text-center">
            <h2 className="font-display text-3xl font-semibold">
              {stage.n === 10 ? `${act.label} crown` : "Stage clear"}
            </h2>
            <p className="mt-1 text-sm text-muted">{stage.name}</p>
            <p className="mt-2 font-display tabular text-4xl">{world.score.toLocaleString()}</p>
            <div className="mt-5 flex flex-col gap-2">
              {stage.n < 10 && (
                <button
                  type="button"
                  className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-fg"
                  onClick={() => {
                    unlockAudio();
                    world.stageN += 1;
                    resetRun(world, world.mode, world.classic, true);
                    refresh();
                  }}
                >
                  Next stage
                </button>
              )}
              <button
                type="button"
                className="rounded-xl border border-border-strong px-4 py-3 text-sm"
                onClick={() => {
                  backToHangar(world);
                  refresh();
                }}
              >
                Back to menu
              </button>
            </div>
          </div>
        </div>
      )}

      {world.over && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-bg/50">
          <div className="liquid-glass w-[min(92vw,380px)] rounded-[28px] p-6 text-center">
            <h2 className="font-display text-3xl font-semibold">Hull breach</h2>
            <p className="mt-1 text-sm text-muted">{stage.name}</p>
            <p className="mt-2 font-display tabular text-4xl">{world.score.toLocaleString()}</p>
            <p className="mt-1 text-sm text-muted">Best {Math.max(world.high, readHigh()).toLocaleString()}</p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-fg"
                onClick={() => {
                  unlockAudio();
                  resetRun(world, world.mode, world.classic, true);
                  refresh();
                }}
              >
                Retry
              </button>
              <button
                type="button"
                className="rounded-xl border border-border-strong px-4 py-3 text-sm"
                onClick={() => {
                  backToHangar(world);
                  refresh();
                }}
              >
                Back to menu
              </button>
            </div>
          </div>
        </div>
      )}

      {world.running && !world.over && (
        <TouchPad tick={tick} />
      )}
    </div>
  );
}

function TouchPad({ tick: _tick }: { tick: number }) {
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-3 flex items-end justify-between px-3 select-none sm:hidden">
      <div
        className="relative h-32 w-32 touch-none rounded-full border border-border bg-surface/50"
        style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          stick(e, e.currentTarget);
        }}
        onPointerMove={(e) => stick(e, e.currentTarget)}
        onPointerUp={() => {
          world.touchMx = 0;
          world.touchMy = 0;
        }}
        onPointerCancel={() => {
          world.touchMx = 0;
          world.touchMy = 0;
        }}
      />
      <div className="flex gap-2">
        {hasSecondary(world) && (
          <button
            type="button"
            className="h-16 w-16 touch-none select-none rounded-full border border-ice bg-ice/20 text-xs font-semibold"
            style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              world.touchSecondary = true;
            }}
          >
            X
          </button>
        )}
        <button
          type="button"
          className="h-16 w-16 touch-none select-none rounded-full border border-border bg-surface/60 text-xs"
          style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            world.touchBomb = true;
          }}
        >
          Bomb
        </button>
        <button
          type="button"
          className="h-20 w-20 touch-none select-none rounded-full bg-accent text-sm font-medium text-accent-fg"
          style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            world.touchFire = true;
          }}
          onPointerUp={() => {
            world.touchFire = false;
          }}
          onPointerCancel={() => {
            world.touchFire = false;
          }}
        >
          Fire
        </button>
      </div>
    </div>
  );
}

function stick(e: React.PointerEvent<HTMLDivElement>, el: HTMLDivElement) {
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * 2 - 1;
  const y = -((e.clientY - r.top) / r.height * 2 - 1);
  world.touchMx = Math.max(-1, Math.min(1, x));
  world.touchMy = Math.max(-1, Math.min(1, y));
}
