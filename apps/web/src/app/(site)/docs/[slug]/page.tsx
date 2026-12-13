import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { Markdown } from "@/components/Markdown";
import { doc, docs } from "@/lib/content";
import { site } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => docs().map((d) => ({ slug: d.slug }));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const d = doc((await params).slug);
  return d ? { title: d.title, description: d.description } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = doc(slug);
  if (!d) notFound();
  const all = docs();
  const i = all.findIndex((x) => x.slug === slug);
  const prev = all[i - 1];
  const next = all[i + 1];
  return (
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "TechArticle",
              headline: d.title,
              description: d.description,
              author: { "@type": "Person", name: "pranaybathini", url: site.homeUrl },
              mainEntityOfPage: `${site.url}/docs/${d.slug}`,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Docs", item: `${site.url}/docs` },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: d.title,
                  item: `${site.url}/docs/${d.slug}`,
                },
              ],
            },
          ],
        }}
      />
      <p className="pixel text-accent">
        {d.group} · {d.minutes} min read
      </p>
      <h1 className="mt-3 mb-4 font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.03] font-semibold tracking-tight">
        {d.title}
      </h1>
      <p className="mb-8 max-w-[58ch] text-lg leading-8 text-fg-muted">{d.description}</p>
      <Markdown>{d.body}</Markdown>
      <nav
        aria-label="Next and previous"
        className="mt-16 grid max-w-[68ch] grid-cols-1 gap-4 sm:grid-cols-2"
      >
        {prev ? (
          <Link
            href={`/docs/${prev.slug}`}
            className="plate block p-4 transition-transform hover:-translate-y-0.5"
          >
            <span className="pixel text-fg-subtle">Before</span>
            <span className="mt-1 block font-display text-lg font-semibold">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/docs/${next.slug}`}
            className="plate block p-4 text-right transition-transform hover:-translate-y-0.5"
          >
            <span className="pixel text-fg-subtle">Next</span>
            <span className="mt-1 block font-display text-lg font-semibold">{next.title}</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
