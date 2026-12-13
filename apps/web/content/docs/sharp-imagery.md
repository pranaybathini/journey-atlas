---
title: Sharp imagery
description: Make close ups crisp by baking satellite pictures around your stops or streaming them live.
order: 10
group: Make it yours
---

Out of the box the globe uses one picture of the whole world. It looks good from space and turns soft when the camera comes close which means a chapter `view` with a `range` under about 1000 km. The starter story stays far enough away to look fine. To zoom in on a city you have two choices.

## Choice 1 and bake it into your site

Baking downloads real satellite pictures and elevation for the area around each stop once and saves them as static files. After that the page calls no map service at all.

```sh
npm i -D sharp
npx journey-atlas bake src/journey.json
```

The command tells you which map servers it will contact and it sends only the boxes around your stops. It then writes the pictures into `public/journey/` and prints the lines to paste.

```tsx
<Journey
  content={content}
  assets={{
    earthTexture: "/journey/earth.webp",
    earthTextureLarge: "/journey/earth-8k.webp",
    terrain: "/journey/terrain.json",
    attribution: "...the credit text it prints...",
  }}
/>
```

- Run it again whenever you add a stop. Existing files are kept and `--force` redoes them.
- `--no-earth` skips the world pictures. `--out` and `--public-path` change where the files go.
- A baked set is a few MB per journey. Close ups load only when needed so the first page load stays light.

## Choice 2 and stream it

If you do not mind the page calling a tile service then stream imagery for the whole planet.

```tsx
import { EOX_SENTINEL_TILES } from "journey-atlas/react";

<Journey content={content}
  assets={{ earthTexture: "/journey/earth.webp", tiles: EOX_SENTINEL_TILES,
    attribution: "Sentinel-2 cloudless by EOX, CC BY 4.0" }} />
```

Streaming needs nothing to run at build time but it makes every reader's browser contact the tile server.

## Keep the credit

The imagery is Sentinel-2 cloudless by EOX under CC BY 4.0 which requires a visible credit. The globe shows the `attribution` text in a corner. To hide that corner set `showAttribution: false` in `assets` and put the same credit somewhere else on your page such as your footer.
