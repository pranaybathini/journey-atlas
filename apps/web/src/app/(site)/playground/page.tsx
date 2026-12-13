import type { Metadata } from "next";
import { Playground } from "@/components/Playground";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "Edit a journey as JSON and watch the real globe update. Check your file with the same validator the package uses.",
};

export default function Page() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="mb-10 max-w-3xl">
        <h1 className="font-display text-[clamp(2.2rem,5vw,4rem)] leading-[1.04] font-semibold tracking-tight">
          Playground
        </h1>
        <p className="mt-4 text-lg leading-8 text-fg-muted">
          Your whole story is one JSON file. Change it on the left and the globe on the right
          follows, with the same validation the package runs when you use it in your own app.
        </p>
      </div>
      <Playground />
    </section>
  );
}
