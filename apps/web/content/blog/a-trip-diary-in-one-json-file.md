---
title: A trip diary in one small JSON file
description: Walk through the smallest useful journey and see how stops and chapters fit together.
date: 2026-12-13
cover: /img/ex-honeymoon.webp
---

The best way to understand Journey Atlas is to write a very small story and look at what each part does. The honeymoon example on the [examples page](/examples#honeymoon) covers four places in a single file under 2 KB, and this post builds a smaller one from nothing.

![The honeymoon example with a route between Rome and Florence](/img/ex-honeymoon.webp)

## First a word about JSON

JSON is a way of writing information as plain text that both people and programs can read. Names go in quotes and a pair of curly brackets holds a group of things. If you have ever filled in a form with labels and answers then JSON is the same idea written down. You can write it in any text editor.

## Stops are places

A stop is a place with a label and a position. The position is two numbers called latitude and longitude. Latitude says how far north or south you are and longitude says how far east or west. Right clicking a place in any map app shows both numbers.

```json
"stops": {
  "rome": { "label": "Rome", "lat": 41.9, "lon": 12.5 },
  "florence": { "label": "Florence", "lat": 43.77, "lon": 11.25 }
}
```

The key such as `rome` is only a name for your own use and it is never shown. That is why `new-york` works as a key and `New York` does not.

## Chapters are the story

A chapter is one card. It says which stop it is about and how you got there and what happened.

```json
{
  "mode": "train", "when": "Days 6 to 9", "title": "Florence and the hills",
  "where": "Florence, Italy",
  "lines": ["We climbed up to the dome and the whole city went orange."],
  "stop": "florence",
  "view": { "stop": "florence", "range": 900, "tilt": 45 }
}
```

The `mode` of `train` tells the globe to draw the route from the previous chapter as a train line. The `view` says the camera should float 900 kilometres above Florence and look at it from an angle. A smaller `range` means closer.

## Let the package check your work

```sh
npx journey-atlas check src/journey.json
```

The command reads the file and tells you in plain words if a field is missing or if something valid looks odd. One thing it catches is a distance that you wrote on a card that does not match the route drawn on the globe. That is useful because it is an easy number to get wrong.

## Finish with the whole trip

End with a chapter in `overview` mode. Use `"fit"` for the view when the trip stays in one region because it backs off just far enough to show every stop. The post called [choosing the right view](/blog/choose-the-right-view) explains why.

## Try it

Open the [playground](/playground) and change a city name or a latitude. The globe follows as soon as the file is valid.
