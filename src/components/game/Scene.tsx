import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Grid, Stars } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from "@react-three/postprocessing";
import * as THREE from "three";
import {
  applyPlayEdge,
  bitCount,
  bladeCount,
  enemyHullTint,
  flankSlots,
  optionCount,
  world,
  MAX_PARTICLES,
  type PlayEdge,
} from "@/game/world";
import { ACTS } from "@/game/campaign";
import type { BulletForm } from "@/game/catalog";
import { MAX_WRECKS, wrecks } from "@/game/physics";
import { usesForce } from "@/game/experiment";

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

function instanced(
  ref: RefObject<THREE.InstancedMesh | null>,
  items: {
    alive: boolean;
    x: number;
    y: number;
    z: number;
    vx?: number;
    vy?: number;
    size?: number;
    life?: number;
    maxLife?: number;
    beam?: number;
    r?: number;
    g?: number;
    b?: number;
    rz?: number;
    home?: boolean;
    missile?: boolean;
    grenade?: boolean;
  }[],
  spin = 0,
  kind: "pellet" | "beam" | "glow" | "fx" = "pellet",
) {
  const mesh = ref.current;
  if (!mesh) return;
  let i = 0;
  for (const b of items) {
    if (!b.alive) continue;
    if ((b.missile || b.home) && kind !== "fx") continue;
    if (b.grenade && kind !== "pellet" && kind !== "fx") continue;
    const nativeBeam = (b.beam ?? 0) > 0.05;
    const isBeam = nativeBeam || (world.bulletForm === "laser" && kind !== "fx" && !b.grenade);
    if (kind === "pellet" && !b.grenade && (nativeBeam || world.bulletForm !== "pellet")) continue;
    if ((kind === "beam" || kind === "glow") && !isBeam) continue;
    const fade = b.maxLife ? Math.max(0.15, b.life! / b.maxLife) : 1;
    if (isBeam && kind !== "fx") {
      const len = (b.beam ?? 0) > 0.05 ? b.beam! : 1.9;
      const spd = Math.hypot(b.vx ?? 0, b.vy ?? 0) || 1;
      const dx = (b.vx ?? 0) / spd;
      const dy = (b.vy ?? 0) / spd;
      dummy.position.set(b.x - dx * len * 0.5, b.y - dy * len * 0.5, b.z);
      dummy.rotation.set(0, 0, Math.atan2(dy, dx));
      if (kind === "glow") dummy.scale.set(len * 1.08, (b.size ?? 0.1) * 2.4, (b.size ?? 0.1) * 2.4);
      else dummy.scale.set(len, b.size ?? 0.1, b.size ?? 0.1);
    } else {
      dummy.position.set(b.x, b.y, b.z);
      const s = (b.size ?? 0.2) * fade;
      dummy.scale.setScalar(s);
      dummy.rotation.set(b.rz ?? spin, (b.rz ?? spin) * 0.55, 0);
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (kind === "glow") tint.setRGB((b.r ?? 1) * 0.45, (b.g ?? 1) * 0.7, (b.b ?? 1) * 0.85);
    else if (isBeam) tint.setRGB(Math.min(1, (b.r ?? 1) + 0.35), Math.min(1, (b.g ?? 1) + 0.15), Math.min(1, (b.b ?? 1) + 0.35));
    else tint.setRGB(b.r ?? 1, b.g ?? 1, b.b ?? 1);
    mesh.setColorAt(i, tint);
    i += 1;
  }
  mesh.count = i;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function Playfield({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const k = 1 - Math.exp(-10 * Math.min(dt, 0.05));
    g.current.rotation.x += (world.rotX - g.current.rotation.x) * k;
    g.current.rotation.y += (world.rotY - g.current.rotation.y) * k;
    const shake = world.trauma * world.trauma;
    g.current.position.x = (Math.random() - 0.5) * shake * 0.9;
    g.current.position.y = (Math.random() - 0.5) * shake * 0.9;
  });
  return <group ref={g}>{children}</group>;
}

function PlayerMesh() {
  const hull = useRef<THREE.Mesh>(null);
  const optionRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bitRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bladeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const force = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const p = world.player;
    if (hull.current) {
      hull.current.position.set(p.x, p.y, p.z);
      hull.current.rotation.z = p.bank;
      const ship = world.lab ? world.labCfg.ship : "fighter";
      if (ship === "wide") hull.current.scale.set(1.38, 0.7, 1);
      else if (ship === "needle") hull.current.scale.set(0.7, 1.28, 0.82);
      else if (ship === "core") hull.current.scale.set(0.82, 0.82, 1.2);
      else hull.current.scale.set(1, 1, 1);
      const mat = hull.current.material as THREE.MeshStandardMaterial;
      mat.transparent = true;
      mat.opacity = p.invuln > 0 && Math.sin(world.time * 22) < 0 ? 0.4 : 1;
    }
    const nOpt = optionCount(world);
    optionRefs.current.forEach((m, i) => {
      if (!m) return;
      const o = world.options[i];
      m.visible = i < nOpt && !!o;
      if (o) {
        m.position.set(o.x, o.y, o.z);
        if (world.mode === "megablast") m.scale.set(0.55, 1.35, 0.55);
        else m.scale.set(1, 1, 1);
      }
    });
    const nBit = bitCount(world);
    bitRefs.current.forEach((m, i) => {
      if (!m) return;
      const b = world.bits[i];
      m.visible = i < nBit && !!b;
      if (b) m.position.set(b.x, b.y, b.z);
    });
    const nBlade = bladeCount(world);
    bladeRefs.current.forEach((m, i) => {
      if (!m) return;
      const b = world.blades[i];
      m.visible = i < nBlade && !!b;
      if (b) {
        m.position.set(b.x, b.y, b.z);
        m.rotation.z = world.time * 6 + i;
      }
    });
    if (force.current) {
      force.current.position.set(world.force.x, world.force.y, world.force.z);
      force.current.visible =
        world.mode === "forcecore" || (world.mode === "tilt" && world.maxLoadout) || (world.lab && usesForce(world.labCfg));
      force.current.rotation.z = Math.PI / 2;
      force.current.rotation.x = world.time * 4;
    }
  });
  return (
    <group>
      <mesh ref={hull} castShadow>
        <boxGeometry args={[1.55, 0.72, 0.38]} />
        <meshStandardMaterial
          color="#d7dee8"
          emissive="#6d7c90"
          emissiveIntensity={0.55}
          metalness={0.78}
          roughness={0.22}
          transparent
        />
      </mesh>
      {Array.from({ length: 4 }, (_, i) => (
        <mesh
          key={`o${i}`}
          ref={(el) => {
            optionRefs.current[i] = el;
          }}
          visible={false}
        >
          <boxGeometry args={[0.4, 0.22, 0.4]} />
          <meshStandardMaterial color="#c5d4e2" emissive="#7a90a6" emissiveIntensity={0.8} metalness={0.85} roughness={0.16} />
        </mesh>
      ))}
      {Array.from({ length: 2 }, (_, i) => (
        <mesh
          key={`b${i}`}
          ref={(el) => {
            bitRefs.current[i] = el;
          }}
          visible={false}
        >
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color="#e8e0c8" emissive="#8a7040" emissiveIntensity={0.9} metalness={0.8} roughness={0.18} />
        </mesh>
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh
          key={`bl${i}`}
          ref={(el) => {
            bladeRefs.current[i] = el;
          }}
          visible={false}
        >
          <boxGeometry args={[0.55, 0.12, 0.12]} />
          <meshStandardMaterial color="#e8eef8" emissive="#6a88a8" emissiveIntensity={1.1} metalness={0.88} roughness={0.12} />
        </mesh>
      ))}
      <mesh ref={force}>
        <cylinderGeometry args={[0.3, 0.3, 0.62, 8]} />
        <meshStandardMaterial color="#e8eef5" emissive="#9aa8b8" emissiveIntensity={1.1} metalness={0.9} roughness={0.12} />
      </mesh>
    </group>
  );
}

