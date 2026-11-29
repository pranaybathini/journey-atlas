import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toJsonSchema } from "./schema";

const committed: unknown = JSON.parse(
  readFileSync(new URL("../../schema/journey.schema.json", import.meta.url), "utf8"),
);

describe("published JSON Schema", () => {
  it("is current: regenerating it gives the committed file (run `pnpm gen:schema`)", () => {
    expect(JSON.parse(JSON.stringify(toJsonSchema()))).toEqual(committed);
  });

  it("describes the document's top level", () => {
    const s = committed as { $schema?: string; properties?: Record<string, unknown> };
    expect(s.$schema).toMatch(/json-schema\.org/);
    expect(Object.keys(s.properties ?? {})).toEqual(
      expect.arrayContaining(["schemaVersion", "profile", "stops", "chapters"]),
    );
  });
});
