import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { invMercY, mercY } from "../../core";
import { terrainFragment, terrainVertex } from "./shaders";
import { EXAG, type Patch } from "./terrain";
import { HAZE, R, SUN, dir } from "./three";

/**
 * Detail layers fade out from 500 km up: at country scale the finer tiles read as hazy
 * rectangles over the base layer, and their detail is sub-pixel anyway.
 */
function detailFade(level: number, alt: number) {
  return level === 0 ? 1 : 1 - THREE.MathUtils.smoothstep(alt, 500, 1100);
}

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
}: { patch: Patch; map: THREE.Texture; holes: THREE.Vector4[] }) {
  const { geometry, center } = useMemo(() => buildPatch(patch), [patch]);
  const { mat, hazeDist, fade, holeCount } = useMemo(() => {
    const hazeDist = { value: 400 };
    const fade = { value: 1 };
    const holeCount = { value: holes.length };
    const mat = new THREE.ShaderMaterial({
      vertexShader: terrainVertex,
      fragmentShader: terrainFragment,
      transparent: true,
      uniforms: {
        map: { value: map },
        holes: { value: [0, 1, 2, 3].map((i) => holes[i] ?? new THREE.Vector4()) },
        holeCount,
        edge: { value: patch.edge },
        sun: { value: SUN },
        haze: { value: HAZE },
        hazeDist,
        fade,
      },
    });
    return { mat, hazeDist, fade, holeCount };
  }, [map, holes, patch.edge]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ camera }) => {
    // haze scales with how high we are, so close-ups stay crisp and the region looks deep
    const alt = Math.max(1, camera.position.length() - R);
    hazeDist.value = alt * 14 + 20;
    fade.value = detailFade(patch.level, alt);
    // only cut holes once the finer layer fully covers them, or the fade shows the globe through
    holeCount.value = detailFade(patch.level + 1, alt) > 0.999 ? holes.length : 0;
  });
  return (
    <mesh geometry={geometry} material={mat} position={center} renderOrder={1 + patch.level} />
  );
}
