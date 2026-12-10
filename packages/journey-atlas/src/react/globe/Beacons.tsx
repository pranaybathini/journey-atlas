import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Stop } from "../../core";
import { beamFragment, beamVertex } from "./shaders";
import { type Patch, surfaceRadius } from "./terrain";
import { dir, R, ROUTE } from "./three";

/** A light beam standing on each stop, a constant size on screen from village scale to the whole region. */
export function Beacons({
  stops,
  patches,
}: {
  stops: readonly (readonly [string, Stop])[];
  patches: readonly Patch[];
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: { color: { value: ROUTE }, strength: { value: 0.45 } },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = useMemo(
    () => new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0),
    [],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  const anchors = useMemo(
    () =>
      stops.map(([id, s]) => {
        const up = dir(s.lat, s.lon);
        return {
          id,
          position: up.clone().multiplyScalar(surfaceRadius(patches, s.lat, s.lon)),
          quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up),
        };
      }),
    [stops, patches],
  );
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    const near = 1 - THREE.MathUtils.smoothstep(camera.position.length() - R, 7000, 11000);
    group.current?.children.forEach((child, i) => {
      const a = anchors[i];
      if (!a) return;
      const d = camera.position.distanceTo(a.position);
      child.visible = near > 0.01;
      child.scale.set(d * 0.0014, d * 0.06 * near, d * 0.0014);
    });
  });
  return (
    <group ref={group}>
      {anchors.map((a) => (
        <mesh
          key={a.id}
          geometry={geo}
          material={mat}
          position={a.position}
          quaternion={a.quaternion}
          renderOrder={8}
        />
      ))}
    </group>
  );
}
