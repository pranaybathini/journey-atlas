---
title: A night sky for a road trip
description: How the night theme changes the mood of a story and when it helps.
date: 2026-12-13
cover: /img/night.webp
---

I built the road trip example three times before it felt right. The story was good and the route was right and still the globe looked like a school atlas. The change that fixed it was one word.

![The same coastline in the night theme with only one side of the Earth lit](/img/night.webp)

## One prop

```tsx
<Journey content={content} assets={assets} theme="night" />
```

With `night` the globe is lit from one side the way the real Earth is. The other half falls into shadow and the background fills with stars. Suddenly the camera moves with some drama because the light changes as it turns.

## When it helps

Night suits quiet stories and stories that end at the end of the day. A road trip that finishes at sunset is a good example. It also suits sites that are already dark because the globe blends in with the rest of the page.

Day is better when the reader has to read the map. If your story crosses many countries and the reader needs to see coastlines and borders then the evenly lit Earth is easier on the eyes.

## It is a choice in code

The page does not have a day and night switch for readers. You choose the theme in code. If you want to offer a switch then keep the theme in state and pass it down. The [playground](/playground) has a day and night button that does exactly that so you can see the effect on any story.

See the [day and night docs](/docs/themes-and-night) for more.
