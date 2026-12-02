"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

function gearShape(teeth: number, outer: number, inner: number, hole: number) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [
      [inner, a],
      [outer, a + step * 0.16],
      [outer, a + step * 0.4],
      [inner, a + step * 0.56],
    ];
    pts.forEach(([r, ang], j) => {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && j === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  if (hole > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  return shape;
}

function Gear({
  teeth,
  radius,
  depth,
  color,
  speed,
  position,
  hole = 0.18,
  metalness = 0.7,
}: {
  teeth: number;
  radius: number;
  depth: number;
  color: string;
  speed: number;
  position: [number, number, number];
  hole?: number;
  metalness?: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(gearShape(teeth, radius, radius * 0.84, hole * radius), {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 32,
    });
    g.center();
    return g;
  }, [teeth, radius, depth, hole]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * speed;
  });
  return (
    <mesh ref={ref} geometry={geometry} position={position} castShadow>
      <meshStandardMaterial color={color} metalness={metalness} roughness={0.28} envMapIntensity={1} />
    </mesh>
  );
}

function LogoHub({ url, depth }: { url: string; depth: number }) {
  // Moyeu : disque blanc portant le logo TDM (texture carrée dédiée)
  // Texture créée et configurée au même endroit (chargement asynchrone géré par Three.js)
  const texture = useMemo(() => {
    const t = new THREE.TextureLoader().load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [url]);
  return (
    <mesh position={[0, 0, depth / 2 + 0.07]}>
      <circleGeometry args={[0.78, 64]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

function Scene({ logoUrl }: { logoUrl: string }) {
  const group = useRef<THREE.Group>(null);
  const mainSpeed = 0.35;
  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.getElapsedTime();
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, state.pointer.x * 0.45 + Math.sin(t * 0.4) * 0.12, 0.05);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -state.pointer.y * 0.3 + 0.12, 0.05);
    group.current.position.y = Math.sin(t * 0.8) * 0.08;
  });
  // Rapports de vitesse cohérents avec le nombre de dents (engrenage réaliste)
  return (
    <group ref={group}>
      <group>
        <Gear teeth={16} radius={1.3} depth={0.35} color="#dfe6f2" speed={mainSpeed} position={[0, 0, 0]} hole={0} metalness={0.55} />
        <LogoHub url={logoUrl} depth={0.35} />
      </group>
      <Gear teeth={10} radius={0.82} depth={0.3} color="#f2b705" speed={-mainSpeed * 1.6} position={[1.93, 0.98, -0.12]} metalness={0.35} />
      <Gear teeth={8} radius={0.62} depth={0.26} color="#7fb2e5" speed={-mainSpeed * 2} position={[-1.5, -1.3, -0.2]} metalness={0.45} />
    </group>
  );
}

/** Engrenage 3D animé (page d'accueil / connexion). Suit légèrement le pointeur. */
export default function Gear3D({ color = "#1f3f84", logoUrl = "/logo-hub.png" }: { color?: string; logoUrl?: string }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 6.2], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      aria-hidden
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 5, 6]} intensity={2.4} />
      <directionalLight position={[-5, -2, 3]} intensity={0.9} color="#a5b4fc" />
      <pointLight position={[0, 0, 3]} intensity={10} distance={8} color="#9cc4ff" />
      <pointLight position={[-3, 2, 2]} intensity={6} distance={9} color={color} />
      <hemisphereLight args={["#ffffff", "#1e293b", 0.6]} />
      <Scene logoUrl={logoUrl} />
    </Canvas>
  );
}
