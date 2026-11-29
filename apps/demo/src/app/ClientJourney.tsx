"use client";

import { Journey } from "journey-atlas/react";
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";
import { useMemo } from "react";

const flatEarth = {
  earthTexture: "/journey/earth.webp",
  earthTextureLarge: "/journey/earth-8k.webp",
  attribution: "Imagery: NASA Earth Observatory.",
};
const detailed = {
  ...flatEarth,
  terrain: "/journey/terrain.json",
  attribution:
    "NASA Earth Observatory. EOxCloudless cloudless.eox.at by EOX (modified Copernicus Sentinel data 2016), CC BY 4.0. Elevation: AWS Terrain Tiles.",
};

type Props = {
  content: unknown;
  renderer?: "auto" | "3d" | "flat" | undefined;
  /** Close-up satellite imagery and elevation around each stop. Off with `?terrain=0`. */
  terrain?: boolean | undefined;
};

export default function ClientJourney({ content, renderer, terrain }: Props) {
  const narrator = useMemo(() => spriteBuddyNarrator("/pets/index.json"), []);
  return (
    <>
      <Journey
        content={content}
        assets={terrain === false ? flatEarth : detailed}
        narrator={narrator}
        {...(renderer ? { renderer } : {})}
      />
      <a
        href="/pets"
        className="fixed top-3 right-3 z-30 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20 hover:bg-black/80"
      >
        Change guide
      </a>
    </>
  );
}
