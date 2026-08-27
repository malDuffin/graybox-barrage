import { useEffect, useRef, useState } from "react";
import { unlockAudio } from "@/game/audio";
import { ACTS, DIFFS, loadProgress } from "@/game/campaign";
import { CLASSICS, MODES } from "@/game/catalog";
import { MAX_EBULLETS, MAX_ENEMIES, MAX_PARTICLES, MAX_PBULLETS, readHigh } from "@/game/world";
import { initPhysics, isPhysicsReady } from "@/game/physics";

export type GlCaps = {
  vendor: string;
  renderer: string;
  maxTex: number;
  dpr: number;
  webgl2: boolean;
};

type LineKind = "sys" | "ok" | "info" | "dim" | "warn";

type Line = { id: number; kind: LineKind; text: string };

let bootGen = 0;

function sleep(ms: number, aborted?: () => boolean) {
  return new Promise<void>((r) => {
    if (aborted?.()) {
      r();
      return;
    }
    const t = window.setTimeout(r, ms);
    if (!aborted) return;
    const i = window.setInterval(() => {
      if (aborted()) {
        window.clearTimeout(t);
        window.clearInterval(i);
        r();
      }
    }, 32);
    window.setTimeout(() => window.clearInterval(i), ms + 10);
  });
}

function waitFonts() {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  return Promise.race([document.fonts.ready.then(() => undefined), sleep(900)]);
}

function waitFrame() {
  return new Promise<void>((r) => requestAnimationFrame(() => r()));
}

async function waitFor<T>(read: () => T | null | undefined, timeout = 4000, aborted?: () => boolean) {
  const start = performance.now();
  while (performance.now() - start < timeout) {
    if (aborted?.()) return read();
    const v = read();
    if (v) return v;
    await sleep(40, aborted);
  }
  return read();
}

