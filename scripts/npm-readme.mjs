// Copies the README and LICENSE into the package, without the parts marked github-only
// (the preview video, which lives in the repository and does not resolve on npmjs.com).
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";

const readme = readFileSync("../../README.md", "utf8").replace(
  /<!-- github-only:start -->[\s\S]*?<!-- github-only:end -->\n*/g,
  "",
);
writeFileSync("README.md", readme);
copyFileSync("../../LICENSE", "LICENSE");
