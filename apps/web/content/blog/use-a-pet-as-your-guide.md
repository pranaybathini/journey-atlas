---
title: Use an animated buddy as your guide
description: Swap the default emoji for an animated Sprite Buddy character that gestures along with your story.
date: 2026-12-13
cover: /img/atlas-guide.webp
---

The guide on each card is an emoji unless you choose otherwise. That is fine for a quiet story. A character that waves and points as the globe turns gives a journey more personality though and readers remember it. Journey Atlas can use a buddy from its sister package Sprite Buddy.

![A small buddy next to a story card pointing at the globe](/img/atlas-guide.webp)

## Two packages and one idea

[Sprite Buddy](https://spritebuddy.pranaybathini.com) is a separate free package that puts an animated buddy in the corner of any website. It reads a single picture that holds rows of animation frames. Journey Atlas ships a small adapter that lets the same buddy sit beside your story cards. You can try the buddy on its own on the Sprite Buddy site and then bring it here.

## Wire it up

```sh
npm i sprite-buddy
```

```tsx
import { spriteBuddyNarrator } from "journey-atlas/sprite-buddy";

const narrator = useMemo(() => spriteBuddyNarrator("/pets/index.json"), []);
<Journey content={content} assets={assets} narrator={narrator} />
```

The `useMemo` matters because a new narrator on every render would restart the buddy every time the page updates.

## Tell it how to move

Each chapter can have a `poses` list with one word for each line.

```json
{ "lines": ["We landed late.", "Then we found the best pasta of the trip."],
  "poses": ["idle", "thumbsUp"] }
```

The words are `wave` and `point` and `thumbsUp` and `yes` and `idle` and `dance`. A good habit is to wave on the first line of a story and keep the rest calm so the gestures still feel special.

## Where to go next

The [buddy guide docs](/docs/pet-guide) have the details and Sprite Buddy has a page on [making your own buddy](https://spritebuddy.pranaybathini.com/docs/make-your-own-pet) if you want a character that is yours.
