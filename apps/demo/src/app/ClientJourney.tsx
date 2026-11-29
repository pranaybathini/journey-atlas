"use client";

import { Journey } from "journey-atlas/react";
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";
import { useMemo } from "react";

const assets = {
  earthTexture: "/journey/earth.webp",
  attribution: "Imagery: NASA Blue Marble. Land: Natural Earth.",
};

export default function ClientJourney({
  content,
  renderer,
}: { content: unknown; renderer?: "auto" | "3d" | "flat" | undefined }) {
  const narrator = useMemo(() => spriteBuddyNarrator("/pets/blip/"), []);
  return (
    <Journey
      content={content}
      assets={assets}
      narrator={narrator}
      {...(renderer ? { renderer } : {})}
    />
  );
}
