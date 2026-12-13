# journey-atlas

Turn any journey into a story on a 3D globe. List the places in one small file, and readers scroll
while the globe flies from stop to stop, draws the route, and a guide card tells what happened. The guide is an emoji by default, and you can swap in an animated pet.

The live site with a demo is at [journeyatlas.pranaybathini.com](https://journeyatlas.pranaybathini.com).

<!-- github-only:start -->
[![Preview: the globe flies from Lisbon to Marrakesh while the story card follows](apps/demo/demo.gif)](apps/demo/demo.mp4)

*Click the picture for the full video ([apps/demo/demo.mp4](apps/demo/demo.mp4)).*
<!-- github-only:end -->

## Who is it for?

Anyone with a journey to tell. You write the places and the words; the library does the flying.

- **A trip diary or honeymoon:** one chapter per city, with photos.
- **A road trip, hike or pilgrimage:** import the real route from a GPX file.
- **A life story or "about me" page:** where you grew up, studied, worked.
- **A family history or migration story:** how a family moved across countries and generations.
- **A company or product timeline:** offices, launches, expansion.
- **An expedition, field study or research cruise:** stations along a route, with notes.
- **A class lesson:** explorers, trade routes, a history timeline.

## What you get

- Your story is **just a JSON file**. No code to write for the story itself.
- A 3D globe with real satellite close-ups (optional), a flat-map fallback, photos and 360 photos.
- Works with screen readers and search engines: the whole story is also in the page as text.
- No WebGL? You get a flat map. Reduced motion? The globe cuts instead of flying.

> Early version (0.1). ESM only. Node 22 or newer.

## What you need first

- A **React 19** app (Next.js, Vite, anything).
- **Tailwind CSS v4** set up in that app.

## Step 1: install it

```sh
npm i journey-atlas react react-dom three@0.170 @react-three/fiber@9 @react-three/drei@10 framer-motion@12
```

## Step 2: make your starter files

```sh
npx journey-atlas init
```

Run it in the folder of your own app (the one with `package.json`). It makes two files:
`src/journey.json` (your story, with an example inside) and `public/journey/earth.webp` (a picture
of the Earth).

## Step 3: add the styles

Open your main CSS file. Add the second line below the Tailwind line:

```css
@import "tailwindcss";
@import "journey-atlas/styles.css";
```

## Step 4: show it on a page

Put this in your page file. That is `src/App.tsx` in Vite, `src/app/page.tsx` in Next.js (App
Router) or `src/pages/index.tsx` in Next.js (Pages Router).

```tsx
import { Journey } from "journey-atlas/react";
import content from "@/journey.json"; // Next.js. In Vite use "./journey.json"

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

In Next.js this works as written, with no `"use client"` line.

Run your app. You will see the globe and your first chapter. Use the arrow buttons, the arrow keys, or
scroll to move through the story.

## Step 5: make it yours

Open `src/journey.json` and change the places and the words. To check that you didn't make a mistake:

```sh
npx journey-atlas check src/journey.json
```

It tells you in plain words what to fix. New to this? Follow
[How to write a journey](docs/write-a-journey.md), a step-by-step guide. Every field is listed in the
[content reference](docs/content-format.md).

## Extras (all optional)

Every extra is one small change.

| I want to... | Do this |
| --- | --- |
| Use a dark starry sky | `<Journey ... theme="night" />` |
| Let people drag the globe with a mouse | `<Journey ... freeLook />` |
| Hide the character, show only a text card | `<Journey ... narrator={null} />` |
| Use a cartoon pet as the guide | `npm i sprite-buddy`, then `narrator={spriteBuddyNarrator("/pets/index.json")}` (import it from `journey-atlas/sprite-buddy`) |
| Sharper pictures when zoomed in | `assets={{ earthTexture, tiles: EOX_SENTINEL_TILES }}` streams sharp imagery for the whole planet (import `EOX_SENTINEL_TILES` from `journey-atlas/react`; show the credit). Or see [Sharp, high-quality pictures](#sharp-high-quality-pictures) to bake a few places |
| Follow a real road, train or hike | `npx journey-atlas route track.gpx --into src/journey.json --leg from:to` (flights are drawn as arcs by themselves) |

## Sharp, high-quality pictures

Out of the box the globe uses one world picture. It looks good from space and is **soft and blurry
when the camera is close** (a chapter `view` with a `range` under about 1000 km). The starter story
stays far enough away to look fine. To zoom in on a city, or to make every stop **sharp**, bake real satellite pictures and elevation around your stops:

```sh
npm i -D sharp                         # the image tool the baker uses
npx journey-atlas bake src/journey.json
```

It tells you which map servers it will contact (it sends only the boxes around your stops), then
writes the pictures into `public/journey/` and prints the lines to paste:

```tsx
<Journey
  content={content}
  assets={{
    earthTexture: "/journey/earth.webp",
    earthTextureLarge: "/journey/earth-8k.webp", // extra-sharp world for big screens
    terrain: "/journey/terrain.json",            // the baked close-ups
    attribution: "...the credit text it prints...",
  }}
/>
```

- Run it again whenever you add a stop. Existing files are kept; add `--force` to redo them.
- `--no-earth` skips the world pictures; `--out` and `--public-path` change where files go.
- **Keep the credit on your page.** The imagery is Sentinel-2 cloudless by EOX (CC BY 4.0), which requires a visible credit. The globe shows the `attribution` text in a corner. To hide that corner text, set `showAttribution: false` in `assets`, but then put the same credit somewhere else on your page, such as your footer.
- A baked set is a few MB per journey. Close-ups load only when needed, so the first page load stays light.

## Try it yourself, like a user

To make a test app in any folder and try each feature by hand, follow [docs/try-it.md](docs/try-it.md).

## Try the demo app

The `apps/demo` folder is a small Next.js site that uses the package exactly as you would. It is
the quickest way to see everything working:

```sh
git clone https://github.com/pranaybathini/journey-atlas.git
cd journey-atlas
pnpm install
pnpm --filter journey-atlas build
pnpm --filter journey-atlas-demo dev
```

Open http://localhost:3000 (the README's own page, with nothing added, is at /quickstart), then press **Try options** (top right) to switch to night, the flat map,
or mouse dragging, or to change the guide character.

| Look here | To learn |
| --- | --- |
| [`apps/demo/content/journey.json`](apps/demo/content/journey.json) | A complete, working story to copy |
| [`apps/demo/src/app/ClientJourney.tsx`](apps/demo/src/app/ClientJourney.tsx) | How the component, baked imagery and a pet guide are wired |
| [`apps/demo/src/app/layout.tsx`](apps/demo/src/app/layout.tsx) | Page title and share tags for search engines |
| [`apps/demo/content/edge.json`](apps/demo/content/edge.json) | Stops at the poles, the date line and the equator |

## Search engines

The library does not change your page `<head>`. Set the page title, description and share image
yourself. The [demo](apps/demo/src/app/layout.tsx) shows how.

## Something went wrong?

| What you see | What to do |
| --- | --- |
| The globe is a black box | Your browser may not support WebGL. You should still get the flat map; if not, please open an issue. |
| The page has no styling | Check Step 3: the `@import` line must come after `@import "tailwindcss"`. |
| `Cannot find module` or `require is not defined` | This package is ESM only. Use `import`, not `require`. |
| A warning about `three` | Use `three` 0.170 to 0.180. Newer versions are not tested yet. |
| `check` prints errors | Read them; each one names the chapter and field to fix. |

## Privacy

Your story stays in your file. The package sends nothing anywhere. Two commands you run yourself do
use the network, and they print who they contact first: `bake` (satellite pictures from EOX and AWS)
and `route --profile` (asks a routing server for a road between two stops).

## Help build it

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).
Changes are listed in the [changelog](CHANGELOG.md).

## Licence and credits

Code: MIT ([LICENSE](LICENSE)).

| What | From | Licence |
| --- | --- | --- |
| Earth picture | NASA Earth Observatory, Blue Marble | Free to use, credit NASA ([details](apps/demo/public/journey/CREDITS.md)) |
| Land outline | Natural Earth 110m | Public domain ([details](packages/journey-atlas/assets/CREDITS.md)) |
| Sample pet "Blip" | sprite-buddy | CC0 |
| Demo photo | drawn for this project | CC0 |

## Support

If this project helped you, you can [support my work](https://pranaybathini.com/support).
