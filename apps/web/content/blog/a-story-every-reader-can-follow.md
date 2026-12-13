---
title: A story every reader can follow
description: What happens without WebGL or with a screen reader or reduced motion and why the globe is never the only way in.
date: 2026-12-13
cover: /img/flat.webp
---

A 3D globe is a lovely thing and it is also a risk. Some phones are old and some browsers have graphics turned off. Some readers use a screen reader that does not see a canvas at all. Others have asked their device to reduce motion because swooping cameras make them feel unwell. A story that works only for the people with the best hardware is not much of a story.

![The same journey drawn as a flat map for readers without 3D](/img/flat.webp)

## What is WebGL

WebGL is the part of a browser that draws 3D graphics. Nearly every modern browser has it. When it is missing or switched off the globe cannot be drawn. In that case the package quietly switches to a flat map with the same stops and routes and cards.

You can also ask for the flat map yourself with `renderer="flat"`. That is handy for a page that must load as fast as possible.

## Reduced motion

If a reader asks their device for reduced motion then the globe does not fly. It cuts straight to the next place. Nothing is lost because the card and the route are still there.

## Screen readers and search engines

The whole story is also in the page as ordinary text. A screen reader reads it chapter by chapter and a search engine can index it. This matters even if none of your readers use a screen reader because search engines are the first readers of almost every page.

## The keyboard

The arrow keys move through the chapters and so do the buttons on screen and the scroll wheel.

## A rule I follow

When I add a feature I ask whether a reader without the globe would still get the story. If the answer is no then the feature goes in the card and not only on the canvas. The [accessibility docs](/docs/accessibility-and-privacy) list everything the package does for you.
