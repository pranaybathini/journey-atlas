# How to write a journey

This guide takes you from an empty file to a finished story, one small step at a time. You don't
need to code. You write places and words in one file, and the globe does the flying.

Already have a file and want every field? See the [content format reference](content-format.md).
Haven't installed it yet? Start with the [README](../README.md).

## The idea in 30 seconds

Your story is **one file**, `src/journey.json`. It has three parts:

| Part | What it is | Think of it as |
| --- | --- | --- |
| `stops` | The places, each with a name and a position | A list of pins on a map |
| `chapters` | The story, one card per chapter, in order | The pages of a book |
| `profile` | The title of the whole story | The cover |

Readers scroll. For each chapter the camera flies to a place and the card tells what happened there.
Between two chapters, a route is drawn for you.

## Step 1: pick your places

Write down the places in the order the story visits them. For each one you need a name and its
position (`lat` and `lon`).

**To find a position:** right-click the place in Google Maps or Apple Maps. The two numbers that
appear are the latitude and longitude. Copy them as they are. West of Greenwich and south of the
equator are negative numbers (`-0.12`, `-33.9`), and that is correct.

```json
"stops": {
  "home":   { "label": "Home",   "lat": 51.5,  "lon": -0.12 },
  "lisbon": { "label": "Lisbon", "lat": 38.72, "lon": -9.14 }
}
```

The key (`home`, `lisbon`) is an id you choose. Use only lowercase letters, numbers and dashes
(`new-york`, not `New York` or `new_york`). Readers never see the id. They see the `label`.

## Step 2: write one chapter per place

A chapter is one card. Here is a full one, with what each line does:

```json
{
  "mode": "flight",
  "when": "June 2024",
  "title": "Landing in Lisbon",
  "where": "Portugal",
  "lines": [
    "The plane came in over the river.",
    "I had one bag and no plan."
  ],
  "stop": "lisbon",
  "view": { "stop": "lisbon", "range": 1500, "tilt": 30 }
}
```

