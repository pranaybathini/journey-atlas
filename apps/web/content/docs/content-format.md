---
title: Content format
description: The smallest story first and then every field of stops and chapters and legs.
order: 4
group: Tell your story
---

Your story is one file with three parts. The **stops** are places. The **chapters** are the story with one card each. The **profile** holds the title. Everything else is optional and has a sensible default.

![How stops and chapters and legs fit together to make one story](/img/anatomy.webp)

## The smallest story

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

- `lat` and `lon` are the position of the place. You can find them by right clicking a place in any map app.
- The `stop` of a chapter names a place and must match a key in `stops`.
- `mode` is how you got there. The built in modes are `intro` and `home` and `walk` and `bicycle` and `bus` and `train` and `flight` and `remote` and `overview`.
- `range` is how high the camera floats in kilometres so a smaller number is closer.
- Two chapters in a row get a route drawn between them automatically.

## Top level

| Field | Notes |
| --- | --- |
| `schemaVersion` | Required and currently `1`. |
| `profile` | `title` is required and becomes the page heading. `subtitle` and `links[]` of `{label, url}` are optional and the links show on the last chapter. |
| `stops` | Places keyed by an id of lower case letters and digits and dashes. The id is never shown and the `label` is. |
| `chapters` | At least one. The narrated story in order. |
| `legs` | Optional. Routes drawn between stops and derived from consecutive chapters when left out. |
| `areas` | Optional. Region names drawn on the map as `{id, label, lat, lon}`. |
| `modes` | Optional. Your own travel modes as `{label, emoji, icon?}`. |

## Stops

A stop needs a `label` and a `lat` from -90 to 90 and a `lon` from -180 to 180. You can add `short` for narrow screens and `icon` and `labelSide` which is `left` or `right`. The `photos[]` list holds pictures for the place and has its own page called [photos and panoramas](/docs/photos-and-panoramas).

## Chapters

| Field | Notes |
| --- | --- |
| `mode` | A built in or declared mode id. |
| `when` and `title` and `where` | Strings shown on the card. |
| `lines` | At least one string. They are typed out one after another. |
| `stop` | Optional. The place this chapter is about. Its photos appear on the card. |
| `view` | Where the camera looks. |
| `tools` and `distance` | Optional tags and a distance string. |
| `poses` | Optional. The gesture of the guide for each line from `wave` and `point` and `thumbsUp` and `yes` and `idle` and `dance`. |

## The view

The view decides where the camera is while a chapter is on screen.

![The same journey seen with the world view on the left and the fit view on the right](/img/view-compare.webp)

- `"world"` shows the whole Earth turned to face the first stop. Use it when the journey goes around the globe.
- `"fit"` centres on all your stops and backs off just far enough to show every one. Use it for a journey inside one country or one region such as a trip around Europe.
- `{ lat, lon, range, tilt }` is an explicit camera. `tilt` is in degrees from straight down.
- `{ stop, range, tilt, offset? }` centres on a stop. The `offset` slides the centre part of the way to another stop so a whole leg stays in frame.

The most common mistake is using `"world"` on a trip that stays inside Europe. The globe then faces the first stop and the other cities end up over the horizon. Choose `"fit"` for the overview chapter in that case.

## Legs

A leg needs `from` and `to` and `mode`. The rest has defaults. Use `via` for a list of `[lat, lon]` points when a train or a road should follow a path instead of an arc. Use `arc` and `bend` to shape a curve and `km` to override the length. Legs must be sorted by their starting chapter.

## The overview chapter

End with a chapter whose `mode` is `overview` and whose `view` is `"fit"`. Use `"world"` only for a journey around the globe. The button before it reads Overview.

## Checking your file

`npx journey-atlas check src/journey.json` validates the file and lists things that are valid but look wrong. The [playground](/playground) runs the same validation in your browser as you type.
