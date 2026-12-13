"use client";

import { EOX_SENTINEL_TILES, Journey } from "journey-atlas/react";
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";
import { useEffect, useMemo, useState } from "react";
import { iconGuide } from "./IconGuide";

export type EmbedOptions = {
  theme: "day" | "night";
  narrator: "pet" | "guide" | "emoji" | "none";
  renderer: "auto" | "flat";
  tiles: boolean;
  freeLook: boolean;
};

const BASE = {
  earthTexture: "/journey/earth.webp",
  attribution: "Imagery: NASA Earth Observatory.",
};
const SHARP = {
  ...BASE,
  tiles: EOX_SENTINEL_TILES,
  attribution:
    "NASA Earth Observatory. EOxCloudless cloudless.eox.at by EOX (modified Copernicus Sentinel data 2016), CC BY 4.0.",
};

/** The real Journey component, wired the way the README describes. */
export function JourneyEmbed({ content, options }: { content: unknown; options: EmbedOptions }) {
  const narrator = useMemo(
    () =>
      options.narrator === "pet"
        ? spriteBuddyNarrator("/pets/index.json")
        : options.narrator === "none"
          ? null
          : options.narrator === "guide"
            ? iconGuide
            : undefined,
    [options.narrator],
  );
  return (
    <Journey
      key={`${options.renderer}-${options.tiles}`}
      content={content}
      assets={options.tiles ? SHARP : BASE}
      theme={options.theme}
      {...(narrator !== undefined ? { narrator } : {})}
      {...(options.renderer === "flat" ? { renderer: "flat" as const } : {})}
      {...(options.freeLook ? { freeLook: true } : {})}
    />
  );
}

/** Shows whatever the playground sends. Only messages from this same origin are accepted. */
export function LiveEmbed({ initial, options }: { initial: unknown; options: EmbedOptions }) {
  const [content, setContent] = useState<unknown>(initial);
  const [opts, setOpts] = useState<EmbedOptions>(options);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { type?: string; content?: unknown; options?: Partial<EmbedOptions> };
      if (data?.type !== "journey-playground") return;
      if (data.content) setContent(data.content);
      if (data.options) setOpts((o) => ({ ...o, ...data.options }));
    };
    window.addEventListener("message", onMessage);
    window.parent?.postMessage({ type: "journey-playground-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return <JourneyEmbed content={content} options={opts} />;
}
