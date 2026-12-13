---
title: Command line reference
description: Every command of the journey-atlas tool with its options and what it sends over the network.
order: 13
group: Reference
---

The package includes one command line tool with four commands. Run each with `npx journey-atlas`.

![The check command printing a warning in a terminal](/img/cli.webp)

## init

```sh
npx journey-atlas init [--dir .] [--content src/journey.json] [--public public]
```

Sets up a project. It copies the Earth texture into `public/journey/` and writes a starter journey if you have none and prints the few lines to paste into your app. It never overwrites an existing file.

## check

```sh
npx journey-atlas check src/journey.json [--strict]
```

Validates the file and lists things that look wrong but are valid such as a distance that disagrees with its leg or a stop nothing uses. With `--strict` it exits with code 1 when there is anything to report so it can fail a build.

## route

```sh
npx journey-atlas route ride.gpx --into src/journey.json --leg from:to [--max 200]
npx journey-atlas route --into src/journey.json --leg from:to --profile car|foot|bike [--server URL]
```

Writes the `via` list of a leg from a recorded track or from a routing service. The [real routes page](/docs/real-routes) explains both.

## bake

```sh
npx journey-atlas bake src/journey.json [--out public/journey] [--public-path /journey] [--no-earth] [--force]
```

Downloads satellite imagery and elevation around every stop and writes them as static files. It needs `npm i -D sharp`.

## What touches the network

| Command | Network use |
| --- | --- |
| `init` and `check` | None. |
| `route` with a file | None. |
| `route --profile` | Sends the two stop coordinates to a routing server and says which one first. |
| `bake` | Sends the bounding boxes of your stops to EOX and AWS and downloads the NASA Blue Marble. |
