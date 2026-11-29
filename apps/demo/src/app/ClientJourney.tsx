"use client";

import { Journey } from "journey-atlas/react";
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";
import { useMemo } from "react";

const base = {
  earthTexture: "/journey/earth.webp",
  attribution: "Imagery: NASA Blue Marble. Land: Natural Earth.",
};
const withTerrain = { ...base, terrain: "/journey/terrain.json" };

type Props = {
  content: unknown;
  renderer?: "auto" | "3d" | "flat" | undefined;
  /** Load the synthetic test terrain (`?terrain=1`). */
  terrain?: boolean | undefined;
};

export default function ClientJourney({ content, renderer, terrain }: Props) {
  const narrator = useMemo(() => spriteBuddyNarrator("/pets/blip/"), []);
  return (
    <Journey
      content={content}
      assets={terrain ? withTerrain : base}
      narrator={narrator}
      {...(renderer ? { renderer } : {})}
    />
  );
}
