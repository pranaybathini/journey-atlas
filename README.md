# journey-atlas

Show your life story on a spinning 3D globe. You write the places in one small file. Readers scroll,
and the globe flies from place to place while a little guide tells the story.

![The globe over Morocco with the route from Lisbon and the story card](https://raw.githubusercontent.com/pranaybathini/journey-atlas/master/docs/images/demo.png)

- Your story is **just a JSON file**. No code to write for the story.
- Works with screen readers and search engines: the whole story is also in the page as text.
- No WebGL? You get a flat map instead. Reduced motion? The globe cuts instead of flying.

> Early version (0.1). ESM only. Node 20 or newer.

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

This makes two things: `src/journey.json` (your story, with an example inside) and
`public/journey/earth.webp` (a picture of the Earth).

## Step 3: add the styles

Open your main CSS file. Add the second line below the Tailwind line:

```css
@import "tailwindcss";
@import "journey-atlas/styles.css";
```

## Step 4: show it on a page

```tsx
import { Journey } from "journey-atlas/react";
import content from "./journey.json"; // the file from Step 2; fix the path to match where your page lives

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

Run your app. You will see the globe and your first chapter. Use the arrow buttons, the arrow keys, or
scroll to move through the story.

## Step 5: make it yours

Open `src/journey.json` and change the places and the words. To check that you didn't make a mistake:

```sh
npx journey-atlas check src/journey.json
```

It tells you in plain words what to fix. How every field works is in the
[content guide](docs/content-format.md).

## Extras (all optional)

Every extra is one small change.

| I want to... | Do this |
| --- | --- |
| Use a dark starry sky | `<Journey ... theme="night" />` |
| Let people drag the globe with a mouse | `<Journey ... freeLook />` |
| Hide the guide, show only a text card | `<Journey ... narrator={null} />` |
| Use a cartoon pet as the guide | `npm i sprite-buddy`, then `narrator={spriteBuddyNarrator("/pets/index.json")}` (import it from `journey-atlas/sprite-buddy`) |
| Sharper pictures when zoomed in | `npm i -D sharp`, then `npx journey-atlas bake src/journey.json` and pass the `assets` it prints. Keep the credit text it prints on your page. |
| Follow a real road, train or hike | `npx journey-atlas route track.gpx --into src/journey.json --leg from:to` (flights are drawn as arcs by themselves) |

## Search engines

The library does not change your page `<head>`. Set the page title, description and share image
yourself. The [demo](apps/demo/src/app/layout.tsx) shows how.

## Try the demo on your computer

```sh
git clone https://github.com/pranaybathini/journey-atlas.git
cd journey-atlas
pnpm install
pnpm --filter journey-atlas build
pnpm --filter journey-atlas-demo dev
```

Open http://localhost:3000. The buttons in the top corner switch to night, the flat map, and mouse
dragging.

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
