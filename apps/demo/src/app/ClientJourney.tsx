"use client";

import type { Theme } from "journey-atlas/react";
import { EOX_SENTINEL_TILES, Journey } from "journey-atlas/react";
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
  /** Stream sharp satellite tiles for the whole planet instead of baked close-ups. Try `?tiles=1`. */
  tiles?: boolean | undefined;
  /** `day` (default) or `night`; the page has no switch, so try `?theme=night`. */
  theme?: Theme | undefined;
  /** Where this journey's baked terrain is. Default: the main demo's. */
  terrainUrl?: string | undefined;
  /** The pet list the narrator draws from. Default: the shared pets. */
  petsUrl?: string | undefined;
  /** Let a mouse drag turn the globe (try `?look=1`). */
  freeLook?: boolean | undefined;
  /** Hide the link to the pet chooser (examples use a fixed pet). */
  fixedPet?: boolean | undefined;
};

export default function ClientJourney({
  content,
  renderer,
  terrain,
  tiles,
  theme,
  terrainUrl,
  petsUrl = "/pets/index.json",
  fixedPet,
  freeLook,
}: Props) {
  const narrator = useMemo(() => spriteBuddyNarrator(petsUrl), [petsUrl]);
  const assets = tiles
    ? { ...flatEarth, tiles: EOX_SENTINEL_TILES, attribution: detailed.attribution }
    : terrain === false
      ? flatEarth
      : { ...detailed, terrain: terrainUrl ?? detailed.terrain };
  return (
    <>
      <Journey
        content={content}
        assets={assets}
        narrator={narrator}
        {...(theme ? { theme } : {})}
        {...(freeLook ? { freeLook } : {})}
        {...(renderer ? { renderer } : {})}
      />
      <details className="group fixed top-3 right-3 z-30 text-xs font-semibold">
        <summary className="ml-auto flex w-fit cursor-pointer list-none items-center rounded-full bg-black/60 px-3 py-1.5 text-white ring-1 ring-white/20 hover:bg-black/80 [&::-webkit-details-marker]:hidden">
          Try options
        </summary>
        <nav
          aria-label="Demo options"
          className="mt-2 flex flex-col gap-1 rounded-2xl bg-black/75 p-2 text-white ring-1 ring-white/20"
        >
          {[
            ["Night sky", "/?theme=night"],
            ["Streamed satellite tiles", "/?tiles=1"],
            ["Flat map instead of globe", "/?renderer=flat"],
            ["Drag the globe with a mouse", "/?look=1"],
            ...(fixedPet ? [] : [["Change the guide", "/pets"]]),
            ["Get it on GitHub", "https://github.com/pranaybathini/journey-atlas"],
          ].map(([label, href]) => (
            <a key={href} href={href} className="rounded-lg px-3 py-2 hover:bg-white/15">
              {label}
            </a>
          ))}
        </nav>
      </details>
    </>
  );
}
