---
title: Day and night
description: Switch the globe between sunlight and a starry night and match it to the mood of your story.
order: 9
group: Make it yours
---

The globe has two looks. In **day** the whole Earth is lit as if the sun were behind the camera. In **night** one side is lit and the other fades into shadow against a field of stars.

![The same journey in day on the left and night on the right](/img/night.webp)

```tsx
<Journey content={content} assets={assets} theme="night" />
```

## Choosing between them

Night suits stories that happen after dark or feel quiet such as a road trip that ends at sunset. Day is better when the reader needs to see coastlines and cities clearly such as a trip around several countries. The theme is a prop set in code because the page has no built in switch. If you want a switch then keep the theme in state and pass it down.

## Matching your own site

The globe fills its parent so your page decides the colours around it. The story card follows the theme of the globe and not the theme of your site. If your whole site is dark then `theme="night"` blends in best.

## Reduced motion and the flat map

Readers who ask their device for reduced motion get a globe that cuts to the next stop instead of flying. Readers without WebGL get the flat map. Both are covered on the [accessibility page](/docs/accessibility-and-privacy).
