import journey from "../../content/journey.json";
import ClientJourney from "./ClientJourney";

type SearchParams = Promise<{
  renderer?: string;
  terrain?: string;
  tiles?: string;
  look?: string;
  theme?: string;
}>;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { renderer, terrain, tiles, look, theme } = await searchParams;
  const mode = renderer === "flat" || renderer === "3d" ? renderer : undefined;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: journey.profile.title,
    description: journey.profile.subtitle,
  };
  return (
    <main>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD built from our own JSON, with "<" escaped
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }}
      />
      <ClientJourney
        content={journey}
        renderer={mode}
        terrain={terrain !== "0"}
        tiles={tiles === "1"}
        freeLook={look === "1"}
        theme={theme === "night" ? "night" : "day"}
      />
    </main>
  );
}
