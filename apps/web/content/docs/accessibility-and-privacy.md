---
title: Accessibility and privacy
description: How screen readers and reduced motion and missing WebGL are handled and what the package sends.
order: 14
group: Reference
---

A globe is a visual idea but a story should not be locked behind it. The package is built so that every reader gets the whole story in the way their device allows.

## Screen readers and search engines

The whole story is also in the page as plain text which means a screen reader or a search engine can read it without the canvas. The library does not change the `<head>` of your page so set the title and the description and the share image yourself.

## Without WebGL or with reduced motion

Without WebGL you get a flat map. With reduced motion the globe cuts to the next stop instead of flying. If a stop would be over the horizon on the 3D globe during the overview chapter then the page shows the flat map for that chapter so that every stop and route is on screen.

## Keyboard

The left and right arrow keys move through the chapters and so do the buttons and the scroll wheel. Every control can be reached with the Tab key.

## Privacy

Your story stays in your file and the package sends nothing anywhere. Two commands that you run yourself do use the network and they print who they contact first. The first is `bake` which fetches satellite pictures from EOX and AWS. The second is `route --profile` which asks a routing server for a road between two stops. If you turn on streamed tiles then your readers' browsers contact the tile server.
