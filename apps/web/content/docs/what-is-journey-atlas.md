---
title: What is Journey Atlas
description: A short story about why a globe is a better way to tell a trip than a list of photos.
order: 1
group: Start here
---

Imagine you came back from a trip with three cities and two long train rides and about four hundred photos. You want to show a friend what it was like. A photo album shows the places but it does not show how far apart they are. A map shows the distances but it does not tell the story. Journey Atlas puts both together on one page.

![A globe with a route drawn between three cities and a story card beside it](/img/ex-honeymoon.webp)

The reader scrolls down the page like they would on any article. While they scroll the globe turns and flies from one place to the next and a line grows along the route they travelled. A card on the side tells what happened in that place. When the reader reaches the end the camera pulls back and shows the whole trip at once.

## What you actually write

You do not write any 3D code. You write one JSON file, which is a plain text file with a very strict layout, and it holds two lists.

- The **stops** are the places. Each one has a name and a latitude and a longitude.
- The **chapters** are the cards of the story. Each one says which stop it is about and how you got there and what to say.

![A diagram showing a JSON file on the left turning into a globe with a route on the right](/img/anatomy.webp)

The package reads that file and does the rest. It places the camera and draws the route and types out your sentences one after the other. It also puts the whole story into the page as ordinary text so that screen readers and search engines can read it.

## Who it is for

Anyone with a journey to tell can use it. People have a trip diary or a family history in mind first. The same file format also works for a company timeline or a research expedition or a class lesson about trade routes. The [recipes page](/docs/recipes) has an idea for each of those.

## What it is not

It is not a mapping library for shops or delivery routes because it has no search and no live traffic. It is also not a video. Everything is generated in the reader's browser from your small file, which is why the whole story can weigh under two kilobytes before pictures.

## Where to go next

The [getting started page](/docs/getting-started) takes about five minutes. If you would rather play first then the [playground](/playground) lets you change a place and watch the globe follow.
