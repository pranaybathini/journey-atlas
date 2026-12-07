// journey-atlas init: the files a new project needs, and the lines to paste.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const STARTER = {
  schemaVersion: 1,
  profile: { title: "My Journey", subtitle: "Where I have been, one chapter at a time." },
  stops: {
    start: { label: "Where it began", lat: 51.5072, lon: -0.1276, icon: "house" },
    next: { label: "The next place", lat: 48.8566, lon: 2.3522, icon: "map-pin" },
  },
  chapters: [
    {
      mode: "intro",
      when: "Long ago",
      title: "Where it began",
      where: "London",
      stop: "start",
      view: { stop: "start", range: 1800, tilt: 35 },
      lines: ["Replace this with your story.", "One chapter per place."],
      poses: ["wave", "idle"],
    },
    {
      mode: "train",
      when: "Later",
      title: "The next place",
      where: "Paris",
      stop: "next",
      view: { stop: "next", range: 1500, tilt: 35 },
      lines: ["Scroll or press the right arrow to move on."],
    },
    {
      mode: "overview",
      when: "Always",
      title: "The whole road",
      where: "Everywhere",
      view: "fit",
      lines: ["Every step led here."],
    },
  ],
};

export function init(v) {
  const root = v.dir ?? ".";
  const pub = join(root, v.public ?? "public");
  const content = join(root, v.content ?? "src/journey.json");
  const here = dirname(fileURLToPath(import.meta.url));

  mkdirSync(join(pub, "journey"), { recursive: true });
  const earth = join(pub, "journey", "earth.webp");
  if (existsSync(earth)) console.log(`kept   ${earth}`);
  else {
    copyFileSync(join(here, "..", "assets", "earth.webp"), earth);
    console.log(`wrote  ${earth}  (NASA Blue Marble, public domain)`);
  }
  if (existsSync(content)) console.log(`kept   ${content}`);
  else {
    mkdirSync(dirname(content), { recursive: true });
    writeFileSync(content, `${JSON.stringify(STARTER, null, 2)}\n`);
    console.log(`wrote  ${content}`);
  }

  console.log(`
Next:

1. Install the peers (these exact majors):
     npm i react react-dom three@0.170 @react-three/fiber@9 @react-three/drei@10 framer-motion@12
   and Tailwind v4 if you do not have it.

2. In your main CSS, after the Tailwind import:
     @import "tailwindcss";
     @import "journey-atlas/styles.css";

3. In your page:
     import { Journey } from "journey-atlas/react";
     import content from "./journey.json";
     const assets = { earthTexture: "/journey/earth.webp" };
     export default function Page() {
       return <Journey content={content} assets={assets} />;
     }

4. The world picture is soft when zoomed in close. The starter story keeps the camera far enough
   away to look fine. To zoom in on a city (a smaller "range" in a chapter's view), first bake
   sharp satellite pictures around your stops:
     npm i -D sharp && npx journey-atlas bake ${v.content ?? "src/journey.json"}

5. The guide is an emoji by default. For an animated pet, see "The narrator" in the README.
`);
}