| Field | What to write |
| --- | --- |
| `mode` | How you got here: `flight`, `train`, `bus`, `bicycle`, `walk`, `remote`, or `home` for where you started. Full list in the [reference](content-format.md#modes-and-icons). |
| `when` | Any text: `"2019"`, `"Summer 2021"`, `"Day 3"`. |
| `title` | The card's heading. |
| `where` | A place name shown under the title. |
| `lines` | The story. Each line is typed out after the one before. Keep each to a sentence or two. |
| `stop` | Which place this is about. It must match a key in `stops`. |
| `view` | Where the camera looks. See Step 3. |

Text is shown as plain text, never as web code, so you can type `<`, `&` and quotes freely.

## Step 3: choose how close the camera is

`view` has three numbers worth knowing:

- `range` is how high the camera floats above the ground, in **kilometres**. Smaller is closer.
- `tilt` is the angle: `0` looks straight down, `60` looks toward the horizon. `30` is a good start.
- `stop` is which place to look at.

| I want to show... | Use `range` about |
| --- | --- |
| A whole country or a long flight | `3000` to `6000` |
| A region or a city and its surroundings | `500` to `1500` |
| A single city, close up | `100` to `400` |

Sharp pictures at close range need a little setup. The default Earth picture turns soft below about
1000 km. See [Sharp, high-quality pictures](../README.md#sharp-high-quality-pictures), which also
covers streaming sharp tiles for the whole planet with `assets.tiles`.

The camera turns to face the way the journey is heading, toward the next chapter. From very high up,
the map stays with north at the top.

## Step 4: start and finish

A good story has a clear opening and ending.

- **Open** with a chapter whose `mode` is `intro` or `home`. It sets the scene.
- **Close** with a chapter whose `mode` is `overview` and `"view": "fit"`. The camera backs off to
  show every place you visited, and the button before it reads **Overview**. Use
  `"view": "world"` instead if your places are spread across the globe.

An overview chapter needs no `stop`:

```json
{
  "mode": "overview",
  "when": "Now",
  "title": "The whole trip",
  "where": "Europe and Africa",
  "lines": ["Three countries, one summer."],
  "view": "fit"
}
```

## Step 5: check your work

```sh
npx journey-atlas check src/journey.json
```

It reads your file and says in plain words what's wrong, and which chapter and field to fix. Run it
after every few edits. It also warns about things that are valid but look wrong, such as a place no
chapter uses, or a written `distance` that doesn't match the drawn route.

### The mistakes people make most

| What you see | The fix |
| --- | --- |
| `stop` names a place that doesn't exist | The `stop` in the chapter must match a key in `stops` exactly, including dashes and case. |
| An id is rejected | Ids are lowercase letters, numbers and dashes only. |
| The globe looks at the wrong side of the Earth | `lat` and `lon` are swapped, or a minus sign is missing. `lat` comes first. |
| A trailing comma error | JSON has no comma after the last item in a list or object. |
| The camera is inside a blur | `range` is too small for the picture quality you have. Raise it, or add sharp imagery. |

## Step 6: make it richer (all optional)

Add these one at a time. Run `check` after each.

**Photos on a place.** The photo shows on the card of any chapter whose `stop` is that place.

```json
"lisbon": {
  "label": "Lisbon", "lat": 38.72, "lon": -9.14,
  "photos": [{ "url": "/photos/lisbon.jpg", "credit": "Me" }]
}
```

Put image files in your app's `public/photos/` folder. Add `"pano": true` for a 360 degree photo that
readers can look around in.

**Links on the last card.** Good for "find me here":

```json
"profile": {
  "title": "My Summer",
  "subtitle": "Three countries",
  "links": [{ "label": "My blog", "url": "https://example.com" }]
}
```

**A real road, train or hike.** Flights are drawn as arcs by themselves. For anything on the ground,
import a recorded route from a GPX file, which most fitness apps and route planners can export:

```sh
npx journey-atlas route ride.gpx --into src/journey.json --leg lisbon:marrakesh
```

Or ask a routing service for a road or path: `npx journey-atlas route --into src/journey.json
--leg lisbon:marrakesh --profile foot`. The [reference](content-format.md#real-routes-for-trains-roads-and-walks)
explains what it sends first.

**Your own travel mode.** Missing something like `ferry`? Declare it:

```json
"modes": { "ferry": { "label": "Ferry", "emoji": "⛴️" } }
```

Then use `"mode": "ferry"` in a chapter.

**Gestures for the guide.** Add `"poses": ["wave", "point"]` to a chapter, one per line.

## A complete small journey

Copy this, change the words, run `check`. It uses everything from Steps 1 to 4.

```json
{
  "schemaVersion": 1,
  "profile": { "title": "My Summer", "subtitle": "London, Lisbon, Marrakesh" },
  "stops": {
    "london":    { "label": "London",    "lat": 51.5,  "lon": -0.12 },
    "lisbon":    { "label": "Lisbon",    "lat": 38.72, "lon": -9.14 },
    "marrakesh": { "label": "Marrakesh", "lat": 31.63, "lon": -8.0 }
  },
  "chapters": [
    {
      "mode": "home", "when": "June 2024", "title": "Where it began", "where": "London",
      "lines": ["I packed one bag and left on a Friday."],
      "stop": "london", "view": { "stop": "london", "range": 1500, "tilt": 30 }
    },
    {
      "mode": "flight", "when": "June 2024", "title": "Landing in Lisbon", "where": "Portugal",
      "lines": ["The plane came in over the river.", "I stayed for two weeks."],
      "stop": "lisbon", "view": { "stop": "lisbon", "range": 1200, "tilt": 30 }
    },
    {
      "mode": "flight", "when": "July 2024", "title": "Across the sea", "where": "Morocco",
      "lines": ["A short flight south and everything changed."],
      "stop": "marrakesh", "view": { "stop": "marrakesh", "range": 1200, "tilt": 30 }
    },
    {
      "mode": "overview", "when": "Now", "title": "The whole trip", "where": "Europe and Africa",
      "lines": ["Three cities, one summer."],
      "view": "fit"
    }
  ]
}
```

## Where to go next

- Every field and option: [content format reference](content-format.md).
- A big working story to copy from: [`apps/demo/content/journey.json`](../apps/demo/content/journey.json).
- Test your story on a fresh app: [Try it like a user](try-it.md).
