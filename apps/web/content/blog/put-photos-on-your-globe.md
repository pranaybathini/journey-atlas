---
title: Put photos on your globe
description: Add a picture to a place and open a 360 photo as a sphere the reader can look around in.
date: 2026-12-13
cover: /img/photo-card.webp
---

Words are good at telling people what happened and pictures are good at telling them what it felt like. A story card with a photo of the actual skyline makes the next sentence land harder. Journey Atlas lets every place carry as many photos as you like.

![A story card with an illustration of a city skyline above the text](/img/photo-card.webp)

## Photos belong to places

You attach photos to the stop and not to the chapter. This is handy because a place often appears twice. The first time you arrive and the second time you pass through again. Both cards show the same pictures without you writing them twice.

```json
"venice": {
  "label": "Venice", "lat": 45.44, "lon": 12.32,
  "photos": [
    { "url": "/journey/photos/venice.webp", "credit": "Your name", "license": "CC0 1.0" }
  ]
}
```

## Look after your pictures

Resize photos to about 1600 pixels wide and save them as WebP because large pictures make a page slow. Serve them from your own site and do not link to another website because the picture may move or disappear.

When a photo is not yours write the credit and the licence into the file. They are shown next to the picture. Wikimedia Commons is a good place to look for pictures with clear licences.

## About the pictures in the examples

The examples on this site use small illustrations that were drawn for it and released under CC0. They are not photographs and they do not pretend to be. They show the right layout so you can see where your own pictures will go.

## Spherical photos

Some cameras take 360 degree photos. Mark one with `"pano": true` and the card gets a button that opens it as a sphere. The reader drags to look up and down and all around. The image must be an equirectangular picture which means twice as wide as it is tall and most 360 cameras export exactly that.

```json
{ "url": "/journey/photos/medina-360.webp", "pano": true, "credit": "Your name" }
```

The [photos and panoramas docs](/docs/photos-and-panoramas) have the full list of fields.
