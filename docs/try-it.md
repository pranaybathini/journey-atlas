# Try it like a user

This is how to test journey-atlas by hand, the way someone who installs it would. You make a fresh
app, then edit its files one feature at a time. Every step here was run on a real app before it was
written down.

## 1. Make a test app

From the root of this repo (once, to build the package):

```sh
pnpm install
pnpm --filter journey-atlas build
```

Then pick the kind of app you want to test. Each command makes a new app in a folder that must not
exist yet. It follows the README steps exactly, so a problem here is a problem for real users.

```sh
node scripts/new-app.mjs vite       ~/try-vite         # Vite + React + Tailwind v4
node scripts/new-app.mjs next       ~/try-next         # Next.js, App Router
node scripts/new-app.mjs next-pages ~/try-next-pages   # Next.js, Pages Router
```

By default it installs a packed copy of **this repo's current code**. Add `--npm` to install the
published `journey-atlas@latest` instead, to test what the world gets:

```sh
node scripts/new-app.mjs next ~/try-next-npm --npm
```

Then run it:

```sh
cd ~/try-next
npm run dev          # open http://localhost:3000
```

You should see a globe and a first chapter. Press Next, or the right arrow key, to move on.

## 2. Where things are

| Vite | Next.js (App Router) | Next.js (Pages Router) | What it is |
|---|---|---|---|
| `src/journey.json` | `src/journey.json` | `src/journey.json` | **Your story.** Places and chapters. |
| `src/App.tsx` | `src/app/page.tsx` | `src/pages/index.tsx` | **The page.** Where `<Journey>` is used. |
| `src/index.css` | `src/app/globals.css` | `src/styles/globals.css` | **The styles.** Has the two `@import` lines. |
| `public/journey/earth.webp` | same | same | The world picture. |

In Next.js, import the story as `@/journey.json`. In Vite, as `./journey.json`.

## 3. Try one feature at a time

Edit the file named, save, and look at the page. Check the story file any time with
`npx journey-atlas check src/journey.json`.

| I want to try | Edit | What you should see |
|---|---|---|
| A different story | `src/journey.json`: change a stop's `label`, `lat`, `lon`, and a chapter's `title` and `lines` | The globe flies to your place. A bad file gives a message naming the field. |
| A third stop | Add to `stops` (the key must be lowercase, like `"rome"`) and add a chapter with `"stop": "rome"` and `"view": { "stop": "rome", "range": 2000, "tilt": 30 }` | A third chapter and a route to it. |
| Night sky | page: `<Journey ... theme="night" />` | Dark starry background. |
| Drag the globe | page: `<Journey ... freeLook />` | Mouse drag turns the globe; it eases back on Next. |
| Flat map | page: `<Journey ... renderer="flat" />` | A 2D map, no 3D. |
| No character | page: `<Journey ... narrator={null} />` | A text card only. |
| Hide the credit text | after baking (below): `assets={{ ..., attribution: "...", showAttribution: false }}` | The corner credit disappears. Put the credit on your page elsewhere. |
| A pet guide | see "Pet guide" below | An animated character. |
| Sharp close-ups | see "Sharp pictures" below | Real satellite detail near each stop. |
| A real route | see "A real route" below | The route follows the track, not an arc. |

Night, drag, flat map and no-character were tested from a plain server component in the Next.js App Router.

### Pet guide

A narrator is a function, so it must be made in a client component. In Next.js, make a new file
`src/app/PetJourney.tsx`:

```tsx
"use client";

import { Journey } from "journey-atlas/react";
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";
import { useMemo } from "react";
import content from "@/journey.json";

export default function PetJourney() {
  const narrator = useMemo(() => spriteBuddyNarrator("/pets/index.json"), []);
  return <Journey content={content} narrator={narrator} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

Use `<PetJourney />` in `page.tsx`. Then:

```sh
npm i sprite-buddy
cp -R <path-to-journey-atlas-repo>/apps/demo/public/pets public/pets
```

### Sharp pictures

```sh
npm i -D sharp
npx journey-atlas bake src/journey.json      # needs internet; takes a minute
```

It writes pictures into `public/journey/` and prints the `assets` to paste into `<Journey>`.

### A real route

Make or export a GPX file (a track from a fitness app or a route planner). Then, with the two stop
ids of one chapter-to-chapter hop:

```sh
npx journey-atlas route track.gpx --into src/journey.json --leg start:next
```

`start` and `next` are the stop ids from your story file. The file now has a `legs` entry holding
the route.

## 4. What counts as broken

Open the browser console. Any red error is a bug to report. These are bugs too:

- The page is blank, or the globe never appears and there is no flat map either.
- Next does nothing.
- A feature in the table above does not do what the last column says.
- The card, the back arrow or the labels are cut off at phone width.
- A step above does not work as written.

## 5. Test on a phone

Run `npm run dev -- -H 0.0.0.0` (Next.js) or `npm run dev -- --host` (Vite), find your computer's
address with `ipconfig getifaddr en0`, and open `http://<that address>:3000` on your phone (Vite uses
port 5173). Also try Safari and Firefox on the computer; the automated tests use only Chromium.

## 6. Clean up

Each test app is just a folder:

```sh
rm -rf ~/try-vite ~/try-next ~/try-next-pages ~/try-next-npm
```
