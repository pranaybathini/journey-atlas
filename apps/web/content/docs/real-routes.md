---
title: Real routes
description: Import a GPX file or ask a routing service so trains and roads follow the real path.
order: 6
group: Tell your story
---

A flight is easy because it is a smooth arc between two airports. A train or a bus or a walk is different because it bends around hills and rivers. If you only gave the two ends the globe would draw a straight arc over the mountains which looks wrong to anyone who took the trip. The fix is the `via` list of a leg, which is the list of points the route passes through.

![A road trip drawn along the coast with a line that follows every bend](/img/ex-roadtrip.webp)

You never need to type that list by hand. Import it from a route that already exists.

## From a GPX or GeoJSON file

A GPX file is what most fitness apps and route planners export when you ask for a track. Run the route command with the name of the file and the two stops of the leg.

```sh
npx journey-atlas route ride.gpx --into src/journey.json --leg marrakesh:nairobi
```

The import thins the track to at most 200 points that keep its shape and you can change that number with `--max`. It drops the two ends because those are the stops themselves and it checks that the ends are near those stops. It then validates the result and writes it into your file. Without `--into` it only prints the list. Files are scanned for coordinates only and are never executed.

## From a routing service

For roads and paths you can ask a routing service instead of exporting a file.

```sh
npx journey-atlas route --into src/journey.json --leg lisbon:marrakesh --profile foot
```

The profile is `car` or `foot` or `bike`. The command sends the coordinates of the two stops and nothing else to the public OpenStreetMap routing service and it tells you so before it does. That service is for fair use only. Use `--server https://your-osrm.example` to ask your own server. It cannot route trains so export a GPX for rail. It refuses redirects and leaves your file untouched when anything fails.

## In code

The helpers `parseGpx` and `parseGeoJson` and `routeToVia` are exported from `journey-atlas` for people who would rather build the leg in code.
