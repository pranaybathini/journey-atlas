import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export function Stars() {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 2400;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    // deterministic scatter so the sky does not change between visits
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(th), u, s * Math.sin(th)], i * 3);
      const b = 0.35 + rnd() * 0.65;
      col.set([b * 0.9, b * 0.95, b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ camera }) => {
    const p = ref.current;
    if (!p) return;
    p.position.copy(camera.position);
    p.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.9);
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} renderOrder={-10}>
      <pointsMaterial
        size={1.6}
        sizeAttenuation={false}
        vertexColors
        depthWrite={false}
        transparent
        opacity={0.9}
      />
    </points>
  );
}
