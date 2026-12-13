import { notFound } from "next/navigation";
import { type EmbedOptions, JourneyEmbed, LiveEmbed } from "@/components/JourneyEmbed";
import { PRESETS, preset } from "@/lib/journeys";

export const dynamicParams = false;
export const generateStaticParams = () => [...PRESETS.map((p) => ({ id: p.id })), { id: "live" }];
export const metadata = { robots: { index: false } };

type Search = Promise<Record<string, string | undefined>>;

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Search;
}) {
  const { id } = await params;
  const q = await searchParams;
  const base = preset(id === "live" ? "honeymoon" : id);
  if (!base) notFound();
  const options: EmbedOptions = {
    theme: q.theme === "night" ? "night" : q.theme === "day" ? "day" : base.theme,
    narrator:
      q.narrator === "pet" ||
      q.narrator === "guide" ||
      q.narrator === "emoji" ||
      q.narrator === "none"
        ? q.narrator
        : base.narrator,
    renderer: q.renderer === "flat" ? "flat" : "auto",
    tiles: q.tiles !== "0",
    freeLook: q.look === "1",
  };
  return id === "live" ? (
    <LiveEmbed initial={base.content} options={options} />
  ) : (
    <JourneyEmbed content={base.content} options={options} />
  );
}
