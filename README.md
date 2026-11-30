# journey-atlas

A scroll-driven 3D globe for an "about me" page, driven by one JSON document. Your story is a list of
chapters; a narrator talks through them while the camera flies from place to place and draws the route.

![A chapter of the demo: the camera over Morocco with the route from Lisbon, the traveller on its head, and the story card](https://raw.githubusercontent.com/pranaybathini/journey-atlas/master/docs/images/demo.png)

- **Data, not code.** One versioned, validated document and a [published JSON Schema](https://github.com/pranaybathini/journey-atlas/blob/master/packages/journey-atlas/schema/journey.schema.json).
- **Works anywhere on Earth.** Terrain is optional; the base is a plain earth texture.
- **Accessible.** The whole story is in the page as text for screen readers and search engines; reduced motion cuts instead of flying; browsers without WebGL get a 2D map.
- **Light by default.** The heavy parts (three.js globe, 2D map land data, 360 photo viewer) are lazy chunks. The root entry has no React or three.

> Status: in development, not yet published to npm. Until it is, build a tarball from this repo (`pnpm install && pnpm build && pnpm --filter journey-atlas pack`) and install that file.

## Quickstart

```sh
npm i journey-atlas react react-dom three@0.170 @react-three/fiber@9 @react-three/drei@10 framer-motion@12
npx journey-atlas init        # earth texture, a starter journey, and these steps again
```

Peer versions matter: `framer-motion` 13 and later and `three` newer than 0.170 are untested, so pin the majors above.

In your CSS, after Tailwind v4's import (this also adds the traveller's bobbing animation):

```css
@import "tailwindcss";
@import "journey-atlas/styles.css";
```

In your page:

```tsx
import { Journey } from "journey-atlas/react";
import content from "./journey.json"; // a module constant: it is compiled once per identity

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

The library draws the globe and story, not your `<head>`: set the page `<title>` and description yourself (see [SEO](#seo)).

`init` copies a NASA Blue Marble texture to `public/journey/earth.webp` (public domain). Nothing moves
until the reader asks: the story opens on its first chapter, and the arrow buttons, the left and
right arrow keys, or scrolling move through it.

### Sharp close-ups

The world texture is fine from space but soft up close. Bake real satellite imagery and elevation
around every stop into static files (needs `npm i -D sharp`):

```sh
npx journey-atlas bake src/journey.json
```

It prints the bounding boxes it will send (to EOX and AWS; nothing else), writes `public/journey/terrain.json`
and `terrain-*.webp`, and prints the `assets` to use: `{ earthTexture, earthTextureLarge, terrain, attribution }`.
Imagery is Sentinel-2 cloudless 2016 by EOX, CC BY 4.0: keep the `attribution` on the page.

### Day and night

`theme="day"` (the default) lights the whole Earth. `theme="night"` lights it from one side against
a starry sky. It is set in code, not by a switch on the page.

```tsx
<Journey content={content} assets={assets} theme="night" />
```

### Turning the globe

`freeLook` lets a reader drag the globe with a mouse to look around. It is off by default.

```tsx
<Journey content={content} assets={assets} freeLook />
```

The globe holds where the reader leaves it, and eases back to the story's framing as soon as the
story moves (Next, Previous, a dot, scrolling) or on a double click, so every chapter still lands
framed. Touch is unaffected, because a finger drag is how a phone scrolls the page; the arrow keys
step through the story, as always.

### The narrator

The narrator is an emoji by default. For a sprite pet install `sprite-buddy` and pass
`narrator={spriteBuddyNarrator("/pets/index.json")}` from `journey-atlas/sprite-buddy`; pass `narrator={null}`
for a text card only. A pet is a folder with `pet.json` and `spritesheet.webp`; the index is
`{ "pets": [{ "id": "blip", "name": "Blip", "path": "blip/" }] }` (see [sprite-buddy](https://github.com/pranaybathini/sprite-buddy)).

## Real routes

Flights are computed arcs. Trains, buses and walks follow a real path: import a GPX or GeoJSON
file into a leg with `npx journey-atlas route track.gpx --into journey.json --leg from:to`
(see [content format](https://github.com/pranaybathini/journey-atlas/blob/master/docs/content-format.md)).
Distances assume a spherical Earth, accurate to about half a percent.

## SEO

The story text is rendered into the page (the 3D globe is only the visual layer), so search engines and
screen readers get every chapter without running WebGL. The library does not own your `<head>`, so set
these in your app. The demo ([`layout.tsx`](https://github.com/pranaybathini/journey-atlas/blob/master/apps/demo/src/app/layout.tsx),
[`page.tsx`](https://github.com/pranaybathini/journey-atlas/blob/master/apps/demo/src/app/page.tsx)) sets
the first three; the rest are up to you:

- a `title` and `description` from `profile.title` and `profile.subtitle`
- Open Graph tags (add an `og:image`, for example a screenshot of the globe)
- JSON-LD (the demo emits a `WebPage`; a `Person` or `ProfilePage` suits a personal site better)
- a canonical URL, `robots.txt` and a sitemap
- keep the page server-rendered; do not hide the story behind a client-only fetch

## Peer dependencies

All peers are optional so the core entry installs alone. Install what the entry you import needs:

| You import | Install |
| --- | --- |
| `journey-atlas` | nothing (`zod` ships with it) |
| `journey-atlas/react` | `react@19`, `react-dom@19`, `framer-motion@12`, `three@0.170`, `@react-three/fiber@9`, `@react-three/drei@10` |
| `journey-atlas/sprite-buddy` | the above plus `sprite-buddy` |
| `journey-atlas bake` | `sharp` (dev dependency) |

## Content format

See [docs/content-format.md](https://github.com/pranaybathini/journey-atlas/blob/master/docs/content-format.md) and the working example in
[`apps/demo/content/journey.json`](https://github.com/pranaybathini/journey-atlas/blob/master/apps/demo/content/journey.json). The core entry works in Node:

```ts
import { parseContent, compileJourney } from "journey-atlas";
const journey = compileJourney(json); // throws JourneyContentError with readable issues
```

## Layout

| Entry | Contents |
| --- | --- |
| `journey-atlas` | Schema, compile step and flight maths. No React, no three. |
| `journey-atlas/react` | `<Journey>`, `useJourney`, the globe, the 2D map and the narrator shell. |
| `journey-atlas/sprite-buddy` | Optional narrator drawn by a sprite-buddy pet. |

Run the demo with `pnpm install && pnpm --filter journey-atlas-demo dev`.

## Privacy

Your journey is data you write by hand. The library collects and sends nothing. The one exception is a command you run yourself: `journey-atlas route --profile ...` (below) asks a routing service for a road or path and sends it the two stop coordinates of that leg, after telling you which server. The repository is
guarded against committing a particular person's story: `pnpm check:private` fails if any term from
a local, gitignored denylist (`.private-source/denylist.txt`) appears in tracked files. The demo uses a
fictional traveller. Importers that read real photos or location history are planned; they will strip
EXIF, fuzz coordinates and blur a home stop by default.

## Licence and credits

The code is MIT, see [LICENSE](LICENSE). Assets:

| Asset | Source | Licence |
| --- | --- | --- |
| Earth texture (demo) | NASA Earth Observatory, Blue Marble: Next Generation | Generally not subject to copyright in the US; acknowledge NASA ([details](https://github.com/pranaybathini/journey-atlas/blob/master/apps/demo/public/journey/CREDITS.md)) |
| World land outline | Natural Earth 110m | Public domain ([details](https://github.com/pranaybathini/journey-atlas/blob/master/packages/journey-atlas/assets/CREDITS.md)) |
| Sample pet "Blip" | sprite-buddy | CC0 1.0 |
| Demo photo | Illustration by the project | CC0 1.0 |

See [CONTRIBUTING.md](CONTRIBUTING.md) to work on it.

## The narrator and the globe

`narratorWidth` sets the character's width on a wide screen in pixels (default 128).
`spriteBuddyNarrator("/pets/index.json")` shows the first pet in the list; a visitor who picks or
uploads one with sprite-buddy's `<BuddyLab>` on your site sees that one.

`assets.earthTextureLarge` (8192 px wide) sharpens the globe on large screens, and `assets.terrain`
adds close-up imagery and elevation around your stops (`scripts/bake-imagery.mjs` bakes the demo's).
Check the licence of any imagery you ship.

