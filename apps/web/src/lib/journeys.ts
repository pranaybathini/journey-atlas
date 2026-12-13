import honeymoon from "../journeys/honeymoon.json";
import lifestory from "../journeys/lifestory.json";
import roadtrip from "../journeys/roadtrip.json";

export type Preset = {
  id: string;
  name: string;
  kind: string;
  blurb: string;
  content: unknown;
  /** Defaults used by the full-screen demo and the examples. */
  theme: "day" | "night";
  narrator: "pet" | "guide";
  note: string;
};

export const PRESETS: Preset[] = [
  {
    id: "honeymoon",
    name: "Trip diary",
    kind: "A honeymoon in three cities",
    blurb:
      "One chapter per city with flights and trains drawn between them. This is the smallest kind of story and the whole thing is one JSON file under 2 KB.",
    content: honeymoon,
    theme: "day",
    narrator: "guide",
    note: "Flights are drawn as arcs by themselves. Trains and roads follow a path you give them.",
  },
  {
    id: "roadtrip",
    name: "Road trip",
    kind: "The Pacific coast in a convertible",
    blurb:
      "A custom travel mode and a route that hugs the coast. The route points here were typed by hand and a real trip would import them from a GPX file.",
    content: roadtrip,
    theme: "night",
    narrator: "guide",
    note: "Run npx journey-atlas route ride.gpx --into src/journey.json --leg from:to to import a real track.",
  },
  {
    id: "lifestory",
    name: "Life story",
    kind: "Four cities across a career",
    blurb:
      "Where someone grew up and studied and worked. This is the shape of an about page that lists jobs and years but wants to show the distance between them.",
    content: lifestory,
    theme: "day",
    narrator: "pet",
    note: "The guide can be an emoji or an animated buddy from sprite-buddy.",
  },
];

export const preset = (id: string) => PRESETS.find((p) => p.id === id);
