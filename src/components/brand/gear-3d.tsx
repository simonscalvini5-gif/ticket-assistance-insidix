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

/** Engrenage en fil de fer (arêtes seules), façon plan technique. */
function WireGear({
  teeth,
  radius,
  depth,
  color,
  opacity,
  speed,
  position,
  hole = 0.22,
}: {
  teeth: number;
  radius: number;
  depth: number;
  color: string;
  opacity: number;
  speed: number;
  position: [number, number, number];
  hole?: number;
}) {
  const ref = useRef<THREE.LineSegments>(null);
  const geometry = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(gearShape(teeth, radius, radius * 0.84, hole * radius), {
      depth,
      bevelEnabled: false,
      curveSegments: 48,
    });
    g.center();
    const edges = new THREE.EdgesGeometry(g, 20);
    g.dispose();
    return edges;
  }, [teeth, radius, depth, hole]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * speed;
  });
  return (
    <lineSegments ref={ref} geometry={geometry} position={position}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  );
}

/** Cercles de cote autour de l'engrenage principal. */
function Rings() {
  const ring = useMemo(() => {
    const pts = new THREE.EllipseCurve(0, 0, 1.75, 1.75, 0, Math.PI * 2).getPoints(128);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineDashedMaterial({ color: "#9fb3d9", transparent: true, opacity: 0.3, dashSize: 0.06, gapSize: 0.05 }),
    );
    line.computeLineDistances();
    line.position.z = -0.3;
    return line;
  }, []);
  return <primitive object={ring} />;
}

function Scene() {
  const group = useRef<THREE.Group>(null);
  const mainSpeed = 0.28;
  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.getElapsedTime();
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, state.pointer.x * 0.35 + Math.sin(t * 0.3) * 0.1 - 0.25, 0.04);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -state.pointer.y * 0.25 + 0.2, 0.04);
  });
  // Rapports de vitesse cohérents avec le nombre de dents
  return (
    <group ref={group}>
      <WireGear teeth={18} radius={1.3} depth={0.34} color="#c3d1f3" opacity={0.85} speed={mainSpeed} position={[0, 0, 0]} />
      <WireGear teeth={10} radius={0.74} depth={0.28} color="#f2b705" opacity={0.95} speed={(-mainSpeed * 18) / 10} position={[1.92, 0.9, 0]} />
      <WireGear teeth={8} radius={0.58} depth={0.24} color="#7f97c9" opacity={0.6} speed={(-mainSpeed * 18) / 8} position={[-1.68, -1.0, 0]} />
      <Rings />
    </group>
  );
}

/** Engrenages filaires animés (page de connexion). Suivent légèrement le pointeur. */
export default function Gear3D() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 6.4], fov: 40 }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} aria-hidden>
      <Scene />
    </Canvas>
  );
}
