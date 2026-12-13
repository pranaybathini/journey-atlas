---
title: A buddy as your guide
description: Swap the emoji guide for an animated buddy from Sprite Buddy that waves and points as the story moves.
order: 11
group: Make it yours
---

Every story card has a guide beside it. By default that guide is an emoji, which is simple and loads instantly. If you want more personality then the sister package Sprite Buddy can play an animated buddy in that spot.

![A small buddy waving next to a story card on the globe](/img/atlas-guide.webp)

[Sprite Buddy](https://spritebuddy.pranaybathini.com) is a separate free package by the same author. It turns one picture with rows of animation frames into a character. Journey Atlas ships a small adapter so the two work together without any glue code from you.

## Setting it up

```sh
npm i sprite-buddy
```

```tsx
import { Journey } from "journey-atlas/react";
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";
import { useMemo } from "react";

export default function Page() {
  const narrator = useMemo(() => spriteBuddyNarrator("/pets/index.json"), []);
  return <Journey content={content} assets={assets} narrator={narrator} />;
}
```

The path points at the folder of buddies that Sprite Buddy created for your site. Its [getting started guide](https://spritebuddy.pranaybathini.com/docs/getting-started) shows how to make it.

## Making the buddy gesture

Each chapter can say how the buddy should move for each line it speaks. Put a `poses` list on the chapter with one word per line.

```json
{ "lines": ["We landed late.", "Then we found the best pasta of the trip."],
  "poses": ["idle", "thumbsUp"] }
```

The words are `wave` and `point` and `thumbsUp` and `yes` and `idle` and `dance`. Lines without a pose stay idle.

## Keep the adapter stable

Create the narrator once with `useMemo` or at module level. If it is rebuilt on every render the buddy restarts its animation each time the page updates.

## Choosing a buddy

Sprite Buddy ships two original buddies named Blip and Ember under the CC0 licence. You can also draw your own. The Sprite Buddy docs have a page called [make your own buddy](https://spritebuddy.pranaybathini.com/docs/make-your-own-pet) for that.
