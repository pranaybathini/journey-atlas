---
title: Getting started
description: Install Journey Atlas in a React app and show your first story in five small steps.
order: 2
group: Start here
---

This page walks from an empty React app to a working globe. It takes about five minutes if Tailwind CSS is already set up. Journey Atlas is ESM only and needs Node 22 or newer.

## What you need first

- A React 19 app such as Next.js or Vite.
- Tailwind CSS version 4 in that app because the package ships its styles as a Tailwind layer.

## Step 1 and install it

The package needs a few companions that draw the 3D globe. They are listed in one command so nothing is missed.

```sh
npm i journey-atlas react react-dom three@0.170 @react-three/fiber@9 @react-three/drei@10 framer-motion@12
```

## Step 2 and make your starter files

Run the setup command in the folder of your own app which is the one with `package.json`.

```sh
npx journey-atlas init
```

It creates two files. The first is `src/journey.json`, your story with a small example already inside. The second is `public/journey/earth.webp`, the picture of the Earth that is wrapped around the globe. If you already have a journey file it leaves it alone.

## Step 3 and add the styles

Open your main CSS file and add the second line below the Tailwind line. The order matters because the package styles need to come after Tailwind has loaded.

```css
@import "tailwindcss";
@import "journey-atlas/styles.css";
```

## Step 4 and put it on a page

```tsx
import { Journey } from "journey-atlas/react";
import content from "@/journey.json";

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

In Next.js this works exactly as written with no `"use client"` line because the component already knows how to load itself in the browser.

## Step 5 and check your file

```sh
npx journey-atlas check src/journey.json
```

When something is wrong the message names the chapter and the field to fix. It also warns about things that are valid but look odd, such as a distance on a card that disagrees with the route drawn on the globe.

![The check command listing one warning about a distance](/img/cli.webp)

## What you should see

A full screen globe with the first chapter on a card. Scrolling or pressing the arrow keys moves to the next chapter. If you see "Loading the map" forever then the styles import in step 3 is missing. The [troubleshooting page](/docs/troubleshooting) lists the other common causes.

## What to read next

The [content format](/docs/content-format) explains every field of your file. The [playground](/playground) is the quickest way to see what each field does.