function Enemies() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    world.enemies.forEach((e, i) => {
      const m = refs.current[i];
      if (!m) return;
      m.visible = e.alive;
      if (!e.alive) return;
      m.position.set(e.x, e.y, e.z);
      m.scale.set(e.sx || e.scale || 1, e.sy || e.scale || 1, Math.min(e.sx, e.sy) || e.scale || 1);
      const mat = m.material as THREE.MeshStandardMaterial;
      const c = enemyHullTint(e.hue);
      if (e.role === "ufo") {
        mat.color.setRGB(0.95, 0.28, 0.22);
        mat.emissive.setRGB(0.55, 0.08, 0.04);
      } else if (e.role === "flag") {
        mat.color.setRGB(1, 0.82, 0.22);
        mat.emissive.setRGB(0.55, 0.32, 0.04);
      } else if (e.role === "red") {
        mat.color.setRGB(0.92, 0.22, 0.18);
        mat.emissive.setRGB(0.5, 0.06, 0.04);
      } else if (e.role === "blue") {
        mat.color.setRGB(0.28, 0.55, 0.95);
        mat.emissive.setRGB(0.08, 0.16, 0.45);
      } else if (e.role === "squid") {
        mat.color.setRGB(0.72, 1, 0.82);
        mat.emissive.setRGB(0.12, 0.4, 0.22);
      } else if (e.role === "crab") {
        mat.color.setRGB(0.95, 0.45, 0.82);
        mat.emissive.setRGB(0.45, 0.08, 0.32);
      } else if (e.role === "octo") {
        mat.color.setRGB(0.45, 0.95, 0.55);
        mat.emissive.setRGB(0.08, 0.38, 0.12);
      } else if (e.boss) {
        mat.color.setRGB(1, 0.55, 0.28);
        mat.emissive.setRGB(0.55, 0.18, 0.04);
      } else if (e.elite) {
        mat.color.setRGB(0.86, 0.22, 0.62);
        mat.emissive.setRGB(0.55, 0.06, 0.38);
      } else {
        mat.color.setRGB(c.r, c.g * 0.55, c.b * 0.55);
        mat.emissive.setRGB(c.r * 0.55, c.g * 0.12, c.b * 0.1);
      }
    });
  });
  return (
    <>
      {world.enemies.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <boxGeometry args={[1.05, 0.72, 0.36]} />
          <meshStandardMaterial
            color="#c9b8b8"
            emissive="#6a4040"
            emissiveIntensity={0.5}
            metalness={0.62}
            roughness={0.34}
          />
        </mesh>
      ))}
    </>
  );
}

