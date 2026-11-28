import { defineConfig } from "tsup";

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
