import { docs, posts } from "@/lib/content";
import { site } from "@/lib/site";

export const dynamic = "force-static";

/** The whole documentation and every post as one plain text file, for AI assistants that want full context. */
export function GET() {
  const part = (kind: string, slug: string, title: string, body: string) =>
    [`# ${title}`, `Source: ${site.url}/${kind}/${slug}`, "", body.trim(), ""].join("\n");
  const text = [
    `# ${site.name} full documentation`,
    "",
    `> ${site.description}`,
    "",
    ...docs().map((d) => part("docs", d.slug, d.title, d.body)),
    ...posts().map((p) => part("blog", p.slug, p.title, p.body)),
  ].join("\n");
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
