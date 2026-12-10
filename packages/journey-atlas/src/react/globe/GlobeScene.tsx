import { useThree } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useCallback, useMemo, useState } from "react";
import { SKY, type Theme } from "../theme";
import { useJourney } from "../useJourney";
import { Atmosphere } from "./Atmosphere";
import { Beacons } from "./Beacons";
import { Globe } from "./Globe";
import { buildLegPaths } from "./legs";
import { type LabelMap, Rig } from "./Rig";
import { Routes } from "./Routes";
import { Stars } from "./Stars";
import { StreamLayer } from "./StreamLayer";
import { TerrainPatch } from "./TerrainPatch";
import { surfaceRadius, usablePatches } from "./terrain";
import { useTextures } from "./textures";
import { holesFor } from "./three";
import type { Assets } from "./types";
import { useTerrain } from "./useTerrain";

export type SceneProps = {
  c: MotionValue<number>;
  labels: LabelMap;
  assets: Assets;
  theme: Theme;
  compact?: boolean;
  freeLook?: boolean;
  onReady?: (() => void) | undefined;
};

/** Composition only: loads terrain and textures, builds route geometry once, and lays the layers out. */
export function GlobeScene({
  c,
  labels,
  assets,
  theme,
  compact = false,
  freeLook = false,
  onReady,
}: SceneProps) {
  const journey = useJourney();
  // streamed tiles cover the whole planet, so baked patches are not drawn beside them
  const terrain = useTerrain(assets.tiles ? undefined : assets.terrain);
  const patches = useMemo(
    () => usablePatches(terrain.patches, compact),
    [terrain.patches, compact],
  );
  // chosen once: swapping textures when a window is resized would reload everything
  const maxTexture = useThree((s) => s.gl.capabilities.maxTextureSize);
  const [wide] = useState(() => window.innerWidth >= 768);
  const earthUrl =
    assets.earthTextureLarge && wide && maxTexture >= 8192
      ? assets.earthTextureLarge
      : assets.earthTexture;
  const urls = useMemo(
    () => (terrain.ready ? [earthUrl, ...patches.map((p) => p.image)] : []),
    [terrain.ready, earthUrl, patches],
  );
  const ready = useCallback(() => onReady?.(), [onReady]);
  const tex = useTextures(urls, ready);
  const earth = tex[earthUrl];

  const globeHoles = useMemo(() => holesFor(patches, undefined), [patches]);
  const holes = useMemo(
    () => new Map(patches.map((p) => [p.id, holesFor(patches, p.id)])),
    [patches],
  );
  const paths = useMemo(
    () => buildLegPaths(journey, (lat, lon) => surfaceRadius(patches, lat, lon)),
    [journey, patches],
  );
  const stops = useMemo(() => Object.entries(journey.content.stops), [journey]);

  return (
    <>
      <color attach="background" args={[SKY[theme]]} />
      {theme === "night" && <Stars />}
      {earth && <Globe map={earth} holes={globeHoles} theme={theme} />}
      <Atmosphere />
      {patches.map((p) => {
        const map = tex[p.image];
        return map ? (
          <TerrainPatch
            key={p.id}
            patch={p}
            map={map}
            holes={holes.get(p.id) ?? []}
            theme={theme}
          />
        ) : null;
      })}
      {assets.tiles && <StreamLayer template={assets.tiles} theme={theme} />}
      <Routes paths={paths} c={c} />
      <Beacons stops={stops} patches={patches} />
      <Rig c={c} labels={labels} patches={patches} paths={paths} freeLook={freeLook} />
    </>
  );
}

export default GlobeScene;
