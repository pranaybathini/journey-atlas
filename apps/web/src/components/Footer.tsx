import Link from "next/link";
import { site } from "@/lib/site";
import { Logo } from "./Logo";
import { ThemeSwitch } from "./ThemeSwitch";

const COLS = [
  {
    title: "Try it",
    links: [
      ["/playground", "Playground"],
      ["/examples", "Examples"],
      ["/blog", "Blog"],
    ],
  },
  {
    title: "Learn",
    links: [
      ["/docs/what-is-journey-atlas", "What is Journey Atlas"],
      ["/docs/getting-started", "Getting started"],
      ["/docs/content-format", "Content format"],
      ["/docs/options", "Options"],
    ],
  },
];
const EXTERNAL = [
  [site.githubUrl, "GitHub"],
  [site.npmUrl, "npm"],
  [`${site.githubUrl}/blob/main/CHANGELOG.md`, "Changelog"],
  [`${site.githubUrl}/issues`, "Request a feature"],
  [site.buddyUrl, "Sprite Buddy"],
  [site.supportUrl, "Support the project"],
];

export function Footer() {
  return (
    <footer className="mt-28 border-t border-edge bg-surface">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="grid content-start gap-5">
          <Link
            href="/"
            className="flex w-fit items-center gap-2.5 font-display text-xl font-semibold"
          >
            <Logo size={30} />
            Journey Atlas
          </Link>
          <p className="max-w-[38ch] leading-7 text-fg-muted">
            Turn any journey into a scroll story on a 3D globe. A personal project by{" "}
            <a
              href={site.homeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link text-fg"
            >
              {site.homeHost}
            </a>
            , free and open source under the MIT licence.
          </p>
          <ThemeSwitch className="w-fit" />
        </div>
        {COLS.map((c) => (
          <div key={c.title} className="grid content-start gap-3">
            <p className="pixel text-fg-subtle">{c.title}</p>
            {c.links.map(([href, label]) => (
              <Link
                key={href}
                href={href!}
                className="text-fg-muted transition-colors hover:text-fg"
              >
                {label}
              </Link>
            ))}
          </div>
        ))}
        <div className="grid content-start gap-3">
          <p className="pixel text-fg-subtle">Project</p>
          {EXTERNAL.map(([href, label]) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-fg-muted transition-colors hover:text-fg"
            >
              {label}
            </a>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-fg-subtle sm:px-6 md:flex-row md:justify-between">
          <p>
            Earth picture from NASA Earth Observatory. Sharp close ups from Sentinel-2 cloudless by
            EOX (CC BY 4.0, contains modified Copernicus Sentinel data 2016). Land outline from
            Natural Earth. Sample buddy Blip from Sprite Buddy under CC0.
          </p>
          <p>Code under the MIT licence.</p>
        </div>
      </div>
    </footer>
  );
}
