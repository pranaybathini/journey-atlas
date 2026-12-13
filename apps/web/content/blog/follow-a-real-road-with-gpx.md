---
title: Follow a real road with a GPX file
description: Import a recorded track so the route on the globe hugs the road you actually travelled.
date: 2026-12-13
cover: /img/ex-roadtrip.webp
---

A straight arc is the right way to draw a flight and the wrong way to draw a hike. When a leg is a train or a bus or a walk the line should follow the ground. Anyone who took that road would notice a line cutting straight over a mountain, and typing hundreds of coordinates by hand for it is no fun. The route command imports them for you.

![A road trip route that follows the bends of a coastline](/img/ex-roadtrip.webp)

## What a GPX file is

A GPX file is a list of points that a phone or a watch recorded while you moved. Fitness apps and route planners can export one. A router built on OpenStreetMap such as OSRM or Valhalla can produce one too. A GeoJSON file works as well.

## Import it

```sh
npx journey-atlas route ride.gpx --into src/journey.json --leg bigsur:sb
```

The last part names the leg you want to fill in. It says the route goes from the stop called `bigsur` to the stop called `sb`. The command thins the track to at most 200 points that keep its shape because a few hundred points are enough to look smooth and keep the page light. It also checks that the track really starts and ends near your two stops so you notice if you picked the wrong file.

## No track yet

If you never recorded one then you can ask a routing service for a road.

```sh
npx journey-atlas route --into src/journey.json --leg lisbon:marrakesh --profile foot
```

The command sends only the coordinates of the two stops to the public OpenStreetMap service and it tells you so before it does. That service is for light use so ask your own server with `--server` if you plan to do this a lot. There is no train profile so export a GPX for rail.

## A road trip needs its own mode

The built in modes do not include a car because there are so many kinds of road trip. Declare one in the file and use it on the legs.

```json
"modes": { "drive": { "label": "Drive", "emoji": "🚗" } }
```

Read more on the [real routes page](/docs/real-routes).
