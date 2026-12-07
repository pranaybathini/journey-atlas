import { readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "tsup";

/** Entries that use React hooks or context. Marked so Next.js App Router treats them as client code. */
const CLIENT_ENTRIES = ["dist/react.js", "dist/sprite-buddy.js"];

export default defineConfig({
  entry: {
    index: "src/core/index.ts",
    react: "src/react/index.ts",
    "sprite-buddy": "src/react/sprite-buddy/index.tsx",
  },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  onSuccess: async () => {
    for (const file of CLIENT_ENTRIES) {
      writeFileSync(file, `"use client";\n${readFileSync(file, "utf8")}`);
    }
  },
  external: [
    "react",
    "react-dom",
    "three",
    "@react-three/fiber",
    "@react-three/drei",
    "framer-motion",
    "sprite-buddy",
  ],
});
