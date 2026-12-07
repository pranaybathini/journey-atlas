# Content format

## Start here: the smallest story

Your story is one file. It has three parts: **stops** (places), **chapters** (the story, one card
each), and a **title**. Copy this, then change the words and numbers.

```json
{
  "schemaVersion": 1,
  "profile": { "title": "My Story", "subtitle": "Two places I love" },
  "stops": {
    "home": { "label": "Home", "lat": 51.5, "lon": -0.12 },
    "beach": { "label": "The beach", "lat": 36.7, "lon": -4.4 }
  },
  "chapters": [
    {
      "mode": "home", "when": "2020", "title": "Where I grew up", "where": "London",
      "lines": ["I grew up here."],
      "stop": "home", "view": { "stop": "home", "range": 2000, "tilt": 30 }
    },
    {
      "mode": "flight", "when": "2024", "title": "My favourite trip", "where": "Spain",
      "lines": ["I flew to the sea."],
      "stop": "beach", "view": { "stop": "beach", "range": 2000, "tilt": 30 }
    }
  ]
}
```

- `lat` and `lon` are the place's position. Find them by right-clicking a place in any map app.
- Each chapter's `stop` says which place it is about. The names must match the keys in `stops`.
- `mode` is how you got there (`flight`, `train`, `walk` ...). The full list is [below](#modes-and-icons).
- `range` is how high the camera floats, in kilometres. Smaller is closer.
- Two chapters in a row get a route drawn between them automatically.

Check your file any time: `npx journey-atlas check src/journey.json`. It says in plain words what is
wrong. Everything below is the full list of what you can add.

---

# Reference

A journey is one JSON document. `parseContent` validates it (and `compileJourney` compiles it); a
generated [JSON Schema](../packages/journey-atlas/schema/journey.schema.json) is published for editors.
Point your editor at it with `"$schema"` or your settings. A working example is
[`apps/demo/content/journey.json`](../apps/demo/content/journey.json).

Everything is plain data: titles and lines are shown as text, never as HTML. URLs must be `http:` or
`https:`, or a root-relative path such as `/photos/a.jpg`.

## Top level

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | `1` | Required. Bumps when the format changes incompatibly. |
| `profile` | object | `title` (required, becomes the page `h1`), `subtitle`, `links[]` of `{label, url}` shown on the last chapter. |
| `stops` | record | Places, keyed by an id of lowercase `a-z`, `0-9` and `-` only (`bangalore`, `new-york`; not `Bangalore` or `new_york`). The id is never shown; `label` is. |
| `chapters` | array | At least one. The narrated story, in order. |
| `legs` | array | Optional. Routes drawn between stops. Derived from consecutive chapters when omitted. |
| `areas` | array | Optional. Region names drawn on the map: `{id, label, lat, lon}`. |
| `modes` | record | Optional. Your own travel modes: `{label, emoji, icon?}`. Ids must not reuse a built-in one. |

## `stops`

`label`, `lat` (-90..90), `lon` (-180..180) are required. Optional: `short` (label used on narrow
screens), `icon` (a name from the list below, default a map pin), `labelSide` (`left` or `right`,
default `right`), and `photos[]` of `{url, credit?, license?, pano?, lat?, lon?}`. Set `pano: true` for
an equirectangular 360 degree photo, which opens as a sphere you can look around in.

## `chapters`

| Field | Notes |
| --- | --- |
| `mode` | A built-in or declared mode id. |
| `when`, `title`, `where` | Strings shown on the card. |
| `lines` | At least one string; typed out one after another. |
| `stop` | Optional. The place this chapter is about; its photos appear on the card. |
| `view` | Where the camera looks; see below. |
| `tools`, `distance` | Optional tags and a distance string. |
| `poses` | Optional. The narrator's gesture per line: `wave`, `point`, `thumbsUp`, `yes`, `idle`, `dance`. |

Scrolling moves through the chapters, one screen each. The camera flies between each chapter's `view`.

### `view`

- `"world"`: the whole Earth, turned to face the first stop.
- `"fit"`: centred on all your stops, backed off just far enough to show every one. Use it for the
  overview of a journey that stays in one country or region; `"world"` would show it as a few
  pixels. Falls back to the whole Earth when the stops are too far apart to share one face of it.
- `{ "lat", "lon", "range", "tilt" }`: an explicit camera. `range` is kilometres from the ground and
  `tilt` is degrees from straight down (0..90).
- `{ "stop", "range", "tilt", "offset"? }`: centred on a stop. `offset: { toward, fraction }` slides the
  centre part of the way to another stop, to keep a whole leg in frame.

## `legs`

`from`, `to`, `mode` are required. Everything else has a default:

| Field | Default |
| --- | --- |
| `chapters` | `[i-1, i]` for the first chapter `i` that arrives at `to`. The leg draws while the reader scrolls across this range. |
| `via` | none. `[[lat, lon], ...]` stations: the leg follows them like a railway or road, hugging the ground. |
| `arc` | `0.08` of the leg's length for legs of 100 km or more; `0` for shorter ones and for `via` legs. |
| `bend` | `0`. Pushes the path sideways, positive to the left of travel. |
| `km` | The real length (great circle, or along `via`). Shown on the odometer. |

Legs must be sorted by starting chapter.

### Real routes for trains, roads and walks

Flights need nothing: the arc is computed. A train, bus or walk should follow the real path, which
is the `via` list. Do not type it by hand; import it from a recorded or planned route. Export a
GPX or GeoJSON file (from a fitness app, a route planner, or an OpenStreetMap-based router such as
OSRM or Valhalla), then:

```sh
npx journey-atlas route ride.gpx --into src/journey.json --leg marrakesh:nairobi
```

For roads, paths and cycle routes you can ask a routing service instead of exporting a file:

```sh
npx journey-atlas route --into src/journey.json --leg lisbon:marrakesh --profile foot
```

`--profile` is `car`, `foot` or `bike`. This sends the coordinates of the leg's two stops, and
nothing else, to the public OpenStreetMap routing service (fair use only, and it says so before
sending). Use `--server https://your-osrm.example` to ask your own OSRM instead. It cannot route
trains, so export a GPX for rail. It refuses redirects and leaves your file untouched on any failure.

The file import thins the track to at most 200 points (`--max`) that keep its shape, drops its two ends (the
leg's own stops), checks the ends are near those stops, validates the result and writes it into the
leg. Without `--into` it prints the list. In code, use `parseGpx`, `parseGeoJson` and `routeToVia`
from `journey-atlas`. Files are scanned for coordinates only, never executed or run through an XML parser.

## Modes and icons

Built-in modes: `intro`, `home`, `walk`, `bicycle`, `bus`, `train`, `flight`, `remote`, `overview`.
Icon names: `house`, `school`, `graduation-cap`, `building-2`, `notebook-pen`, `map-pin`, `plane`,
`train-front`, `bus`, `bike`, `footprints`, `laptop`, `sparkles`, `map`, `briefcase`, `mountain`,
`camera`, `heart`.

## The overview chapter

End with a chapter whose `mode` is `overview` and `view` is `"fit"` (or `"world"` for a journey around the globe) to show the whole journey. The
button before it reads **Overview**. If some stop would be over the horizon on the 3D globe, the
page shows the flat map for that chapter, so every stop and route is on screen.

## Checking your content

`npx journey-atlas check src/journey.json` validates the file and lists things that are valid but look
wrong: a chapter whose written `distance` disagrees with the route its leg actually draws (the
odometer would contradict your card), a `distance` on a chapter no leg arrives at, and stops nothing
uses. `--strict` exits with an error if there is anything to report, for CI. In code: `lintJourney`.

## Errors

Invalid content throws a `JourneyContentError` whose `issues` each have a dotted `path`
(`chapters.2.stop`) and a readable `message`. Unknown stops, modes and bad chapter ranges are all
caught before anything is drawn.
