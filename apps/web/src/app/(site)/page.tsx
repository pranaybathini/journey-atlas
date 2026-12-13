import Link from "next/link";
import { BrowserFrame } from "@/components/BrowserFrame";
import { CodeBlock } from "@/components/CodeBlock";
import { CopyCommand } from "@/components/CopyCommand";
import { JsonLd } from "@/components/JsonLd";
import { INSTALL, site } from "@/lib/site";

const STEPS = [
  {
    title: "List your places and the words",
    body: "A stop is a place with a latitude and a longitude. A chapter is one card of the story and it says which stop it is about and how you got there. That is the whole file.",
    lang: "json",
    code: `{
  "schemaVersion": 1,
  "profile": { "title": "My Story" },
  "stops": {
    "home": { "label": "Home", "lat": 51.5, "lon": -0.12 },
    "beach": { "label": "The beach", "lat": 36.7, "lon": -4.4 }
  },
  "chapters": [
    { "mode": "home", "when": "2020", "title": "Where I grew up", "where": "London",
      "lines": ["I grew up here."],
      "stop": "home", "view": { "stop": "home", "range": 2000, "tilt": 30 } },
    { "mode": "flight", "when": "2024", "title": "My favourite trip", "where": "Spain",
      "lines": ["I flew to the sea."],
      "stop": "beach", "view": { "stop": "beach", "range": 2000, "tilt": 30 } }
  ]
}`,
  },
  {
    title: "Check it in plain words",
    body: "The check command names the chapter and the field to fix. It also warns when a distance you wrote on a card disagrees with the route that is actually drawn on the globe.",
    lang: "bash",
    code: `npx journey-atlas init
npx journey-atlas check src/journey.json`,
  },
  {
    title: "Put the component on a page",
    body: "In Next.js this works exactly as written with no use client line. The whole story is also in the page as text, so screen readers and search engines can read it.",
    lang: "tsx",
    code: `import { Journey } from "journey-atlas/react";
import content from "@/journey.json";

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}`,
  },
];

const USES = [
  ["A trip diary or a honeymoon", "/examples#honeymoon"],
  ["A road trip or a hike with a real route", "/examples#roadtrip"],
  ["A life story or an about page", "/examples#lifestory"],
  ["A family history or a migration story", "/docs/recipes"],
  ["A company or product timeline", "/docs/recipes"],
  ["An expedition or a research cruise", "/docs/recipes"],
  ["A class lesson on explorers or trade routes", "/docs/recipes"],
];

