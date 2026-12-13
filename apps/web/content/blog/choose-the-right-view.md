---
title: Choose the right view or your cities end up in the sea
description: A mistake I made on my own example and what the world and fit views really do.
date: 2026-12-13
cover: /img/view-compare.webp
---

When I first built the honeymoon example the last card looked wrong. The cities were labelled but the labels floated over the Atlantic Ocean and not over Europe. Nothing was broken in the data. I had simply chosen the wrong view for the last chapter.

![The same last chapter with the world view on the left and the fit view on the right](/img/view-compare.webp)

## What the world view does

The world view shows the whole Earth. It turns the globe so the first stop is in the middle and then it backs off until the planet fits. That is perfect for a journey around the planet because the stops are spread over every side of it.

## Why it failed for Europe

The honeymoon starts in London and then visits Rome and Florence and Venice. The world view is meant to show the whole planet at once. A planet is round so a camera can only ever see one half of it. In the picture on the left the half that faces the camera is mostly the Atlantic Ocean and the Americas. Europe sits right on the far rim and part of it is already over the horizon. The city labels are still drawn but they float over open water because the land they belong to is almost out of sight.

## What the fit view does

The fit view looks at all of your stops and finds the centre of them. It then backs off just far enough that every one is on screen. For a trip inside one country or one region that is exactly what a reader expects.

```json
{ "mode": "overview", "view": "fit", "title": "The whole trip" }
```

## A simple rule

- Use `"fit"` when the stops are all fairly close together on the planet such as one continent.
- Use `"world"` when the stops are spread across the globe such as London and Nairobi and Singapore.
- Use an explicit camera when you want a particular angle for one card.

If you are unsure then try both in the [playground](/playground) because it takes a few seconds. The [content format page](/docs/content-format) lists every kind of view.
