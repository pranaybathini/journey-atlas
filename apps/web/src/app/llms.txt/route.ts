import { docs, posts } from "@/lib/content";
import { site } from "@/lib/site";

export const dynamic = "force-static";

/** A plain-text map of the site for AI assistants (llmstxt.org). */
export function GET() {
  const lines = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    "## Main pages",
    `- [Playground](${site.url}/playground): edit a journey as JSON and watch the globe`,
    `- [Examples](${site.url}/examples): three journeys and three ways to present them`,
    "",
    "## Docs",
    ...docs().map((d) => `- [${d.title}](${site.url}/docs/${d.slug}): ${d.description}`),
    "",
    "## Blog",
    ...posts().map((p) => `- [${p.title}](${site.url}/blog/${p.slug}): ${p.description}`),
    "",
    `All docs and posts as one file: ${site.url}/llms-full.txt`,
    `Source and issues: ${site.githubUrl}`,
    `npm: ${site.npmUrl}`,
  ];
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
