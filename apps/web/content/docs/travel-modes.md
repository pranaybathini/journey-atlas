---
title: Travel modes and icons
description: The built in ways of getting around and how to declare your own such as a car or a ferry.
order: 7
group: Tell your story
---

Each chapter has a `mode` which says how you arrived. The mode decides the little icon and the way the route is drawn. A flight is a high arc and a walk is a low line that hugs the ground.

## The built in modes

| Mode | Used for |
| --- | --- |
| `intro` | The opening card before the journey starts. |
| `home` | A place you live in or came from. |
| `walk` and `bicycle` and `bus` and `train` | Ground travel that follows the path you give it. |
| `flight` | A high arc between two places. |
| `remote` | A chapter about a place you worked from or lived in without a trip to it. |
| `overview` | The last card that shows everything at once. |

## Declaring your own

A car is not on the list on purpose because there are many kinds of road trip. Declare it in the file and then use it like any other mode.

```json
"modes": {
  "drive": { "label": "Drive", "emoji": "🚗", "icon": "map" },
  "ferry": { "label": "Ferry", "emoji": "⛴️" }
}
```

A chapter or a leg can now say `"mode": "drive"`. The `icon` is optional and names one of the built in drawn icons. When you leave it out the emoji is used.

## Tools and tags

The `tools` field of a chapter is a short list of words shown as tags on the card. Trip diaries often use it for the things you carried and a career timeline can use it for the technologies of that period.
