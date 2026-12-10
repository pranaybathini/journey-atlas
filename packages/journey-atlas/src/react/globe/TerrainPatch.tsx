import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { invMercY, mercY } from "../../core";
import type { Theme } from "../theme";
import { terrainFragment, terrainVertex } from "./shaders";
import { detailFade, EXAG, type Patch } from "./terrain";
import { dir, HAZE, HAZE_DAY, R, SUN } from "./three";

function buildPatch(p: Patch) {
  const n = p.n;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  const ll = new Float32Array(n * n * 2);
  const center = dir((p.north + p.south) / 2, (p.west + p.east) / 2).multiplyScalar(R);
  const my0 = mercY(p.north);
  const my1 = mercY(p.south);
  const v = new THREE.Vector3();
  for (let j = 0; j < n; j++) {
    const lat = invMercY(my0 + ((my1 - my0) * j) / (n - 1));
    for (let i = 0; i < n; i++) {
      const lon = p.west + ((p.east - p.west) * i) / (n - 1);
      const k = j * n + i;
      const h = ((p.grid[k] ?? 0) * EXAG) / 1000 + p.lift;
      dir(lat, lon, v)
        .multiplyScalar(R + h)
        .sub(center);
      pos.set([v.x, v.y, v.z], k * 3);
      uv.set([i / (n - 1), 1 - j / (n - 1)], k * 2);
      ll.set([lon, lat], k * 2);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("aLonLat", new THREE.BufferAttribute(ll, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geometry: g, center };
}

export function TerrainPatch({
  patch,
  map,
  holes,
  theme,
  streamBias,
}: {
  patch: Patch;
  map: THREE.Texture;
  holes: THREE.Vector4[];
  theme: Theme;
  /**
   * Set for imagery streamed in while the page runs: it fades in when it arrives, never writes
   * depth (so layers blend by draw order), and is pulled toward the camera by `bias` so it wins
   * over the bare globe underneath it at any distance.
   */
  streamBias?: number;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const born = useMemo(() => performance.now(), []);
  const { geometry, center } = useMemo(() => buildPatch(patch), [patch]);
  const { mat, hazeDist, fade, holeCount } = useMemo(() => {
    const hazeDist = { value: 400 };
    const fade = { value: 1 };
    const holeCount = { value: holes.length };
    const mat = new THREE.ShaderMaterial({
      vertexShader: terrainVertex,
      fragmentShader: terrainFragment,
      transparent: true,
      depthWrite: streamBias === undefined,
      polygonOffset: streamBias !== undefined,
      polygonOffsetFactor: -(streamBias ?? 0),
      polygonOffsetUnits: -(streamBias ?? 0),
      uniforms: {
        map: { value: map },
        holes: { value: Array.from({ length: 8 }, (_, i) => holes[i] ?? new THREE.Vector4()) },
        holeCount,
        edge: { value: patch.edge },
        sun: { value: SUN },
        day: { value: theme === "day" ? 1 : 0 },
        haze: { value: theme === "day" ? HAZE_DAY : HAZE },
        hazeDist,
        fade,
      },
    });
    return { mat, hazeDist, fade, holeCount };
  }, [map, holes, patch.edge, theme, streamBias]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ camera }) => {
    // haze scales with how high we are, so close-ups stay crisp and the region looks deep
    const alt = Math.max(1, camera.position.length() - R);
    hazeDist.value = alt * 14 + 20;
    if (streamBias !== undefined) {
      const t = Math.min(1, (performance.now() - born) / 450);
      fade.value = t * t * (3 - 2 * t);
      if (t < 1) invalidate();
    } else fade.value = detailFade(patch.level, alt);
    // only cut holes once the finer layer fully covers them, or the fade shows the globe through
    holeCount.value = detailFade(patch.level + 1, alt) > 0.999 ? holes.length : 0;
  });
  return (
    <mesh geometry={geometry} material={mat} position={center} renderOrder={1 + patch.level} />
  );
}
