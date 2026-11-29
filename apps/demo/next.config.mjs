import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // `sprite-buddy` is linked from a sibling checkout until it is published, so the bundler's root
  // must include it. Once it is on npm this can go back to the default.
  turbopack: { root: path.join(here, "../../..") },
};
