---
title: Options
description: Every prop of the Journey component with what it does and when you would change it.
order: 8
group: Make it yours
---

The component takes only a few props because the story itself lives in the JSON file. Everything on this page is one small change to the `Journey` component.

## The props

| Prop | What it does |
| --- | --- |
| `content` | Your story. Required and it must keep the same identity between renders. |
| `assets` | Where the pictures are. `earthTexture` is the only required field. |
| `theme` | `"day"` for the whole Earth in sunlight or `"night"` for a starry sky. |
| `narrator` | The guide on the card. An emoji by default or `null` for text only or an adapter such as `spriteBuddyNarrator`. |
| `narratorWidth` | Width of the guide in pixels on a wide screen. Default 128. |
| `renderer` | `"auto"` draws 3D when WebGL works. `"3d"` insists on it. `"flat"` forces the flat map. |
| `freeLook` | Lets a mouse drag turn the globe. |
| `className` | Extra classes for the outer element. |

## I want to

| I want to | Do this |
| --- | --- |
| Use a dark starry sky | `<Journey ... theme="night" />` |
| Let people drag the globe with a mouse | `<Journey ... freeLook />` |
| Hide the character and show only a text card | `<Journey ... narrator={null} />` |
| Use a cartoon buddy as the guide | `npm i sprite-buddy` and then `narrator={spriteBuddyNarrator("/pets/index.json")}` |
| Force the flat map | `<Journey ... renderer="flat" />` |
| Sharper pictures when zoomed in | `assets={{ earthTexture, tiles: EOX_SENTINEL_TILES }}` and show the credit |
| Follow a real road or hike | `npx journey-atlas route track.gpx --into src/journey.json --leg from:to` |

You can try each of these live in the [playground](/playground) and on the [examples](/examples) page.

## Free look

With `freeLook` a mouse drag turns the globe. It holds where the reader leaves it and eases back to the framing of the story when the story moves on or on a double click. Touch is unaffected because a finger drag scrolls the page.

## Streamed tiles

`EOX_SENTINEL_TILES` streams sharp satellite imagery for the whole planet. Import it from `journey-atlas/react`. The imagery is Sentinel-2 cloudless by EOX under CC BY 4.0 which requires a visible credit so keep the `attribution` text on your page. The [sharp imagery page](/docs/sharp-imagery) explains the two ways to get crisp close ups.
