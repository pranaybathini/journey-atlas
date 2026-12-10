import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Theme } from "../theme";
import { globeFragment, globeVertex } from "./shaders";
import { detailFade } from "./terrain";
import { R, SUN } from "./three";

/** The earth sphere. `holes` are lon/lat rectangles (up to eight) that finer terrain draws instead. */
export function Globe({
  map,
  holes,
  theme,
}: {
  map: THREE.Texture;
  holes: THREE.Vector4[];
  theme: Theme;
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: globeVertex,
        fragmentShader: globeFragment,
        uniforms: {
          map: { value: map },
          sun: { value: SUN },
          day: { value: theme === "day" ? 1 : 0 },
          holes: { value: Array.from({ length: 8 }, (_, i) => holes[i] ?? new THREE.Vector4()) },
          holeCount: { value: holes.length },
        },
      }),
    [map, holes, theme],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  // the globe is cut away under a patch only while that patch is fully drawn over the hole
  useFrame(({ camera }) => {
    const count = mat.uniforms.holeCount;
    if (count) count.value = detailFade(0, camera.position.length() - R) > 0.999 ? holes.length : 0;
  });
  return (
    <mesh material={mat} renderOrder={0}>
      <sphereGeometry args={[R, 160, 80]} />
    </mesh>
  );
}
