import type { Metadata } from "next";
import Link from "next/link";
import { BrowserFrame } from "@/components/BrowserFrame";
import { CodeBlock } from "@/components/CodeBlock";
import { PRESETS } from "@/lib/journeys";

export const metadata: Metadata = {
  title: "Examples",
  description:
    "Three complete journeys and three ways to present the same story, each one running live.",
};

const SNIPPETS: Record<string, { lang: string; code: string }> = {
  honeymoon: {
    lang: "json",
    code: `{
  "stops": {
    "rome": { "label": "Rome", "lat": 41.9, "lon": 12.5,
      "photos": [{ "url": "/journey/photos/rome.svg", "credit": "Illustration", "license": "CC0 1.0" }] }
  },
  "chapters": [
    { "stop": "rome", "mode": "flight", "when": "Days 1 to 5",
      "title": "Rome in the heat", "where": "Rome, Italy", "distance": "1,430 km",
      "lines": ["We ate our weight in cacio e pepe."],
      "view": { "stop": "rome", "range": 900, "tilt": 45 } }
  ]
}`,
  },
  roadtrip: {
    lang: "json",
    code: `{
  "modes": { "drive": { "label": "Drive", "emoji": "🚗", "icon": "map" } },
  "legs": [
    { "from": "bigsur", "to": "sb", "mode": "drive",
      "via": [[35.6, -121.15], [35.15, -120.65], [34.6, -120.45]] }
  ]
}`,
  },
  lifestory: {
    lang: "tsx",
    code: `<Journey
  content={content}
  assets={{ earthTexture: "/journey/earth.webp" }}
  narrator={spriteBuddyNarrator("/pets/index.json")}
/>`,
  },
};

const STORY: Record<string, string> = {
  honeymoon:
    "Two newlyweds fly to Rome and take trains to Florence and Venice. Every stop has a photo on its card, and the last chapter pulls the camera back so the whole route fits on screen. The distances on the cards were checked against the routes by the package itself.",
  roadtrip:
    "A week down the Pacific coast in a borrowed convertible. Cars are not a built in mode, so the file declares its own. Every leg follows the coast through a few waypoints, and a real trip would import the points from a recorded GPX track.",
  lifestory:
    "Nia grew up in Nairobi and studied in Manchester and now works in Singapore. This is the shape of an about page that lists places and years but wants to show how far apart they are. A buddy is the guide here.",
};

const VARIANTS = [
  {
    id: "night",
    title: "A night sky",
    body: "One prop lights the globe from a single side against a starry sky.",
    code: `<Journey content={content} assets={assets} theme="night" />`,
    lang: "tsx",
    query: "?theme=night",
  },
  {
    id: "flat",
    title: "A flat map",
    body: "This is what readers get without WebGL. You can also ask for it directly.",
    code: `<Journey content={content} assets={assets} renderer="flat" />`,
    lang: "tsx",
    query: "?renderer=flat",
  },
  {
    id: "sharp",
    title: "Sharp satellite tiles",
    body: "Streamed imagery for the whole planet. The credit has to stay on your page.",
    code: `<Journey content={content}\n  assets={{ earthTexture, tiles: EOX_SENTINEL_TILES, attribution }} />`,
    lang: "tsx",
    query: "?tiles=1",
  },
];

export default function Page() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="mb-16 max-w-3xl">
        <p className="pixel text-accent">Examples</p>
        <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.04] font-semibold tracking-tight">
          Three journeys and how they are made.
        </h1>
        <p className="mt-4 text-lg leading-8 text-fg-muted">
          Each window is the real component running one small file. Click inside and scroll or use
          the arrow keys to move through the story. The people and trips are made up and the
          pictures are illustrations drawn for this site.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-24">
        {PRESETS.map((p, i) => (
          <section
            key={p.id}
            id={p.id}
            className="grid scroll-mt-24 grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12"
          >
            <div className={`grid min-w-0 grid-cols-1 gap-5 ${i % 2 ? "lg:order-2" : ""}`}>
              <p className="pixel text-accent">{p.name}</p>
              <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight">
                {p.kind}
              </h2>
              <p className="text-lg leading-8 text-fg-muted">{STORY[p.id]}</p>
              <CodeBlock code={SNIPPETS[p.id]?.code ?? ""} lang={SNIPPETS[p.id]?.lang} />
              <p className="text-sm leading-6 text-fg-subtle">{p.note}</p>
              <div className="flex flex-wrap gap-3">
                <Link href="/playground" className="btn btn-quiet !min-h-11">
                  Edit it in the playground
                </Link>
              </div>
            </div>
            <div className={`min-w-0 ${i % 2 ? "lg:order-1" : ""}`}>
              <BrowserFrame url={`your-site.example/${p.id}`} href={`/embed/${p.id}`}>
                <iframe
                  src={`/embed/${p.id}`}
                  loading="lazy"
                  title={`${p.kind}, a live journey`}
                  className="block h-[480px] w-full border-0 bg-bg sm:h-[560px]"
                />
              </BrowserFrame>
            </div>
          </section>
        ))}
      </div>

      <div className="mt-28">
        <p className="pixel text-accent">One story, three presentations</p>
        <h2 className="mt-3 max-w-3xl font-display text-[clamp(1.8rem,3.6vw,2.8rem)] leading-[1.08] font-semibold tracking-tight">
          The same honeymoon in a different light.
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {VARIANTS.map((v) => (
            <section
              key={v.id}
              id={v.id}
              className="grid min-w-0 scroll-mt-24 grid-cols-1 content-start gap-4"
            >
              <BrowserFrame url="your-site.example" href={`/embed/honeymoon${v.query}`}>
                <iframe
                  src={`/embed/honeymoon${v.query}`}
                  loading="lazy"
                  title={`${v.title}, a live journey`}
                  className="block h-[380px] w-full border-0 bg-bg"
                />
              </BrowserFrame>
              <h3 className="font-display text-xl font-semibold tracking-tight">{v.title}</h3>
              <p className="leading-7 text-fg-muted">{v.body}</p>
              <CodeBlock code={v.code} lang={v.lang} />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
