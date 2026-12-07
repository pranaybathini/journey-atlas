#!/usr/bin/env node
/** Writes packages/journey-atlas/schema/journey.schema.json from the zod schema. Needs a built package. */
import { writeFileSync } from "node:fs";
import { toJsonSchema } from "../packages/journey-atlas/dist/index.js";

const out = new URL("../packages/journey-atlas/schema/journey.schema.json", import.meta.url);
writeFileSync(out, `${JSON.stringify(toJsonSchema(), null, 2)}\n`);
console.log(`wrote ${out.pathname}`);
