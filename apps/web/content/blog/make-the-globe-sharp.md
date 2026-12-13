---
title: Make the globe sharp when the camera gets close
description: Two ways to get real satellite pictures, streamed tiles or a baked set around your stops.
date: 2026-12-13
cover: /img/night.webp
---

The default globe uses one picture of the whole world. From space it looks lovely. When a chapter zooms in to a single city that same picture is stretched so much that it turns soft and blurry. Imagine blowing up a postage stamp to the size of a poster. There are two ways to fix that and they suit different sites.

![A globe lit at night with the camera floating above the coast](/img/night.webp)

## The quick way is streaming

One setting gives you sharp imagery everywhere on the planet. The browser downloads small square tiles of satellite pictures as the camera moves.

```tsx
import { EOX_SENTINEL_TILES } from "journey-atlas/react";

<Journey content={content}
  assets={{ earthTexture: "/journey/earth.webp", tiles: EOX_SENTINEL_TILES,
    attribution: "Sentinel-2 cloudless by EOX, CC BY 4.0" }} />
```

This is the easiest path. The trade is that every reader's browser contacts a map server while they scroll.

## The private way is baking

If you want your page to call nobody then bake the pictures into your own site.

```sh
npm i -D sharp
npx journey-atlas bake src/journey.json
```

The command downloads only the areas around your stops and saves them as files. It then prints the lines to paste into your component. After that the page is fully self contained. A baked journey adds a few megabytes but the close ups load only when needed.

## Which one to choose

- Choose streaming for a quick personal page where you want sharp pictures and do not mind the extra requests.
- Choose baking for a site with a strict privacy policy or a page that must keep working if a tile server is down.

Both use the Sentinel-2 cloudless imagery from EOX under CC BY 4.0 so the credit has to stay visible. The globe shows it in a corner by default. The [sharp imagery docs](/docs/sharp-imagery) explain how to credit it elsewhere on your page instead.
