import { Journey } from "journey-atlas/react";
import content from "../../../content/journey.json";

/**
 * The README's Step 4, copied as written: a plain server component, no wrapper and no "use client".
 * If this page breaks, the README is broken for users. It is covered by e2e/quickstart.spec.ts.
 */
export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
