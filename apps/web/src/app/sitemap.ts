import type { MetadataRoute } from "next";
import { docs, posts } from "@/lib/content";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages = ["", "/playground", "/examples", "/docs", "/blog"];
  return [
    ...pages.map((p) => ({
      url: `${site.url}${p}`,
      lastModified: now,
      priority: p === "" ? 1 : 0.8,
    })),
    ...docs().map((d) => ({ url: `${site.url}/docs/${d.slug}`, lastModified: now, priority: 0.7 })),
    ...posts().map((p) => ({
      url: `${site.url}/blog/${p.slug}`,
      lastModified: p.date ? new Date(p.date) : now,
      priority: 0.6,
    })),
  ];
}
