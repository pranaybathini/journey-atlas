import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { atmosphereFragment, globeVertex } from "./shaders";
import { R } from "./three";

export function Atmosphere() {
  const strength = useMemo(() => ({ value: 1 }), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: globeVertex,
        fragmentShader: atmosphereFragment,
        uniforms: { strength },
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [strength],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ camera }) => {
    const alt = camera.position.length() - R;
    // only a glow from space; down low it would wash the whole frame
    strength.value = THREE.MathUtils.smoothstep(alt, 400, 3000) * 0.55;
  });
  return (
    <mesh material={mat} renderOrder={5}>
      <sphereGeometry args={[R * 1.012, 128, 64]} />
    </mesh>
  );
}
