import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export type Doc = {
  slug: string;
  title: string;
  description: string;
  order: number;
  group: string;
  body: string;
  date?: string;
  cover?: string;
  minutes: number;
};

const dir = (kind: "docs" | "blog") => path.join(process.cwd(), "content", kind);

function read(kind: "docs" | "blog"): Doc[] {
  return fs
    .readdirSync(dir(kind))
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir(kind), file), "utf8"));
      return {
        slug: file.replace(/\.md$/, ""),
        title: String(data.title),
        description: String(data.description ?? ""),
        order: Number(data.order ?? 99),
        group: String(data.group ?? ""),
        date: data.date ? new Date(data.date).toISOString().slice(0, 10) : undefined,
        cover: data.cover ? String(data.cover) : undefined,
        minutes: Math.max(1, Math.round(content.split(/\s+/).length / 200)),
        body: content,
      };
    });
}

export const docs = () => read("docs").sort((a, b) => a.order - b.order);
export const posts = () =>
  read("blog").sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.order - b.order);
export const doc = (slug: string) => docs().find((d) => d.slug === slug);
export const post = (slug: string) => posts().find((d) => d.slug === slug);
export const docGroups = () => {
  const out: { name: string; items: Doc[] }[] = [];
  for (const d of docs()) {
    const g =
      out.find((x) => x.name === d.group) ??
      (out.push({ name: d.group, items: [] }), out[out.length - 1]!);
    g.items.push(d);
  }
  return out;
};