function EnemyPods() {
  const ref = useRef<THREE.InstancedMesh>(null);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const horiz = world.classic.axis === "horizontal";
    let i = 0;
    for (const e of world.enemies) {
      if (!e.alive || e.pods <= 0) continue;
      const slots = flankSlots(e.pods, e.x, e.y, horiz ? "y" : "x", 1, 0.92, 0.22);
      for (const s of slots) {
        dummy.position.set(s.x, s.y, 0);
        dummy.scale.setScalar(e.boss ? 0.55 : e.elite ? 0.42 : 0.36);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        tint.setRGB(e.boss ? 1 : e.elite ? 0.92 : 0.85, e.boss ? 0.4 : e.elite ? 0.16 : 0.2, e.boss ? 0.12 : e.elite ? 0.68 : 0.18);
        mesh.setColorAt(i, tint);
        i += 1;
      }
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 160]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#ffffff" metalness={0.7} roughness={0.28} />
    </instancedMesh>
  );
}

function BulletClouds() {
  const pRef = useRef<THREE.InstancedMesh>(null);
  const beamRef = useRef<THREE.InstancedMesh>(null);
  const glowRef = useRef<THREE.InstancedMesh>(null);
  const eRef = useRef<THREE.InstancedMesh>(null);
  const eBeamRef = useRef<THREE.InstancedMesh>(null);
  const eGlowRef = useRef<THREE.InstancedMesh>(null);
  const fxRef = useRef<THREE.InstancedMesh>(null);
  useFrame(() => {
    instanced(pRef, world.pbullets, world.time * 8, "pellet");
    instanced(beamRef, world.pbullets, 0, "beam");
    instanced(glowRef, world.pbullets, 0, "glow");
    instanced(eRef, world.ebullets, world.time * 6, "pellet");
    instanced(eBeamRef, world.ebullets, 0, "beam");
    instanced(eGlowRef, world.ebullets, 0, "glow");
    instanced(fxRef, world.particles, world.time * 10, "fx");
  });
  return (
    <>
      <instancedMesh ref={pRef} args={[undefined, undefined, 160]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={glowRef} args={[undefined, undefined, 160]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} transparent opacity={0.28} />
      </instancedMesh>
      <instancedMesh ref={beamRef} args={[undefined, undefined, 160]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={eRef} args={[undefined, undefined, 420]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={eGlowRef} args={[undefined, undefined, 420]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} transparent opacity={0.26} />
      </instancedMesh>
      <instancedMesh ref={eBeamRef} args={[undefined, undefined, 420]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={fxRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <FormCloud />
      <MissileCloud />
      <WreckCloud />
    </>
  );
}

function WreckCloud() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let i = 0;
    for (const w of wrecks) {
      if (!w.alive) continue;
      dummy.position.set(w.x, w.y, w.z);
      q.set(w.qx, w.qy, w.qz, w.qw);
      dummy.quaternion.copy(q);
      dummy.scale.set(w.hx * 2, w.hy * 2, w.hz * 2);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tint.setRGB(w.r, w.g, w.b);
      mesh.setColorAt(i, tint);
      i += 1;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX_WRECKS]} frustumCulled={false} castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial metalness={0.72} roughness={0.32} />
    </instancedMesh>
  );
}

function orientForm(form: BulletForm, vx: number, vy: number, spin: number) {
  const spd = Math.hypot(vx, vy) || 1;
  const dx = vx / spd;
  const dy = vy / spd;
  const ang = Math.atan2(dy, dx);
  if (form === "rice") dummy.rotation.set(0, 0, ang);
  else if (form === "kunai" || form === "missile" || form === "arrow") dummy.rotation.set(0, 0, ang - Math.PI / 2);
  else if (form === "amulet") dummy.rotation.set(0.15, 0, ang + Math.PI / 4);
  else if (form === "ring") dummy.rotation.set(Math.PI / 2, 0, ang);
  else dummy.rotation.set(spin, spin * 0.7, spin * 0.3);
}

function MissileCloud() {
  const body = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  useFrame(() => {
    const mesh = body.current;
    const g = glow.current;
    if (!mesh) return;
    let i = 0;
    for (const b of world.pbullets) {
      if (!b.alive || !(b.missile || b.home)) continue;
      const spd = Math.hypot(b.vx, b.vy) || 1;
      const ang = Math.atan2(b.vy / spd, b.vx / spd) - Math.PI / 2;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, ang);
      dummy.scale.set(0.55, 1.15, 0.55);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tint.setRGB(b.r, b.g, b.b);
      mesh.setColorAt(i, tint);
      if (g) {
        dummy.position.set(b.x - (b.vx / spd) * 0.42, b.y - (b.vy / spd) * 0.42, b.z);
        dummy.scale.set(0.7, 0.55, 0.7);
        dummy.updateMatrix();
        g.setMatrixAt(i, dummy.matrix);
        tint.setRGB(1, 0.55, 0.12);
        g.setColorAt(i, tint);
      }
      i += 1;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (g) {
      g.count = i;
      g.instanceMatrix.needsUpdate = true;
      if (g.instanceColor) g.instanceColor.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, 160]} frustumCulled={false}>
        <cylinderGeometry args={[0.1, 0.16, 1.15, 6]} />
        <meshStandardMaterial metalness={0.55} roughness={0.28} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={glow} args={[undefined, undefined, 160]} frustumCulled={false}>
        <coneGeometry args={[0.14, 0.42, 6]} />
        <meshBasicMaterial toneMapped={false} transparent opacity={0.85} />
      </instancedMesh>
    </>
  );
}

function FormCloud() {
  const refs = useRef<Partial<Record<BulletForm, THREE.InstancedMesh | null>>>({});
  useFrame(() => {
    const form = world.bulletForm;
    if (form === "pellet" || form === "laser") {
      for (const f of Object.keys(refs.current) as BulletForm[]) {
        const mesh = refs.current[f];
        if (mesh) mesh.count = 0;
      }
      return;
    }
    const mesh = refs.current[form];
    if (!mesh) return;
    let i = 0;
    const spin = world.time * 4;
    const pools = [world.pbullets, world.ebullets];
    for (const pool of pools) {
      for (const b of pool) {
        if (!b.alive || b.beam > 0.05 || b.missile || b.home || b.grenade) continue;
        dummy.position.set(b.x, b.y, b.z);
        orientForm(form, b.vx, b.vy, spin);
        const s = Math.max(0.55, (b.size ?? 0.2) / 0.18);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        tint.setRGB(b.r, b.g, b.b);
        mesh.setColorAt(i, tint);
        i += 1;
      }
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    for (const f of Object.keys(refs.current) as BulletForm[]) {
      if (f !== form && refs.current[f]) refs.current[f]!.count = 0;
    }
  });
  const bind = (id: BulletForm) => (el: THREE.InstancedMesh | null) => {
    refs.current[id] = el;
  };
  return (
    <>
      <instancedMesh ref={bind("rice")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <boxGeometry args={[1.75, 0.36, 0.36]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("kunai")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <coneGeometry args={[0.18, 1.55, 5]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("amulet")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <boxGeometry args={[1.08, 1.08, 0.12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("orb")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <icosahedronGeometry args={[0.42, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("star")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <octahedronGeometry args={[0.5, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("ring")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <torusGeometry args={[0.28, 0.09, 6, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("missile")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <cylinderGeometry args={[0.12, 0.18, 1.7, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bind("arrow")} args={[undefined, undefined, 580]} frustumCulled={false}>
        <coneGeometry args={[0.28, 1.2, 4]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  );
}

function LimitRails() {
  const group = useRef<THREE.Group>(null);
  const hitPlane = useRef<THREE.Mesh>(null);
  const fill = useRef<THREE.Mesh>(null);
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const bottom = useRef<THREE.Mesh>(null);
  const top = useRef<THREE.Mesh>(null);
  const hL = useRef<THREE.Mesh>(null);
  const hR = useRef<THREE.Mesh>(null);
  const hB = useRef<THREE.Mesh>(null);
  const hT = useRef<THREE.Mesh>(null);
  const drag = useRef<{ edge: PlayEdge; offset: number } | null>(null);
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  const localPoint = (clientX: number, clientY: number) => {
    const g = group.current;
    const plane = hitPlane.current;
    if (!g || !plane) return null;
    const rect = gl.domElement.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(plane, false);
    const pt = hits[0]?.point;
    if (!pt) return null;
    return g.worldToLocal(pt.clone());
  };

  const boundOf = (edge: PlayEdge) => {
    if (edge === "minX") return world.play.minX;
    if (edge === "maxX") return world.play.maxX;
    if (edge === "minY") return world.play.minY;
    return world.play.maxY;
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!drag.current) return;
      const p = localPoint(e.clientX, e.clientY);
      if (!p) return;
      const { edge, offset } = drag.current;
      const raw = edge === "minX" || edge === "maxX" ? p.x : p.y;
      applyPlayEdge(world, edge, raw + offset);
    };
    const up = () => {
      drag.current = null;
      world.limitDrag = false;
      document.body.style.cursor = "";
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [camera, gl]);

  const grab = (edge: PlayEdge) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    const p = localPoint(e.nativeEvent.clientX, e.nativeEvent.clientY);
    const axis = p ? (edge === "minX" || edge === "maxX" ? p.x : p.y) : boundOf(edge);
    drag.current = { edge, offset: boundOf(edge) - axis };
    world.limitDrag = true;
    world.mouseDrag = false;
    document.body.style.cursor = edge === "minX" || edge === "maxX" ? "ew-resize" : "ns-resize";
  };

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.visible = world.running || world.over || world.cleared;
    const { minX, maxX, minY, maxY } = world.play;
    const w = Math.max(0.2, maxX - minX);
    const h = Math.max(0.2, maxY - minY);
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    if (fill.current) {
      fill.current.position.set(cx, cy, -0.04);
      fill.current.scale.set(w, h, 1);
    }
    const hot = world.limitDrag;
    const setRail = (mesh: THREE.Mesh | null, x: number, y: number, sx: number, sy: number) => {
      if (!mesh) return;
      mesh.position.set(x, y, 0.02);
      mesh.scale.set(sx, sy, 0.12);
    };
    setRail(left.current, minX, cy, hot ? 0.42 : 0.32, h);
    setRail(right.current, maxX, cy, hot ? 0.42 : 0.32, h);
    setRail(bottom.current, cx, minY, w, hot ? 0.42 : 0.32);
    setRail(top.current, cx, maxY, w, hot ? 0.42 : 0.32);
    const setH = (mesh: THREE.Mesh | null, x: number, y: number) => {
      if (!mesh) return;
      mesh.position.set(x, y, 0.06);
    };
    setH(hL.current, minX, cy);
    setH(hR.current, maxX, cy);
    setH(hB.current, cx, minY);
    setH(hT.current, cx, maxY);
  });

  const railMat = {
    color: "#c9d6e4",
    emissive: "#7d93aa",
    emissiveIntensity: 0.85,
    metalness: 0.72,
    roughness: 0.22,
    transparent: true,
    opacity: 0.82,
  } as const;
  const handleMat = {
    color: "#e8eef6",
    emissive: "#9aafc4",
    emissiveIntensity: 1.15,
    metalness: 0.85,
    roughness: 0.16,
  } as const;

  return (
    <group ref={group}>
      <mesh ref={hitPlane} frustumCulled={false} renderOrder={-2}>
        <planeGeometry args={[200, 200]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={fill} raycast={() => {}}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#8aa0b8" transparent opacity={0.045} depthWrite={false} />
      </mesh>
      <mesh
        ref={left}
        onPointerDown={grab("minX")}
        onPointerOver={() => (document.body.style.cursor = "ew-resize")}
        onPointerOut={() => !world.limitDrag && (document.body.style.cursor = "")}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...railMat} />
      </mesh>
      <mesh
        ref={right}
        onPointerDown={grab("maxX")}
        onPointerOver={() => (document.body.style.cursor = "ew-resize")}
        onPointerOut={() => !world.limitDrag && (document.body.style.cursor = "")}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...railMat} />
      </mesh>
      <mesh
        ref={bottom}
        onPointerDown={grab("minY")}
        onPointerOver={() => (document.body.style.cursor = "ns-resize")}
        onPointerOut={() => !world.limitDrag && (document.body.style.cursor = "")}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...railMat} />
      </mesh>
      <mesh
        ref={top}
        onPointerDown={grab("maxY")}
        onPointerOver={() => (document.body.style.cursor = "ns-resize")}
        onPointerOut={() => !world.limitDrag && (document.body.style.cursor = "")}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...railMat} />
      </mesh>
      <mesh ref={hL} onPointerDown={grab("minX")}>
        <boxGeometry args={[0.95, 0.95, 0.95]} />
        <meshStandardMaterial {...handleMat} />
      </mesh>
      <mesh ref={hR} onPointerDown={grab("maxX")}>
        <boxGeometry args={[0.95, 0.95, 0.95]} />
        <meshStandardMaterial {...handleMat} />
      </mesh>
      <mesh ref={hB} onPointerDown={grab("minY")}>
        <boxGeometry args={[0.95, 0.95, 0.95]} />
        <meshStandardMaterial {...handleMat} />
      </mesh>
      <mesh ref={hT} onPointerDown={grab("maxY")}>
        <boxGeometry args={[0.95, 0.95, 0.95]} />
        <meshStandardMaterial {...handleMat} />
      </mesh>
    </group>
  );
}

function CameraRig() {
  useFrame(({ camera }) => {
    camera.position.set(0, 0.15, world.camDist);
    camera.lookAt(0, 0, 0);
    camera.far = Math.max(120, world.camDist + 80);
    camera.updateProjectionMatrix();
  });
  return null;
}

export function Scene() {
  const tintLight = useRef<THREE.PointLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  useFrame(() => {
    if (tintLight.current) {
      tintLight.current.color.set(ACTS[world.diff].tint);
      tintLight.current.intensity = 1.25 + world.bombFlash * 8;
    }
    if (amb.current) amb.current.intensity = 0.4 + world.bombFlash * 1.1;
  });
  return (
    <>
      <color attach="background" args={["#08090c"]} />
      <fog attach="fog" args={["#08090c", 36, 110]} />
      <ambientLight ref={amb} intensity={0.4} />
      <directionalLight position={[6, 10, 14]} intensity={1.05} color="#d5deea" />
      <pointLight ref={tintLight} position={[0, 2, 16]} intensity={1.25} color="#c5d4e4" distance={50} />
      <Stars radius={90} depth={50} count={1800} factor={3.2} saturation={0.15} fade speed={0.45} />
      <CameraRig />
      <Playfield>
        <Grid
          args={[80, 40]}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          cellSize={1.4}
          cellThickness={0.6}
          cellColor="#1c2430"
          sectionSize={5.6}
          sectionThickness={1}
          sectionColor="#2a3544"
          fadeDistance={70}
          infiniteGrid
        />
        <LimitRails />
        <PlayerMesh />
        <Enemies />
        <EnemyPods />
        <BulletClouds />
      </Playfield>
      <EffectComposer multisampling={2}>
        <Bloom intensity={0.72} luminanceThreshold={0.38} luminanceSmoothing={0.7} mipmapBlur />
        <ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0007)} />
        <Vignette offset={0.28} darkness={0.52} />
      </EffectComposer>
    </>
  );
}
