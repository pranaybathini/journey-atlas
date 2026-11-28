# Journey library: design

**Goal.** Let anyone define their own scroll-driven globe "about me" page by supplying a JSON document. The
library is the product; the open-source demo site is its first consumer.

## Decisions (from the design conversation)

1. Library first, demo consumes it through pnpm workspace links. Nothing is published to npm until the demo
   and a first importer run on the public API with no workarounds.
2. Content is data: one versioned `JourneyContent` document, validated by zod, with a generated JSON Schema.
   Hand-written content, importers (Plan 2) and the sample all produce the same document.
3. One npm package, `journey-atlas` (unscoped, no org), like `sprite-buddy`. Layers are separated by subpath
   exports: `.` (schema, compile step, pure maths; no React, no three), `./react` (renderer), `./sprite-buddy`
   (optional narrator) and, in Plan 2, `./import`. All peers are optional so the root entry installs alone.
   Splitting into scoped packages later stays possible if release cadences diverge.
4. Chapters (narrated, few) and pins (many, un-narrated, optional geotagged photos) are separate concepts.
   Pins and importers are Plan 2; the v1 schema does not include them and `schemaVersion` will bump.
5. Privacy is a design input: importers strip EXIF, fuzz coordinates and blur a home stop by default (Plan 2).

## Findings in the extracted code that shape the plan

- `chapters.ts` builds `CHAPTERS`, `LEGS`, `STOPS`, `VIEWS` as import-time singletons; `GlobeScene`,
  `JourneyGlobe`, `Narrator`, `JourneyStory`, `flightPath` and `geo` all import them. They must become one
  compiled `Journey` object passed through context.
- Leg `range: [0.75, 1]` values are hand-tuned fractions of a chapter transition. Default them from chapter
  order (`[i-1, i]`), keep an override.
- Per-frame work recomputes van Wijk flight paths (`flightPath(a, b)`) and allocates `THREE.Vector3` clones in
  `flight()`; `legT` recomputes two `groundProgress` calls per frame. Precompute per segment at compile time.
- `viewAt` uses `views.length - 2` as an index: a one-chapter journey indexes `-1`.
- Terrain depends on baked India-only data (`/journey/data.json`, patch ids hard-coded to one region,
  OSRM `road` routes). Terrain stays optional in v1 (assets prop); baking tools are a later plan.
- `FlatMap` is the no-WebGL and reduced-motion path and draws an India outline only. It needs a world outline
  and a fit-to-bounds projection to work for any region.
- Story-specific code to delete, not generalise: a hard-coded stop id that picks the label side, a one-off
  label shown past a chapter threshold, hard-coded social buttons, a hard-coded page heading and attribution
  paragraph.
- `next/dynamic` and `@/lib/utils` are the only framework couplings; the package must not depend on Next.
- Raw copies of the author's files contain personal strings. They must not enter git history until scrubbed.

## Non-goals for Plan 1

Pins, importers, CLI, terrain baking, npm publishing, hosted generator.
