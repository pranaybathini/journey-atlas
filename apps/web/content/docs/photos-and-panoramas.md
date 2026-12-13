---
title: Photos and panoramas
description: Put pictures on a place so the card shows them and a 360 photo opens as a sphere to look around in.
order: 5
group: Tell your story
---

Words tell a reader what happened but a photo shows them what it felt like. Any stop can hold a list of photos and the card of every chapter about that stop shows them.

![A story card with a photo of a city skyline above the text](/img/photo-card.webp)

## Adding a photo

Photos belong to the stop and not to the chapter. That way two chapters about the same place show the same pictures without repeating the list.

```json
"rome": {
  "label": "Rome", "lat": 41.9, "lon": 12.5,
  "photos": [
    { "url": "/journey/photos/rome.webp", "credit": "Your name", "license": "CC0 1.0" }
  ]
}
```

- `url` is where the picture lives. A path on your own site is best because it loads fast and cannot disappear.
- `credit` and `license` are shown with the picture. Use them whenever the picture is not yours.
- Keep photos about 1600 pixels wide and save them as WebP so the page stays light.

## A 360 degree photo

Set `"pano": true` on a photo that was taken with a 360 camera. It then opens as a sphere and the reader can drag to look around inside it.

```json
{ "url": "/journey/photos/medina-360.webp", "pano": true, "credit": "Your name" }
```

A panorama has to be an equirectangular image which means twice as wide as it is tall. Most 360 cameras and phone apps export exactly that.

## About the pictures on this site

The skyline pictures in the examples are small illustrations drawn for this site and released under CC0, which means anyone may copy and use them. They stand in for the photos you would add to your own trip.

## Where to find pictures

- Your own camera is the best source because the pictures belong to the story.
- Wikimedia Commons has many photos with clear licences. Always copy the credit line and the licence name.
- Never hotlink a picture from another site because it can change or vanish. Download it and serve it yourself.
