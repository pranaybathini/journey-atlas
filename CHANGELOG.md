# Changelog

## Unreleased

- Breaking: Node 22 or newer is now required. Node 20 no longer gets security fixes.

## 0.3.0

- Docs: a "How to write a journey" guide, and a `?tiles=1` switch on the demo to try the streamed satellite tiles.
- Build: the Release workflow is exercised end to end (trusted publishing from GitHub Actions).

## 0.2.0

- New: `assets.tiles`. Sharp satellite imagery for the whole planet, streamed as map tiles that follow the camera. The tiles around each chapter are fetched as the page opens. Use `EOX_SENTINEL_TILES` (Sentinel-2 cloudless 2016, CC BY 4.0, show the credit). It replaces baked `terrain`, so the ground is flat while it is on. Requests are limited to a few at a time and retried, because the tile server throttles floods.
- New: the camera now faces the way the journey runs (toward the next chapter) instead of always north, and turns smoothly between chapters. From high up (overview, world) the map stays north-up.
- Fix: the opening sway of the globe slid close-up first chapters (a few hundred km or less) out of frame. It is now off for close cameras.
- Fix: the starter story no longer zooms closer than the world picture can show.

## 0.1.1

- Fix: using `<Journey>` straight from a Next.js App Router page (a server component) failed to build with `createContext is not a function`. The `journey-atlas/react` and `journey-atlas/sprite-buddy` entries are now marked `"use client"`. The core `journey-atlas` entry is unchanged and still works in Node and server code.

## 0.1.0

First release. A scroll-driven 3D globe journey page from one JSON document.

- Content format with a published JSON Schema, `compileJourney`, `lintJourney`
- React `Journey` with a 3D globe, a flat-map fallback and the narrator card; day (default) and night themes
- Arrow, dot and keyboard navigation; nothing moves on its own
- Optional `freeLook`: mouse drag turns the globe and it eases back when the story moves on
- Terrain close-ups from baked satellite imagery and elevation
- CLI: `check`, `route`, `bake`, `init`

ESM only, Node 20 or newer.
