---
title: Why my about page needed a globe
description: A list of jobs and years says nothing about the distance between the places in it, so I built something that shows it.
date: 2026-12-13
cover: /img/ex-lifestory.webp
---

My about page used to be a list of jobs and years. It was accurate and it was dull, and the longer I looked at it the more I noticed what it left out. A list says nothing about the distance between the places in it. Moving to a different continent is a very different thing from moving across town, yet on a page of text both look like one more line.

![A life story told on a globe with a card about the city where the story begins](/img/ex-lifestory.webp)

## The idea

I wanted readers to scroll and watch a globe fly from city to city. The distance would then be something they felt while they scrolled and not something I had to explain. That became Journey Atlas, a React package where the story is a plain text file and the library does the flying.

## What a reader sees

The page opens on the first city with a short card. Each time the reader scrolls the camera lifts off and crosses to the next place while a line draws itself along the way. When they reach the end the camera pulls back and every place is on screen at once.

A reader who has never visited any of those cities still understands that the move from Nairobi to Manchester was a long one because the globe spent time crossing the sky to get there.

## What I did not want to write

Most globe demos need a person who knows 3D graphics. I am not that person and most people with a story to tell are not either. So the story is a small file of places and sentences. There are no cameras to place and no animations to time. The package reads the file and works out the rest.

## Who else might want this

I wrote it for my own about page first. Then I realised that a trip diary and a family history and a company timeline all have the same shape. They are lists of places with a few sentences each. If you have one of those then the [getting started guide](/docs/getting-started) will have you looking at your own globe in about five minutes.
