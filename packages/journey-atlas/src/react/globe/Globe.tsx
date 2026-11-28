import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { globeFragment, globeVertex } from "./shaders";
import { R, SUN } from "./three";

/** The earth sphere. `holes` are lon/lat rectangles (up to four) that finer terrain draws instead. */
export function Globe({ map, holes }: { map: THREE.Texture; holes: THREE.Vector4[] }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: globeVertex,
        fragmentShader: globeFragment,
        uniforms: {
          map: { value: map },
          sun: { value: SUN },
          holes: { value: [0, 1, 2, 3].map((i) => holes[i] ?? new THREE.Vector4()) },
          holeCount: { value: holes.length },
        },
      }),
    [map, holes],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} renderOrder={0}>
      <sphereGeometry args={[R, 160, 80]} />
    </mesh>
  );
}
