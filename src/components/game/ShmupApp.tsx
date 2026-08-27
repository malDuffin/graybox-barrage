import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { CLASSICS, type ModeId } from "@/game/catalog";
import { labClassic, labMode } from "@/game/experiment";
import { installInput } from "@/game/input";
import { tick } from "@/game/sim";
import { readHigh, resetRun, world } from "@/game/world";
import { initPhysics } from "@/game/physics";
import { BootPanel, type GlCaps } from "./BootPanel";
import { Overlay } from "./Overlay";
import { Scene } from "./Scene";

function SimClock({ onTick }: { onTick: () => void }) {
  useFrame((_, delta) => {
    tick(world, delta);
    if (world.running || world.over || world.cleared) onTick();
  });
  return null;
}

export function ShmupApp() {
  const wrap = useRef<HTMLDivElement>(null);
  const [, setN] = useState(0);
  const bump = () => setN((n) => (n + 1) % 100000);
  const [booting, setBooting] = useState(true);
  const [canvasReady, setCanvasReady] = useState(false);
  const [caps, setCaps] = useState<GlCaps | null>(null);
  const finishBoot = useCallback(() => setBooting(false), []);

  useEffect(() => {
    world.high = readHigh();
    void initPhysics();
    const el = wrap.current;
    if (!el) return;
    return installInput(el);
  }, []);

  const start = (mode: ModeId, classicId?: string) => {
    if (classicId === "experiment") {
      const classic = labClassic(world.labCfg);
      resetRun(world, labMode(world.labCfg), classic);
    } else {
      const classic = classicId ? CLASSICS.find((c) => c.id === classicId) : undefined;
      world.lab = false;
      resetRun(world, mode, classic);
    }
    wrap.current?.focus();
    bump();
  };

  return (
    <div
      ref={wrap}
      tabIndex={0}
      className="relative h-dvh w-full overflow-hidden bg-bg select-none outline-none"
      style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        className="absolute inset-0"
        dpr={[1, 1.6]}
        gl={{ antialias: true, powerPreference: "high-performance", toneMappingExposure: 1.08 }}
        camera={{ position: [0, 0.2, 52], fov: 48, near: 0.1, far: 160 }}
        onCreated={({ gl }) => {
          gl.setClearColor("#08090c");
          const ctx = gl.getContext();
          const info = ctx.getExtension("WEBGL_debug_renderer_info");
          setCaps({
            vendor: info ? String(ctx.getParameter(info.UNMASKED_VENDOR_WEBGL) || "gpu") : String(ctx.getParameter(ctx.VENDOR) || "gpu"),
            renderer: info
              ? String(ctx.getParameter(info.UNMASKED_RENDERER_WEBGL) || "adapter")
              : String(ctx.getParameter(ctx.RENDERER) || "adapter"),
            maxTex: Number(ctx.getParameter(ctx.MAX_TEXTURE_SIZE) || 0),
            dpr: gl.getPixelRatio(),
            webgl2: ctx instanceof WebGL2RenderingContext,
          });
          setCanvasReady(true);
        }}
      >
        <SimClock onTick={bump} />
        <Scene />
      </Canvas>
      <Overlay tick={world.time} onStart={start} refresh={bump} />
      {booting && <BootPanel onDone={finishBoot} caps={caps} canvasReady={canvasReady} />}
    </div>
  );
}
