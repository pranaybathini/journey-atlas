import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useRef } from "react";
import type * as THREE from "three";
import { type CompiledLeg, legT, segmentAt } from "../../core";
import { useJourney } from "../useJourney";
import type { LegPath } from "./legs";
import { ROUTE } from "./three";

type LineHandle = THREE.Object3D & { geometry: THREE.InstancedBufferGeometry };

/** One ghost line per leg for the whole route, and a bright line that draws as the story arrives. */
export function Routes({ paths, c }: { paths: LegPath[]; c: MotionValue<number> }) {
  const journey = useJourney();
  const refs = useRef<(LineHandle | null)[]>([]);
  useFrame(() => {
    const v = c.get();
    paths.forEach((path, i) => {
      const line = refs.current[i];
      if (!line) return;
      const t = legT(journey, i, v);
      line.visible = t > 0.001;
      const index = segmentAt(path.cum, t);
      line.geometry.instanceCount = t >= 1 ? Number.POSITIVE_INFINITY : Math.max(0, index - 1);
    });
  });
  return (
    <>
      {paths.map((path, i) => {
        const length = path.cum[path.cum.length - 1] ?? 1;
        return (
          <group key={`ghost-${legKey(journey.legs[i])}`} position={path.center}>
            <Line
              points={path.local}
              color="#9fe9dc"
              lineWidth={1.25}
              transparent
              opacity={0.22}
              dashed
              dashSize={length / 160}
              gapSize={length / 120}
              depthWrite={false}
              renderOrder={6}
            />
          </group>
        );
      })}
      {paths.map((path, i) => (
        <group key={`leg-${legKey(journey.legs[i])}`} position={path.center}>
          <Line
            ref={(el) => {
              refs.current[i] = el as unknown as LineHandle | null;
            }}
            points={path.local}
            color={ROUTE}
            lineWidth={3.5}
            toneMapped={false}
            dashed={path.dash !== undefined}
            dashSize={path.dash?.[0] ?? 1}
            gapSize={path.dash?.[1] ?? 0}
            renderOrder={7}
          />
        </group>
      ))}
    </>
  );
}

function legKey(leg: CompiledLeg | undefined): string {
  return leg ? `${leg.from}>${leg.to}@${leg.range[0]}` : "";
}
