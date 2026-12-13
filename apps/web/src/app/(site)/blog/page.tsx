import type { Metadata } from "next";
import Link from "next/link";
import { posts } from "@/lib/content";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Short stories about why Journey Atlas exists and how each part works, written for people who are new to all of it.",
};

export default function Page() {
  const [first, ...rest] = posts();
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      <p className="pixel text-accent">Blog</p>
      <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.03] font-semibold tracking-tight">
        Stories about telling a journey on a globe.
      </h1>
      <p className="mt-4 max-w-[58ch] text-lg leading-8 text-fg-muted">
        Each post follows one idea from the start and explains the words as it goes, so you do not
        need to know anything about 3D to follow along.
      </p>
      {first && (
        <Link
          href={`/blog/${first.slug}`}
          className="plate group mt-12 grid grid-cols-1 overflow-hidden transition-transform hover:-translate-y-0.5 lg:grid-cols-[1.1fr_0.9fr]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {first.cover && (
            <img
              src={first.cover}
              alt=""
              className="h-full max-h-80 w-full border-b border-edge object-cover lg:border-r lg:border-b-0"
            />
          )}
          <div className="grid content-center gap-3 p-7">
            <p className="pixel text-pop">Newest · {first.minutes} min read</p>
            <h2 className="font-display text-3xl font-semibold tracking-tight group-hover:text-accent">
              {first.title}
            </h2>
            <p className="leading-7 text-fg-muted">{first.description}</p>
          </div>
        </Link>
      )}
      <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/blog/${p.slug}`}
              className="plate group grid h-full overflow-hidden transition-transform hover:-translate-y-0.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.cover && (
                <img
                  src={p.cover}
                  alt=""
                  loading="lazy"
                  className="aspect-[16/9] w-full border-b border-edge object-cover"
                />
              )}
              <div className="grid content-start gap-2 p-5">
                <p className="text-xs text-fg-subtle">{p.minutes} min read</p>
                <h2 className="font-display text-xl font-semibold tracking-tight group-hover:text-accent">
                  {p.title}
                </h2>
                <p className="leading-7 text-fg-muted">{p.description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
