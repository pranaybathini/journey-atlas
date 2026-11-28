import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BUILT_IN_MODES,
  ICON_NAMES,
  JourneyContentError,
  SCHEMA_VERSION,
  parseContent,
  toJsonSchema,
} from "./index";

// biome-ignore lint/suspicious/noExplicitAny: tests mutate arbitrary JSON
type Doc = Record<string, any>;
const sample = (): Doc =>
  JSON.parse(readFileSync(new URL("../../test/fixtures/sample.json", import.meta.url), "utf8"));

function firstIssue(mutate: (d: Doc) => void): { path: string; message: string } {
  const doc = sample();
  mutate(doc);
  try {
    parseContent(doc);
  } catch (e) {
    expect(e).toBeInstanceOf(JourneyContentError);
    const issue = (e as JourneyContentError).issues[0];
    if (!issue) throw new Error("no issues");
    expect(issue.message.length).toBeGreaterThan(0);
    return issue;
  }
  throw new Error("expected parseContent to throw");
}

describe("parseContent", () => {
  it("accepts the sample", () => {
    const c = parseContent(sample());
    expect(c.schemaVersion).toBe(SCHEMA_VERSION);
    expect(Object.keys(c.stops)).toHaveLength(5);
  });

  it("rejects lat 91", () => {
    expect(
      firstIssue((d) => {
        d.stops.lisbon.lat = 91;
      }).path,
    ).toBe("stops.lisbon.lat");
  });
  it("rejects lon -181", () => {
    expect(
      firstIssue((d) => {
        d.stops.lisbon.lon = -181;
      }).path,
    ).toBe("stops.lisbon.lon");
  });
  it("rejects schemaVersion 2", () => {
    expect(
      firstIssue((d) => {
        d.schemaVersion = 2;
      }).path,
    ).toBe("schemaVersion");
  });
  it("rejects chapter stop not in stops", () => {
    expect(
      firstIssue((d) => {
        d.chapters[2].stop = "atlantis";
      }).path,
    ).toBe("chapters.2.stop");
  });
  it("rejects leg from unknown", () => {
    expect(
      firstIssue((d) => {
        d.legs[0].from = "atlantis";
      }).path,
    ).toBe("legs.0.from");
  });
  it("rejects offset.toward unknown", () => {
    expect(
      firstIssue((d) => {
        d.chapters[2].view.offset.toward = "atlantis";
      }).path,
    ).toBe("chapters.2.view.offset.toward");
  });
  it("rejects empty chapters", () => {
    expect(
      firstIssue((d) => {
        d.chapters = [];
      }).path,
    ).toBe("chapters");
  });
  it("rejects empty lines", () => {
    expect(
      firstIssue((d) => {
        d.chapters[1].lines = [];
      }).path,
    ).toBe("chapters.1.lines");
  });
  it("rejects unknown mode id", () => {
    expect(
      firstIssue((d) => {
        d.chapters[1].mode = "teleport";
      }).path,
    ).toBe("chapters.1.mode");
  });
  it("rejects unknown leg mode id", () => {
    expect(
      firstIssue((d) => {
        d.legs[0].mode = "teleport";
      }).path,
    ).toBe("legs.0.mode");
  });
  it("rejects via point out of range", () => {
    expect(
      firstIssue((d) => {
        d.legs[1].via = [[95, 0]];
      }).path,
    ).toBe("legs.1.via.0.0");
  });
  it("rejects javascript: photo url", () => {
    expect(
      firstIssue((d) => {
        d.stops.marrakesh.photos[0].url = "javascript:alert(1)";
      }).path,
    ).toBe("stops.marrakesh.photos.0.url");
  });
  it("rejects data: link url", () => {
    expect(
      firstIssue((d) => {
        d.profile.links[0].url = "data:text/html,<b>x</b>";
      }).path,
    ).toBe("profile.links.0.url");
  });
  it("rejects stop id with a space", () => {
    expect(
      firstIssue((d) => {
        d.stops["Has Space"] = d.stops.lisbon;
      }).path,
    ).toBe("stops.Has Space");
  });
  it("rejects leg chapters out of range", () => {
    expect(
      firstIssue((d) => {
        d.legs[0].chapters = [1, 9];
      }).path,
    ).toBe("legs.0.chapters");
  });
  it("rejects unsorted explicit leg chapters", () => {
    expect(
      firstIssue((d) => {
        d.legs[1].chapters = [0, 1];
      }).path,
    ).toBe("legs.1.chapters");
  });
  it('rejects a leg without chapters whose "to" has no chapter', () => {
    expect(
      firstIssue((d) => {
        d.legs[1].to = "auckland";
        d.chapters.pop();
      }).path,
    ).toBe("legs.1.to");
  });
  it("stores a <script> title verbatim", () => {
    const doc = sample();
    doc.chapters[1].title = "<script>alert(1)</script>";
    expect(parseContent(doc).chapters[1]?.title).toBe("<script>alert(1)</script>");
  });
});

describe("modes and icons", () => {
  it("covers nine built-in modes with bundled icons", () => {
    expect(Object.keys(BUILT_IN_MODES)).toHaveLength(9);
    for (const m of Object.values(BUILT_IN_MODES)) expect(ICON_NAMES).toContain(m.icon);
  });
});

describe("toJsonSchema", () => {
  it("exposes chapters and $schema", () => {
    const s = toJsonSchema() as { $schema?: string; properties?: Record<string, unknown> };
    expect(s.$schema).toBeTruthy();
    expect(s.properties).toHaveProperty("chapters");
  });
});