export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareSourceCode",
          name: site.name,
          description: site.description,
          codeRepository: site.githubUrl,
          programmingLanguage: "TypeScript",
          license: "https://opensource.org/licenses/MIT",
          author: { "@type": "Person", name: "pranaybathini", url: site.homeUrl },
        }}
      />

      <section className="graticule border-b border-line">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 lg:py-20">
          <div className="min-w-0">
            <p className="pixel text-accent">Open source · MIT · v{site.version}</p>
            <h1 className="mt-5 font-display text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[1.02] font-semibold tracking-tight">
              Turn any journey into a story on a 3D globe.
            </h1>
            <p className="mt-6 max-w-[50ch] text-lg leading-8 text-fg-muted">
              Journey Atlas is a React package that turns a list of places in one JSON file into a
              scroll story. Readers scroll while the globe flies from stop to stop and draws the
              route, and a guide card tells what happened.
            </p>
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link href="/playground" className="btn">
                Edit a journey live
              </Link>
              <CopyCommand command="npm i journey-atlas" className="sm:w-72" />
            </div>
            <p className="mt-5 text-sm text-fg-subtle">
              The globe is the real component. Scroll inside it or use the arrow keys.
            </p>
          </div>
          <BrowserFrame url="your-site.example/our-honeymoon" href="/embed/honeymoon">
            <iframe
              src="/embed/honeymoon"
              title="A live journey made with Journey Atlas"
              className="block h-[480px] w-full border-0 bg-bg sm:h-[560px] lg:h-[600px]"
            />
          </BrowserFrame>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <p className="pixel text-accent">How it works</p>
        <h2 className="mt-3 max-w-3xl font-display text-[clamp(1.9rem,3.8vw,3rem)] leading-[1.08] font-semibold tracking-tight">
          Write the places and the words. The library does the flying.
        </h2>
        <ol className="mt-14 grid grid-cols-1 gap-16">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[0.7fr_1.3fr] lg:gap-14"
            >
              <div>
                <span className="font-display text-6xl leading-none text-accent">{i + 1}</span>
                <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight">
                  {s.title}
                </h3>
                <p className="mt-3 max-w-[44ch] leading-7 text-fg-muted">{s.body}</p>
              </div>
              <CodeBlock code={s.code} lang={s.lang} />
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-edge bg-surface py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <p className="pixel text-accent">Index of uses</p>
            <h2 className="mt-3 font-display text-[clamp(1.9rem,3.8vw,3rem)] leading-[1.08] font-semibold tracking-tight">
              Anyone with a journey to tell can use it.
            </h2>
            <p className="mt-5 max-w-[44ch] text-lg leading-8 text-fg-muted">
              You bring the places and the words. The globe handles the camera and the route and the
              reading experience.
            </p>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {USES.map(([label, href]) => (
              <li key={label}>
                <Link
                  href={href!}
                  className="group flex items-baseline justify-between gap-6 py-4 transition-colors hover:text-accent"
                >
                  <span className="font-display text-xl">{label}</span>
                  <span
                    aria-hidden
                    className="text-fg-subtle transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <p className="pixel text-accent">Three journeys</p>
        <h2 className="mt-3 max-w-3xl font-display text-[clamp(1.9rem,3.8vw,3rem)] leading-[1.08] font-semibold tracking-tight">
          Each one is a single small file.
        </h2>
        <ul className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            ["honeymoon", "A trip diary", "Three cities in two weeks"],
            ["roadtrip", "A road trip", "The Pacific coast by car"],
            ["lifestory", "A life story", "Four cities across a career"],
          ].map(([id, k, t]) => (
            <li key={id}>
              <Link href={`/examples#${id}`} className="group block">
                <div className="plate overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/img/ex-${id}.webp`}
                    alt={`The ${k} journey with a story card open on the globe`}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <p className="pixel mt-4 text-accent">{k}</p>
                <p className="mt-1 font-display text-xl group-hover:text-accent">{t}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div>
          <p className="pixel text-accent">A buddy for a guide</p>
          <h2 className="mt-3 font-display text-[clamp(1.8rem,3.4vw,2.7rem)] leading-[1.08] font-semibold tracking-tight">
            Swap the emoji for an animated buddy.
          </h2>
          <p className="mt-5 max-w-[48ch] text-lg leading-8 text-fg-muted">
            The guide on each card is an emoji by default. With the sister package{" "}
            <a
              href={site.buddyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link text-fg"
            >
              Sprite Buddy
            </a>{" "}
            it can be a character that waves and points as the story moves. Both packages are free
            and made by the same person.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/docs/pet-guide" className="btn btn-quiet">
              Read how it works
            </Link>
            <a
              href={site.buddyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-quiet"
            >
              Visit Sprite Buddy
            </a>
          </div>
        </div>
        <div className="plate ticks overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/atlas-guide.webp"
            alt="A buddy guide waving beside a story card on the globe"
            loading="lazy"
            className="w-full"
          />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="pixel text-accent">Built to be kind</p>
          <h2 className="mt-3 font-display text-[clamp(1.8rem,3.4vw,2.7rem)] leading-[1.08] font-semibold tracking-tight">
            Every reader gets the story.
          </h2>
        </div>
        <ul className="grid gap-5 leading-8 text-fg-muted">
          <li>
            <strong className="text-fg">Screen readers and search engines.</strong> The whole story
            is also in the page as text, so nothing depends on the canvas.
          </li>
          <li>
            <strong className="text-fg">Fallbacks.</strong> Without WebGL you get a flat map. With
            reduced motion the globe cuts to the next stop instead of flying.
          </li>
          <li>
            <strong className="text-fg">Private.</strong> Your story stays in your file. The package
            sends nothing anywhere, and the two commands that use the network say who they contact
            first.
          </li>
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-6 pb-4 sm:px-6">
        <div className="plate ticks graticule px-6 py-16 text-center sm:px-12 sm:py-20">
          <h2 className="mx-auto max-w-3xl font-display text-[clamp(2rem,4.4vw,3.5rem)] leading-[1.05] font-semibold tracking-tight">
            Whose journey would you tell first?
          </h2>
          <p className="mx-auto mt-5 max-w-[52ch] text-lg leading-8 text-fg-muted">
            It needs a React 19 app with Tailwind CSS v4. Open an issue on GitHub when something is
            missing because feature requests are very welcome.
          </p>
          <div className="mx-auto mt-8 max-w-3xl">
            <CopyCommand command={INSTALL} />
          </div>
          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/docs/getting-started" className="btn">
              Get started
            </Link>
            <a
              href={site.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-quiet"
            >
              Star it on GitHub
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
