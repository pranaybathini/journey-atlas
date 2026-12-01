import journey from "../../../content/edge.json";
import ClientJourney from "../ClientJourney";

type SearchParams = Promise<{ renderer?: string }>;

/** Test fixture: places at the poles, across the date line and on the equator. */
export const metadata = { robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { renderer } = await searchParams;
  const mode = renderer === "flat" || renderer === "3d" ? renderer : undefined;
  return (
    <main>
      <ClientJourney content={journey} renderer={mode} />
    </main>
  );
}
