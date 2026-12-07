# Changelog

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