export function BootPanel({
  onDone,
  caps,
  canvasReady,
}: {
  onDone: () => void;
  caps: GlCaps | null;
  canvasReady: boolean;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState("COLD START");
  const [done, setDone] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const skip = useRef(false);
  const id = useRef(0);
  const capsRef = useRef(caps);
  const readyRef = useRef(canvasReady);
  capsRef.current = caps;
  readyRef.current = canvasReady;

  useEffect(() => {
    const go = () => {
      skip.current = true;
      unlockAudio();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter" || e.code === "Escape") {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const gen = ++bootGen;
    let alive = true;
    const abort = () => skip.current || !alive || gen !== bootGen;
    const push = (kind: LineKind, text: string) => {
      if (!alive || gen !== bootGen) return;
      id.current += 1;
      const n = id.current;
      setLines((prev) => [...prev.slice(-48), { id: n, kind, text }]);
    };

    const run = async () => {
      try {
      const steps: { label: string; pct: number; work: () => Promise<void> }[] = [
        {
          label: "PROBE HOST",
          pct: 6,
          work: async () => {
            push("sys", "BARRAGE COMBAT OS  ·  REV 2026.08.27");
            push("dim", "copyright graybox museum  ·  no licensed titles aboard");
            await sleep(90, abort);
            push("info", `ua  ${navigator.userAgent.slice(0, 72)}`);
            push("ok", `viewport  ${window.innerWidth}×${window.innerHeight}  dpr ${window.devicePixelRatio.toFixed(2)}`);
            push("ok", `cores  ${navigator.hardwareConcurrency || "?"}  mem  ${(navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? "?"}GB`);
            await waitFrame();
          },
        },
        {
          label: "TYPE FOUNDRY",
          pct: 14,
          work: async () => {
            push("info", "waiting on IBM Plex / Barlow Condensed");
            await waitFonts();
            const loaded = document.fonts ? [...document.fonts].filter((f) => f.status === "loaded").length : 0;
            push("ok", `faces ready  ${loaded || "cached"}  display swap complete`);
          },
        },
        {
          label: "RENDER PIPE",
          pct: 28,
          work: async () => {
            push("info", "spinning WebGL context  ·  antialias  ·  high-performance");
            const got = await waitFor(
              () => (readyRef.current ? capsRef.current ?? { pending: true } : null),
              5000,
              abort,
            );
            await sleep(60, abort);
            const live = capsRef.current;
            if (!got) {
              push("warn", "renderer handshake timed out  ·  continuing on fallback");
              return;
            }
            if (live) {
              push("ok", `${live.webgl2 ? "WebGL2" : "WebGL"}  dpr ${live.dpr.toFixed(2)}  maxTex ${live.maxTex}`);
              push("dim", `vendor   ${live.vendor}`);
              push("dim", `device   ${live.renderer}`);
            } else {
              push("ok", "canvas online  ·  caps pending");
            }
          },
        },
        {
          label: "POOL ALLOC",
          pct: 42,
          work: async () => {
            push("info", "reserving instanced hulls");
            await sleep(70, abort);
            push("ok", `player bolts     ${MAX_PBULLETS.toString().padStart(4, " ")}  green tints 9`);
            push("ok", `enemy bolts      ${MAX_EBULLETS.toString().padStart(4, " ")}  red/orange hues`);
            push("ok", `enemy hulls      ${MAX_ENEMIES.toString().padStart(4, " ")}  + flank pods`);
            push("ok", `blast particles  ${MAX_PARTICLES.toString().padStart(4, " ")}  spark only`);
          },
        },
        {
          label: "BOX3D WASM",
          pct: 50,
          work: async () => {
            push("info", "loading Erin Catto Box3D  ·  inline wasm");
            try {
              await initPhysics();
              push(isPhysicsReady() ? "ok" : "warn", isPhysicsReady() ? "Box3D world default gravity  ·  kinematic hull  ·  dynamic wreckage" : "physics not ready");
            } catch (err) {
              push("warn", `box3d failed  ${err instanceof Error ? err.message : "unknown"}  ·  sparks only`);
            }
          },
        },
        {
          label: "PATTERN ROM",
          pct: 55,
          work: async () => {
            push("info", "compiling fire tables");
            await sleep(50, abort);
            push("ok", "aimed  fan  spiral  circle  formation  letters");
            push("ok", "player banks  main / option / bit / blade / home / laser / charge / force / side");
            push("ok", "homing seek  ricochet  charge piercer  twin-stick aim");
          },
        },
        {
          label: "ARCHETYPES",
          pct: 68,
          work: async () => {
            push("info", `mounting ${MODES.length} guns  ·  ${CLASSICS.length} homage frames`);
            await sleep(40, abort);
            for (const pack of ["classic", "new"] as const) {
              const names = MODES.filter((m) => m.pack === pack).map((m) => m.title);
              push("ok", `${pack.padEnd(8, " ")} ${names.join("  ·  ")}`);
            }
            const axes = CLASSICS.reduce(
              (acc, c) => {
                acc[c.axis] = (acc[c.axis] ?? 0) + 1;
                return acc;
              },
              {} as Record<string, number>,
            );
            push(
              "dim",
              `scroll  horiz ${axes.horizontal ?? 0}  vert ${axes.vertical ?? 0}  fixed ${axes.fixed ?? 0}  depth ${axes.depth ?? 0}`,
            );
          },
        },
        {
          label: "CAMPAIGN ROM",
          pct: 80,
          work: async () => {
            const progress = loadProgress();
            push("info", "reading 40-stage campaign");
            await sleep(40, abort);
            for (const id of DIFFS) {
              const act = ACTS[id];
              push(
                "ok",
                `${act.label.padEnd(7, " ")}  lives ${act.lives}  bombs ${act.bombs}  rank ${act.rank.toFixed(2)}  unlocked ${progress[id]}/10`,
              );
            }
            const hi = readHigh();
            push(hi ? "ok" : "dim", `high score  ${hi.toLocaleString()}`);
          },
        },
        {
          label: "CONTROL MATRIX",
          pct: 90,
          work: async () => {
            push("ok", "WASD translate  ·  arrows aim (twin)  ·  Z/Space fire  ·  X secondary  ·  C wipe");
            push("ok", "drag ice rails to resize field  ·  empty drag tilt  ·  wheel zoom");
            const touch = "ontouchstart" in window;
            push(touch ? "ok" : "dim", touch ? "touch stick + fire/bomb pads armed" : "no touch surface  ·  desktop sticks");
          },
        },
        {
          label: "AUDIO GRAPH",
          pct: 96,
          work: async () => {
            push("info", "oscillator graph idle  ·  unlock on first gesture");
            await sleep(40, abort);
            const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            push(AC ? "ok" : "warn", AC ? "Web Audio present  ·  sfx: shoot hit boom hurt word bomb" : "no AudioContext");
          },
        },
        {
          label: "HANGAR DOORS",
          pct: 100,
          work: async () => {
            push("sys", "ALL SYSTEMS NOMINAL");
            push("ok", "playfield  z=0  ·  green player  ·  red/orange hostile  ·  gravity blast");
            push("ok", "ready for launch");
            await sleep(220, abort);
          },
        },
      ];

      for (const step of steps) {
        if (!alive) return;
        if (skip.current) break;
        setPhase(step.label);
        await step.work();
        setPct(step.pct);
        await sleep(skip.current ? 0 : 70, abort);
      }

      if (!alive || gen !== bootGen) return;
      setPhase("READY");
      setPct(100);
      setDone(true);
      await sleep(skip.current ? 60 : 280, abort);
      if (alive && gen === bootGen) onDone();
      } catch (err) {
        push("warn", `boot fault  ${err instanceof Error ? err.message : "unknown"}`);
        setPct(100);
        setDone(true);
        onDone();
      }
    };

    void run();
    return () => {
      alive = false;
    };
    // Caps/canvas are read through refs so the sequence does not restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDone]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <div
      className={`boot-panel pointer-events-auto absolute inset-0 z-40 flex items-center justify-center p-3 sm:p-6 ${
        done ? "boot-panel-out" : ""
      }`}
      data-ui
      onClick={() => {
        skip.current = true;
        unlockAudio();
      }}
    >
      <div className="liquid-glass boot-frame relative w-full max-w-3xl overflow-hidden rounded-[28px] p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[10px] tracking-[0.32em] text-muted uppercase">Combat OS</p>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">BARRAGE</h1>
          </div>
          <div className="text-right">
            <div className="font-display tabular text-4xl font-semibold leading-none text-ice">{pct}%</div>
            <div className="mt-1 font-mono text-[10px] tracking-widest text-muted uppercase">{phase}</div>
          </div>
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-elevated">
          <div className="boot-bar h-full bg-ice" style={{ width: `${pct}%` }} />
        </div>

        <div
          ref={logRef}
          className="boot-log mt-4 max-h-[42vh] overflow-y-auto rounded-[16px] bg-bg/55 px-3 py-3 font-mono text-[11px] leading-relaxed sm:max-h-[46vh] sm:text-xs"
        >
          {lines.map((ln) => (
            <div key={ln.id} className={`boot-line boot-${ln.kind}`}>
              <span className="boot-prefix">{ln.kind === "sys" ? "#" : ln.kind === "warn" ? "!" : ln.kind === "ok" ? "+" : ln.kind === "info" ? ">" : " "}</span>
              {ln.text}
            </div>
          ))}
          {!done && <div className="boot-caret">_</div>}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 font-mono text-[10px] tracking-widest text-subtle uppercase">
          <span>verbose boot  ·  tap or space to skip</span>
          <span className="text-ice">{done ? "doors open" : "loading"}</span>
        </div>
      </div>
    </div>
  );
}
