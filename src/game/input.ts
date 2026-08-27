import { CAM_DEFAULT, clampCam, backToHangar, frameCamera, world } from "./world";

export type ControlsProbe = {
  getX: () => number;
  getY: () => number;
  getSpeed: () => number;
  setKeys: (codes: string[]) => void;
};

declare global {
  interface Window {
    __controlsTest?: ControlsProbe;
  }
}

export function nudgeZoom(delta: number) {
  world.camDist = clampCam(world.camDist + delta);
}

function isField(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable;
}

function isGameKey(code: string) {
  return (
    code === "Space" ||
    code.startsWith("Arrow") ||
    code === "KeyW" ||
    code === "KeyA" ||
    code === "KeyS" ||
    code === "KeyD" ||
    code === "KeyZ" ||
    code === "KeyX" ||
    code === "KeyC" ||
    code === "KeyJ" ||
    code === "KeyK" ||
    code === "KeyP" ||
    code === "Escape"
  );
}

function releaseFocus() {
  const el = document.activeElement;
  if (el instanceof HTMLElement && el !== document.body) el.blur();
  world.paused = false;
}

export function installInput(el: HTMLElement) {
  const onKey = (e: KeyboardEvent, down: boolean) => {
    if (isField(e.target)) {
      if (down && isGameKey(e.code) && world.running) {
        e.preventDefault();
        releaseFocus();
      } else {
        return;
      }
    }
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (down) world.keys.add(e.code);
    else world.keys.delete(e.code);
    if (down && e.code === "KeyP") world.paused = !world.paused;
    if (down && e.code === "Escape") {
      backToHangar(world);
    }
    if (down && e.code === "KeyR") {
      frameCamera(world);
      world.camDist = CAM_DEFAULT;
    }
    if (down && (e.code === "Equal" || e.code === "NumpadAdd" || e.code === "BracketRight")) {
      nudgeZoom(-4);
    }
    if (down && (e.code === "Minus" || e.code === "NumpadSubtract" || e.code === "BracketLeft")) {
      nudgeZoom(4);
    }
    if (down && e.code === "Digit0") world.camDist = CAM_DEFAULT;
  };
  const kd = (e: KeyboardEvent) => onKey(e, true);
  const ku = (e: KeyboardEvent) => onKey(e, false);
  const blur = () => world.keys.clear();

  const blockSelect = (e: Event) => {
    e.preventDefault();
  };
  const blockContext = (e: Event) => {
    e.preventDefault();
  };

  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);
  window.addEventListener("blur", blur);
  window.addEventListener("contextmenu", blockContext);
  window.addEventListener("selectstart", blockSelect);
  window.addEventListener("gesturestart", blockSelect);

  const md = (e: PointerEvent) => {
    if (world.limitDrag) return;
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    releaseFocus();
    world.mouseDrag = true;
    world.lastMx = e.clientX;
    world.lastMy = e.clientY;
  };
  const mu = () => {
    world.mouseDrag = false;
    world.limitDrag = false;
  };
  const mm = (e: PointerEvent) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -((e.clientY / window.innerHeight) * 2 - 1);
    world.aimX = nx;
    world.aimY = ny;
    if (world.limitDrag || !world.mouseDrag) return;
    world.rotY += (e.clientX - world.lastMx) * 0.005;
    world.rotX += (e.clientY - world.lastMy) * 0.005;
    world.rotX = Math.max(-0.95, Math.min(0.95, world.rotX));
    world.lastMx = e.clientX;
    world.lastMy = e.clientY;
  };
  const wheel = (e: WheelEvent) => {
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    e.preventDefault();
    nudgeZoom(e.deltaY * 0.035);
  };
  el.addEventListener("pointerdown", md);
  window.addEventListener("pointerup", mu);
  window.addEventListener("pointermove", mm);
  el.addEventListener("wheel", wheel, { passive: false });

  let pinch0 = 0;
  const pinchDist = (ev: TouchEvent) => {
    const a = ev.touches[0];
    const b = ev.touches[1];
    if (!a || !b) return 0;
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  const ts = (ev: TouchEvent) => {
    if (ev.touches.length === 2) pinch0 = pinchDist(ev);
  };
  const tm = (ev: TouchEvent) => {
    if (ev.touches.length !== 2 || !pinch0) return;
    const d = pinchDist(ev);
    nudgeZoom((pinch0 - d) * 0.06);
    pinch0 = d;
  };
  el.addEventListener("touchstart", ts, { passive: true });
  el.addEventListener("touchmove", tm, { passive: true });

  window.__controlsTest = {
    getX: () => world.player.x,
    getY: () => world.player.y,
    getSpeed: () => Math.hypot(world.touchMx, world.touchMy),
    setKeys: (codes) => {
      world.keys.clear();
      for (const c of codes) world.keys.add(c);
    },
  };

  return () => {
    window.removeEventListener("keydown", kd);
    window.removeEventListener("keyup", ku);
    window.removeEventListener("blur", blur);
    window.removeEventListener("contextmenu", blockContext);
    window.removeEventListener("selectstart", blockSelect);
    window.removeEventListener("gesturestart", blockSelect);
    el.removeEventListener("pointerdown", md);
    window.removeEventListener("pointerup", mu);
    window.removeEventListener("pointermove", mm);
    el.removeEventListener("wheel", wheel);
    el.removeEventListener("touchstart", ts);
    el.removeEventListener("touchmove", tm);
  };
}

export function moveAxes() {
  const k = world.keys;
  let x = world.touchMx;
  let y = world.touchMy;
  if (k.has("KeyA")) x -= 1;
  if (k.has("KeyD")) x += 1;
  if (k.has("KeyW")) y += 1;
  if (k.has("KeyS")) y -= 1;
  const dual = world.mode === "twin";
  if (!dual) {
    if (k.has("ArrowLeft")) x -= 1;
    if (k.has("ArrowRight")) x += 1;
    if (k.has("ArrowUp")) y += 1;
    if (k.has("ArrowDown")) y -= 1;
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

/** Right stick on desktop: arrow keys. Falls back to pointer when no arrows. */
export function aimAxes() {
  const k = world.keys;
  let x = 0;
  let y = 0;
  if (k.has("ArrowLeft")) x -= 1;
  if (k.has("ArrowRight")) x += 1;
  if (k.has("ArrowUp")) y += 1;
  if (k.has("ArrowDown")) y -= 1;
  const len = Math.hypot(x, y);
  if (len > 0.01) {
    return { x: x / len, y: y / len, keyed: true };
  }
  let ax = world.aimX;
  let ay = world.aimY;
  const plen = Math.hypot(ax, ay);
  if (plen < 0.08) return { x: 0, y: 1, keyed: false };
  return { x: ax / plen, y: ay / plen, keyed: false };
}

export function wantsFire() {
  if (world.mode === "twin" && aimAxes().keyed) return true;
  return (
    world.touchFire ||
    world.keys.has("Space") ||
    world.keys.has("KeyZ") ||
    world.keys.has("KeyJ")
  );
}

export function consumeSecondary(): boolean {
  if (world.touchSecondary) {
    world.touchSecondary = false;
    return true;
  }
  if (world.keys.has("KeyX") || world.keys.has("KeyK")) {
    world.keys.delete("KeyX");
    world.keys.delete("KeyK");
    return true;
  }
  return false;
}

export function consumeWipe(): boolean {
  if (world.touchBomb) {
    world.touchBomb = false;
    return true;
  }
  if (world.keys.has("KeyC")) {
    world.keys.delete("KeyC");
    return true;
  }
  return false;
}
