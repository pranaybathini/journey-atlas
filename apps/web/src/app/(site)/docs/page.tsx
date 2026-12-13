import type { Metadata } from "next";
import Link from "next/link";
import { docGroups } from "@/lib/content";

export const metadata: Metadata = {
  title: "Docs",
  description: "A guided tour of Journey Atlas, from what it is to every option it accepts.",
};

export default function Page() {
  return (
    <>
      <p className="pixel text-accent">Documentation</p>
      <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.03] font-semibold tracking-tight">
        Learn Journey Atlas at your own pace.
      </h1>
      <p className="mt-4 max-w-[58ch] text-lg leading-8 text-fg-muted">
        The pages read like a short story. Start at the top if you are new because each page builds
        on the one before it. If you already know what you need you can jump straight to the
        reference.
      </p>
      {docGroups().map((g) => (
        <section key={g.name} className="mt-14">
          <h2 className="pixel border-b border-line pb-2 text-pop">{g.name}</h2>
          <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {g.items.map((d) => (
              <li key={d.slug}>
                <Link
                  href={`/docs/${d.slug}`}
                  className="plate group grid h-full content-start gap-2 p-5 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <span className="font-display text-xl font-semibold tracking-tight group-hover:text-accent">
                    {d.title}
                  </span>
                  <span className="leading-7 text-fg-muted">{d.description}</span>
                  <span className="text-xs text-fg-subtle">{d.minutes} min read</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
