"use client";

import type { Theme } from "journey-atlas/react";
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
  theme,
  terrainUrl,
  petsUrl = "/pets/index.json",
  fixedPet,
  freeLook,
}: Props) {
  const narrator = useMemo(() => spriteBuddyNarrator(petsUrl), [petsUrl]);
  const assets =
    terrain === false ? flatEarth : { ...detailed, terrain: terrainUrl ?? detailed.terrain };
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
      <nav
        aria-label="Demo options"
        className="fixed top-3 right-3 z-30 flex max-w-[calc(100vw-1.5rem)] flex-wrap justify-end gap-1.5 text-xs font-semibold"
      >
        {[
          ["Night", "/?theme=night"],
          ["Flat", "/?renderer=flat"],
          ["Drag", "/?look=1"],
          ...(fixedPet ? [] : [["Guide", "/pets"]]),
          ["GitHub", "https://github.com/pranaybathini/journey-atlas"],
        ].map(([label, href]) => (
          <a
            key={href}
            title={
              label === "Drag"
                ? "Drag the globe with a mouse"
                : label === "Flat"
                  ? "Flat map instead of the globe"
                  : label === "Guide"
                    ? "Change the guide character"
                    : undefined
            }
            href={href}
            className="rounded-full bg-black/60 px-3 py-1.5 text-white ring-1 ring-white/20 hover:bg-black/80"
          >
            {label}
          </a>
        ))}
      </nav>
    </>
  );
}
