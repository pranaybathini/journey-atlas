import type { Metadata } from "next";
import journey from "../../../content/tanjiro.json";
import ClientJourney from "../ClientJourney";

const { title, subtitle } = journey.profile;

export const metadata: Metadata = {
  title,
  description: subtitle,
  openGraph: { title, description: subtitle },
};

type SearchParams = Promise<{
  renderer?: string;
  terrain?: string;
  theme?: string;
  look?: string;
}>;

/**
 * An example journey with a different pet and a baked close-up of every stop. Try
 * `?theme=night`, `?renderer=flat` and `?terrain=0`. The pet and the baked imagery are local files
 * (see apps/demo/EXAMPLES.md); without them the page still works, with a plainer globe.
 */
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { renderer, terrain, theme, look } = await searchParams;
  const mode = renderer === "flat" || renderer === "3d" ? renderer : undefined;
  return (
    <main>
      <ClientJourney
        content={journey}
        renderer={mode}
        terrain={terrain !== "0"}
        theme={theme === "night" ? "night" : "day"}
        terrainUrl="/journey/tanjiro/terrain.json"
        petsUrl="/pets/tanjiro-example/index.json"
        fixedPet
        freeLook={look !== "0"}
      />
    </main>
  );
}
