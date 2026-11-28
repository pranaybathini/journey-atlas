# Journey Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the copied engine into one npm package (`journey-atlas`, subpath exports) in a pnpm workspace where a single validated JSON document drives the globe, with a fictional demo site as its first consumer.

**Architecture:** One package, `journey-atlas`, with three layers behind subpath exports: the root entry (`src/core`: zod schema, compile step, pure maths; no React, no three), `journey-atlas/react` (`src/react`: renderer driven through context; knows nothing about any author's story) and `journey-atlas/sprite-buddy` (optional narrator). `apps/demo` consumes the package through `workspace:*`, so it only sees what the `exports` map exposes.

**Tech Stack:** pnpm workspaces, TypeScript 5.6 strict, zod 4, Vitest, React 19, three 0.170, @react-three/fiber 9, framer-motion 12, Next 16 (demo only), Playwright (smoke), Biome, tsup, `sprite-buddy` (optional narrator, sibling repo).

**Spec:** `docs/superpowers/specs/2026-11-29-journey-library-design.md`

## Global Constraints

- Node >= 20, pnpm 9. `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. No `any`; no non-null `!` outside tests.
- Files under `src/core` import nothing from `react`, `three`, `next` or the DOM, so the root entry works in Node and CLIs. A boundary test enforces it.
- Files under `src/react` import nothing from `next`.
- One package, one version. Subpath `exports`: `.` (core), `./react`, `./sprite-buddy`, later `./import`. Every peer dependency (`react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `framer-motion`, `sprite-buddy`) is marked optional in `peerDependenciesMeta`, so installing the root entry alone needs none of them. tsup must not hoist React or three into a chunk the root entry loads (checked in Task 4).
- Content is rendered as text only: no `dangerouslySetInnerHTML`. URLs in content must be `http:` or `https:`.
- New or split files target under 300 lines and one responsibility each.
- Per-frame code (`viewAt`, `legT`, `activeLeg`, scene `useFrame`) does no allocation beyond its result and no work proportional to chapter count.
- No story-specific strings in tracked files. `scripts/check-private.mjs` enforces this from the gitignored `.private-source/denylist.txt`.
- Do not `git add` any file copied from `.private-source` or the original `src/` until it is scrubbed. History starts clean.
- Commit messages are conventional (`feat:`, `refactor:`, `test:`, `chore:`) and end with the `Co-Authored-By` trailer the harness specifies.
- The demo uses a fictional traveller, NASA Blue Marble (public domain) for the earth texture, and every asset's licence is recorded in `apps/demo/public/journey/CREDITS.md`.
- The npm name `journey-atlas` is unscoped and was unpublished on 2026-11-29; the first `npm publish` claims it. No org is needed.

## Review Focus

- **Single-chapter journey.** `viewAt` with one view must return that view, not index `-1`. (Task 4)
- **Two stops at identical coordinates.** Flight and arc maths must not produce `NaN` (`sin(0)` divisions). (Tasks 3, 4)
- **Date line and pole crossings.** A leg from lon 170 to lon -170 takes the short way; no `NaN`; flat map fits bounds across the antimeridian. (Tasks 3, 8)
- **Sparse content.** No photos, no tools, no legs, no pins, one `lines` entry: renders, and the screen-reader text still lists every chapter. (Tasks 2, 6, 7)
- **Hostile strings.** A `javascript:` URL or HTML in titles is rejected or rendered inert. (Tasks 2, 7)

---

### Task 1: Workspace scaffold and privacy guard

**Files:**
- Create: `pnpm-workspace.yaml`, `tsconfig.base.json`, `biome.json`, `vitest.config.ts` (two projects: `core` in node, `react` in jsdom), `scripts/check-private.mjs`, `scripts/check-private.test.mjs`
- Create: `packages/journey-atlas/{package.json,tsconfig.json,tsup.config.ts,src/core/index.ts,src/react/index.ts,src/react/sprite-buddy/index.ts}`, `apps/demo/package.json`
- Modify: `package.json` (becomes private workspace root; the current dependency list moves to `packages/journey-atlas` (as optional peers) and `apps/demo`), `.gitignore` (add `.impeccable`, `dist`, `coverage`, `test-results`, `*.tsbuildinfo`)

**Interfaces:**
- Produces: root scripts `typecheck`, `test`, `lint`, `build`, `check:private`; `check-private.mjs` exports `findLeaks(files: {path: string; text: string}[], denylist: string[]): {path: string; term: string}[]` and exits non-zero from the CLI when leaks exist or the denylist file is absent in CI-less local runs only with a warning.

- [ ] **Step 1: Write the failing test** `scripts/check-private.test.mjs` (node:test): `findLeaks` returns `[{path:'a.ts', term:'secret'}]` for text containing `Secret` (case-insensitive) and `[]` for clean text; an empty denylist returns `[]`.
- [ ] **Step 2: Run** `node --test scripts/` and confirm it fails (module missing).
- [ ] **Step 3: Implement `findLeaks` and the CLI wrapper** in `scripts/check-private.mjs`; the CLI reads `git ls-files` plus staged files, skips binaries, loads `.private-source/denylist.txt` (one term per line) and prints each leak.
- [ ] **Step 4: Scaffold the workspace.** `pnpm-workspace.yaml` globs `packages/*` and `apps/*` (the demo depends on `"journey-atlas": "workspace:*"`); `packages/journey-atlas` builds with tsup (ESM + d.ts, entries `index`, `react`, `sprite-buddy`), declares the `exports` map and optional peers per Global Constraints; each entry exports nothing yet. Add `.private-source/denylist.txt` locally (not committed) with the author's name, home village, school and employer names.
- [ ] **Step 5: Verify** `pnpm install && pnpm typecheck && node --test scripts/ && pnpm check:private` all exit 0.
- [ ] **Step 6: Commit** only scaffold files: `chore: scaffold pnpm workspace and privacy guard`.

---

### Task 2: Content schema (`journey-atlas`, core layer)

**Files:**
- Create: `packages/journey-atlas/src/core/schema.ts`, `packages/journey-atlas/src/core/errors.ts`, `packages/journey-atlas/src/core/modes.ts`
- Test: `packages/journey-atlas/src/core/schema.test.ts`, `packages/journey-atlas/test/fixtures/sample.json` (fictional, 5 stops)

**Interfaces:**
- Produces:
  - `const SCHEMA_VERSION = 1`
  - `JourneyContentSchema: z.ZodType<JourneyContent>`; `type JourneyContent = z.infer<...>`
  - Shapes: `Stop {label: string; short?: string; lat: number; lon: number; icon?: IconName; labelSide?: 'left'|'right'; photos?: Photo[]}`, `Photo {url: string; credit?: string; license?: string; lat?: number; lon?: number}`, `ViewSpec = {lat,lon,range,tilt} | {stop: StopId; range; tilt; offset?: {toward: StopId; fraction: number}} | 'world'`, `Chapter {stop?: StopId; mode: ModeId; when; title; where; lines: string[] (min 1); tools?: string[]; distance?: string; poses?: Pose[]; view: ViewSpec}`, `Leg {from: StopId; to: StopId; mode: ModeId; chapters?: [number, number]; via?: [number, number][]; arc?: number; bend?: number; km?: number}`, `Area {id; label; lat; lon}`, `Profile {title: string; subtitle?: string; links?: {label: string; url: string}[]}`; `stops` is `Record<StopId, Stop>` (id regex `^[a-z0-9-]+$`), `legs?` optional, `areas?` optional, `modes?: Record<ModeId, {label; emoji; icon?: IconName}>` extending built-ins.
  - `BUILT_IN_MODES: Record<'intro'|'home'|'walk'|'bicycle'|'bus'|'train'|'flight'|'remote'|'overview', {label: string; emoji: string; icon: IconName}>`; `type IconName` is a closed union of the lucide names the renderer bundles.
  - `class JourneyContentError extends Error { issues: {path: string; message: string}[] }`
  - `parseContent(input: unknown): JourneyContent` throws `JourneyContentError`.
  - `toJsonSchema(): object` via `z.toJSONSchema`.

- [ ] **Step 1: Write failing tests** in `schema.test.ts` with the fixture: accepts the sample; rejects (each its own test, asserting `issues[0].path`): `lat: 91`, `lon: -181`, `schemaVersion: 2`, chapter `stop` not in `stops`, leg `from` unknown, `chapters` empty, `lines: []`, mode id not built-in or declared, `via` point out of range, `photos[0].url = 'javascript:alert(1)'`, link url `data:text/html,...`, stop id `Has Space`; accepts a chapter whose title contains `<script>` (it is data, stored verbatim).
- [ ] **Step 2: Run** `pnpm --filter journey-atlas test` and confirm failure.
- [ ] **Step 3: Implement the schema** with zod 4; cross-reference checks (`stop`, leg endpoints, `offset.toward`, mode ids, `chapters` range within `[0, n-1]` and ordered) in a single `superRefine`, mapping issues to dotted paths. URL fields use a shared `httpUrl` refinement (`new URL(u).protocol` in `http:`/`https:`; relative URLs starting `/` allowed for assets).
- [ ] **Step 4: Add `toJsonSchema` test** asserting the output has `properties.chapters` and `$schema`.
- [ ] **Step 5: Run tests; all pass.** Commit `feat(core): versioned JourneyContent schema`.

---

### Task 3: Pure flight maths (`journey-atlas`, core layer)

**Files:**
- Create: `packages/journey-atlas/src/core/math/{units.ts,greatCircle.ts,flight.ts,mercator.ts}`
- Test: `packages/journey-atlas/src/core/math/*.test.ts`
- Source to port (do not commit the originals): `src/components/journey/flightPath.ts`, pure parts of `geo.ts` (`mercY`, `invMercY`, `dir`, `toLatLon`, `arcPoints`, `cumulative`, `pointAt`, `flight`) rewritten without three.js.

**Interfaces:**
- Produces:
  - `type View = {lat: number; lon: number; range: number; tilt: number}`; `type Vec3 = readonly [number, number, number]`
  - `unitVector(lat, lon, out?: Float64Array): Float64Array`; `latLon(v): {lat; lon}`; `angleBetween(a: LatLon, b: LatLon): number`; `mercY(lat)`, `invMercY(y)`
  - `easeFlight(t: number): number`; `WIDTH: number`
  - `planFlight(a: View, b: View): FlightPlan` where `FlightPlan = {ang: number; S: number; at(s: number): {u: number; w: number}; a: Float64Array; b: Float64Array}` (unit vectors precomputed)
  - `sampleFlight(plan: FlightPlan, a: View, b: View, t: number, out?: View): View`
  - `groundProgress(plan: FlightPlan, t: number): number`
  - `arcPoints(a: LatLon, b: LatLon, arc: number, base: number, segments?: number, bend?: number): Float64Array` (flat xyz, length `3*(segments+1)`); `cumulative(pts: Float64Array): Float64Array`; `pointAt(pts, cum, t, out?)`.

- [ ] **Step 1: Characterisation tests first**, run against the *original* functions in a scratch script to capture golden values (Madrid-sized hop, the 1,200 km hop, a zoom-only pair) and paste the numbers into the test file: `planFlight(a,b).S`, `groundProgress` at t = 0, 0.25, 0.5, 0.75, 1, and `sampleFlight` lat/lon/range/tilt at t = 0.5, tolerance `1e-6`.
- [ ] **Step 2: Property tests:** `sampleFlight(t=0)` equals `a`, `t=1` equals `b`; `groundProgress` is monotonic non-decreasing and within `[0,1]` for 200 random view pairs (seeded); `planFlight(a,b).S === planFlight(b,a).S` within `1e-9`; `unitVector`/`latLon` round-trip within `1e-9` including lat ±90.
- [ ] **Step 3: Edge tests (Review Focus):** identical coordinates give finite `S`, `sampleFlight` returns finite values and `arcPoints` returns no `NaN` (fall back to a straight segment when `ang < 1e-9`); lon 170 to -170 crosses by the short way (every sampled lon has `|lon| > 160`); antipodal points give finite output.
- [ ] **Step 4: Run and confirm failures**, then implement. Approach: plain `Float64Array` maths, no allocation inside `sampleFlight` when `out` is passed; `planFlight` is called once per chapter pair at compile time.
- [ ] **Step 5: Add `flight.bench.ts`** (vitest bench) for `sampleFlight` with a reused `out`; record the ops/sec in the PR description, not as an assertion.
- [ ] **Step 6: Run tests and commit** `feat(core): allocation-free flight maths`.

---

### Task 4: Compile step (`journey-atlas`, core layer)

**Files:**
- Create: `packages/journey-atlas/src/core/compile.ts`, `packages/journey-atlas/src/core/timeline.ts`, `packages/journey-atlas/src/core/format.ts`
- Test: `packages/journey-atlas/src/core/compile.test.ts`, `timeline.test.ts`, `format.test.ts`

**Interfaces:**
- Consumes: Task 2 schema and types; Task 3 `planFlight`, `sampleFlight`, `groundProgress`, `View`.
- Produces:
  - `type CompiledLeg = Leg & {index: number; range: [number, number]; km: number; fromPos: LatLon; toPos: LatLon}`
  - `type Journey = {readonly content: JourneyContent; readonly chapters: readonly (Chapter & {resolvedView: View})[]; readonly views: readonly View[]; readonly legs: readonly CompiledLeg[]; readonly segments: readonly {plan: FlightPlan; cumulativeS: number}[]; readonly count: number}` (`segments[i]` is the flight from chapter `i` to `i+1`; `cumulativeS` is the sum of `S` up to and including it, for `glideSeconds`)
  - `compileJourney(input: unknown): Journey` (calls `parseContent`)
  - `viewAt(j: Journey, c: number, out?: View): View`
  - `activeLeg(j: Journey, c: number): number` (binary search over legs sorted by `range[0]`)
  - `legT(j: Journey, leg: number, c: number): number` (uses precomputed per-leg `u(r0)` and `span`)
  - `glideSeconds(j: Journey, a: number, b: number): number` (1.2 to 4.2 s, `1.1 + 0.3 * sum of S`, prefix sums precomputed)
  - `formatKm(km: number, locale?: string): string` (one decimal under 10 km)

- [ ] **Step 1: Write failing tests:**
  - default legs: omitted `legs` yields one leg per consecutive chapter pair whose `stop`s differ, ranges `[i-1, i]`, `mode` from the arriving chapter;
  - explicit `chapters: [0.75, 1]` wins over the default;
  - `km` omitted: arc legs equal haversine within 0.5%; `via` legs equal polyline length within 0.5%; explicit `km` wins;
  - `viewAt` equals chapter view at integer `c`, clamps `c < 0` and `c > n-1`;
  - `legT` is within `[0,1]`, monotonic over `c`, `0` at `range[0]`, `1` at `range[1]`; when no ground is covered (pure zoom) it falls back to `easeFlight`;
  - `activeLeg(-1 → -1)`, boundary at `range[0] + 0.002 * span` matches the original rule;
  - **Review Focus:** single-chapter journey: `viewAt(j, 0)` and `viewAt(j, 3)` return the only view, `legs` empty, `glideSeconds(j,0,0)` is `1.2`; two chapters at identical coordinates give finite `legT` and `glideSeconds`;
  - `glideSeconds` matches a direct sum for random `a < b` and is symmetric;
  - `formatKm(1.5) === '1.5 km'`, `formatKm(1200, 'en-US') === '1,200 km'`.
- [ ] **Step 2: Run and confirm failures.**
- [ ] **Step 3: Implement.** Resolve `ViewSpec` (`'world'` is `{lat: 14, lon: 18, range: 21000, tilt: 0}`; `{stop, offset}` interpolates along the great circle). Precompute `segments`, per-leg `u0`/`span`, prefix sums of `S`. `viewAt`/`legT`/`activeLeg` must not loop over all chapters.
- [ ] **Step 4: Scale test:** compile a generated 1,000-chapter journey in under 200 ms and assert `viewAt` over 10,000 calls in a loop completes in under 50 ms (generous bounds; guards against O(n) regressions, not micro-timing).
- [ ] **Step 5: Run all core tests and commit** `feat(core): compileJourney with precomputed timeline`. Export the public API from `packages/journey-atlas/src/core/index.ts`. Add `packages/journey-atlas/test/boundary.test.ts`: every file under `src/core` has no import of `react`, `three`, `next` or `@react-three/*` and no `window`/`document` reference; every file under `src/react` has no import of `next`. After `pnpm --filter journey-atlas build`, assert `dist/index.js` and every chunk it imports contain no `react` or `three` import (`grep` in the verification step).

---

### Task 5: React package shell, context and lazy loading

**Files:**
- Create: `packages/journey-atlas/src/react/{JourneyProvider.tsx,useJourney.ts,lazy.ts,icons.ts,cn.ts}`, `packages/journey-atlas/vitest.config.ts`
- Test: `packages/journey-atlas/src/react/JourneyProvider.test.tsx` (jsdom + Testing Library)

**Interfaces:**
- Consumes: `Journey`, `compileJourney`, `IconName`.
- Produces: `JourneyProvider({content, children})` where `content: unknown | Journey` (compiled on first render with `useMemo`, passes through an already compiled `Journey`); `useJourney(): Journey` throws `Error('useJourney must be used inside <Journey>')` outside a provider; `resolveIcon(name: IconName | undefined, fallback: LucideIcon): LucideIcon`; `cn(...inputs): string` (clsx + tailwind-merge, replaces `@/lib/utils`); `lazyClient<T>(load: () => Promise<{default: T}>)` wrapping `React.lazy` (replaces `next/dynamic`, no SSR assumptions: components render only after mount).

- [ ] **Step 1: Write failing tests:** provider supplies the same `Journey` identity across re-renders with a stable `content`; invalid content throws `JourneyContentError` with readable issues during render (wrapped in an error boundary in the test); `useJourney` outside the provider throws the message above; `resolveIcon('house')` returns a component and `resolveIcon(undefined, Fallback)` returns `Fallback`.
- [ ] **Step 2: Run, confirm failure; implement; run, confirm pass.**
- [ ] **Step 3: Commit** `feat(react): provider, hooks and framework-free lazy loading`.

---

### Task 6: Decouple the 3D scene from the author's data

**Files:**
- Create (replacing the copied files, scrubbed as they move): `packages/journey-atlas/src/react/globe/{JourneyGlobe.tsx,Labels.tsx,Beacons.tsx,Routes.tsx,Rig.tsx,Globe.tsx,Atmosphere.tsx,Stars.tsx,TerrainPatch.tsx,textures.ts,terrain.ts}`, `packages/journey-atlas/src/react/globe/GlobeScene.tsx` (composition only)
- Modify: nothing outside `packages/journey-atlas/src/react`
- Test: `packages/journey-atlas/src/react/globe/terrain.test.ts`, `labels.test.tsx`, plus the Playwright smoke in Task 9

**Interfaces:**
- Consumes: `useJourney`, `viewAt`, `activeLeg`, `legT`, `sampleFlight`, `arcPoints`, `pointAt`, `formatKm`.
- Produces: `type Assets = {earthTexture: string; terrain?: string; attribution?: string}`; `JourneyGlobe({c: MotionValue<number>; compact: boolean; assets: Assets; onReady?: () => void})`; `terrain.ts`: `type PatchData = {id: string; parent?: string; image: string; west; east; north; south; n: number; heights: string}`, `decodePatch(p): Patch`, `surfaceRadius(patches, lat, lon): number`, `orderPatches(patches): PatchData[]` (parents before children, derived from `parent`, not from id naming).

- [ ] **Step 1: Write failing tests for the pure parts:** `orderPatches` places parents first and rejects cycles; `decodePatch` round-trips a tiny 2x2 base64 grid; `surfaceRadius` returns `R` with no patches (terrain absent is valid); `Labels` renders one pin per stop using the stop's `icon` (fallback `MapPin`), puts the label on `labelSide`, and renders nothing for a journey with a single stop except that pin.
- [ ] **Step 2: Run and confirm failures.**
- [ ] **Step 3: Split `GlobeScene` by responsibility** into the files above. Rules: every former import of `./chapters` becomes `useJourney()`; module-level `VIEWS`/`PHONE_VIEWS` become values derived once from the `Journey` (`useMemo`); `useFrame` bodies read precomputed data and reuse module-scoped scratch vectors; remove the hard-coded stop id that right-aligns one label (use `labelSide`), the remote-label state, the hard-coded `sortedImages` rank list and `india` hole (derive the base patch as the one with no `parent`), the hard-coded earth texture path (use `assets.earthTexture`), and the attribution paragraphs (render `assets.attribution` when given). Terrain is skipped entirely when `assets.terrain` is absent, with no fetch.
- [ ] **Step 4: Keep `frameloop="demand"`, the `PerformanceMonitor` dpr step-down and `antialias: false`.** Add a comment-free test that `JourneyGlobe` passes these props to `Canvas` (mock `@react-three/fiber`).
- [ ] **Step 5: Verify** `pnpm typecheck` and `pnpm test`; run `pnpm check:private` and confirm no leaks before staging.
- [ ] **Step 6: Commit** `refactor(react): data-driven globe, optional terrain, no story-specific code`.

---

### Task 7: Story shell and narrator

**Files:**
- Create: `packages/journey-atlas/src/react/{Journey.tsx,story/useScrollJourney.ts,story/StoryText.tsx,narrator/Narrator.tsx,narrator/adapter.ts,narrator/Bubble.tsx,PhotoSphere.tsx}`
- Test: `packages/journey-atlas/src/react/story/useScrollJourney.test.tsx`, `StoryText.test.tsx`, `narrator/Narrator.test.tsx`

**Interfaces:**
- Consumes: Task 5 hooks, Task 6 `JourneyGlobe`, Task 8 `FlatMap`.
- Produces:
  - `Journey(props: {content: unknown | Journey; assets: Assets; renderer?: 'auto'|'3d'|'flat'; narrator?: NarratorAdapter | null; className?: string})`
  - `type NarratorAdapter = {render(p: {pose: Pose; width: number; still: boolean}): ReactNode}`; default is a small emoji-based adapter; `null` disables the narrator bubble character but keeps the text.
  - `useScrollJourney(listRef): {c: MotionValue<number>; index: number; goTo(i: number, seconds?: number): void}` (extracted from `JourneyStory`: stop measuring, `raw`/`sprung`, reduced-motion cut, glide cancel on wheel/touch/key).
  - `StoryText`: the `sr-only` section list, `h1` from `profile.title`, `h2` per chapter, every `lines` entry and `tools`.

- [ ] **Step 1: Add the `sprite-buddy` narrator adapter.** `sprite-buddy` (sibling repo `../sprite-buddy`, v0.1.0, unpublished, no commits yet) is an optional peer dependency, linked with `"sprite-buddy": "link:../sprite-buddy"` in `apps/demo` until it is published. Its React API is `import { SpriteBuddy } from 'sprite-buddy/react'` used as `<SpriteBuddy pet={url} state={PetState} width={number} />`; `PetState` is `idle | runRight | runLeft | wave | jump | failed | waiting | running | review`. Create `packages/journey-atlas/src/react/sprite-buddy/index.tsx` exporting `spriteBuddyNarrator(petUrl: string): NarratorAdapter`, published as the subpath `journey-atlas/sprite-buddy` so the main entry never imports it. Pose map (kept from the original narrator): `wave→wave`, `point→review`, `thumbsUp→wave`, `yes→jump`, `idle→idle`, `dance→running`; `still: true` must stop animation (check how `SpriteBuddy` honours reduced motion and pass the right prop). Copy `../sprite-buddy/assets/blip` into `apps/demo/public/pets/blip` (an original MIT sample) and note it in `CREDITS.md`. Before writing the adapter, read `../sprite-buddy/src/react/index.tsx` for the exact props; do not guess them.
- [ ] **Step 2: Write failing tests:** `StoryText` renders one `section` per chapter with the exact title and every line, escaping `<script>` literally; with sparse content (no tools, no distance, one line) it still renders; `useScrollJourney` maps scroll positions to chapter index with mocked layout and cancels a glide when `wheel` fires; reduced motion makes `c` integer-valued; `Narrator` hides links when `profile.links` is absent and renders each link with `rel="noopener noreferrer"` and `target="_blank"` when present; photo strip reads `stop.photos` and shows `credit`.
- [ ] **Step 3: Run and confirm failures; implement.** `Journey` chooses `renderer` with `hasWebGL()` unless forced; WebGL context failure at runtime falls back to flat. `PhotoSphere` takes a `url` prop, no JSON import.
- [ ] **Step 4: Verify** typecheck, tests, `pnpm check:private`. Commit `feat(react): <Journey> component, scroll hook and pluggable narrator`.

---

### Task 8: Region-agnostic 2D fallback

**Files:**
- Create: `packages/journey-atlas/src/core/math/fitBounds.ts` (+ test), `packages/journey-atlas/src/react/flat/{FlatMap.tsx,project.ts,landPath.ts}`, `packages/journey-atlas/assets/land-110m.json` (generated), `scripts/build-land.mjs`
- Test: `packages/journey-atlas/src/core/math/fitBounds.test.ts`, `packages/journey-atlas/src/react/flat/FlatMap.test.tsx`

**Interfaces:**
- Produces: `fitBounds(points: LatLon[], aspect: number, paddingFraction: number): {center: LatLon; scale: number}` (handles antimeridian by choosing the narrower longitude span); `project(p: LatLon, fit): {x: number; y: number}`; `FlatMap({c: MotionValue<number>})` renders land from `land-110m.json`, pins, legs drawn by `legT`, and the traveller, all from `useJourney()`.

- [ ] **Step 1: Write failing tests:** `fitBounds` for one point (finite scale, centred), two points across the antimeridian (spans < 180 degrees), pole-adjacent points; `project(center)` is the viewport centre; `FlatMap` renders a pin and an accessible name per stop for a non-India sample (Reykjavik, Nairobi, Auckland) and draws no India outline.
- [ ] **Step 2: Run and confirm failures.**
- [ ] **Step 3: Build the land asset** with `scripts/build-land.mjs` from Natural Earth 110m land (public domain), simplified to under 60 KB, record source and licence in `packages/journey-atlas/assets/CREDITS.md`; verify the licence text from the source page before committing the output.
- [ ] **Step 4: Implement** `fitBounds`, `project`, `FlatMap`; delete the India path and `indiaGeo` use. Respect `prefers-reduced-motion` (cuts, no tweening).
- [ ] **Step 5: Run tests; commit** `feat: region-agnostic 2D fallback map`.

---

### Task 9: Demo app with sample content and smoke tests

**Files:**
- Create: `apps/demo/{next.config.mjs,tsconfig.json,tailwind config,src/app/layout.tsx,src/app/page.tsx,content/journey.json,public/journey/earth.webp,public/journey/CREDITS.md,e2e/smoke.spec.ts,playwright.config.ts}`
- Test: `apps/demo/e2e/smoke.spec.ts`, `apps/demo/content/journey.test.ts`

**Interfaces:**
- Consumes: `<Journey>`, `parseContent`.
- Produces: a running site at `/` that renders `content/journey.json` (fictional traveller "Mara", five stops across at least two continents, one leg with `via`, one date-line-adjacent leg, photos with credits).

- [ ] **Step 1: Write failing tests:** `journey.test.ts` parses the demo content with `parseContent`; `smoke.spec.ts` asserts (a) `/` has an `h1` equal to the profile title, (b) `?renderer=flat` shows one pin per stop and no `canvas`, (c) default renderer shows a `canvas` and, after scrolling to the third chapter, the narrator text contains that chapter's title, (d) with `reducedMotion: 'reduce'` the page loads and chapter text is present, (e) no console errors.
- [ ] **Step 2: Add the earth texture:** download NASA Blue Marble Next Generation (public domain), resize to 4096x2048, encode as webp under 600 KB, write source URL, date and licence to `CREDITS.md`.
- [ ] **Step 3: Implement the app.** `page.tsx` is a server component that imports the JSON and renders `<Journey>` in a client wrapper; metadata and JSON-LD are generic and generated from `profile`.
- [ ] **Step 4: Run** `pnpm --filter demo build && pnpm --filter demo e2e`; expected: all pass. Take screenshots with Playwright at chapters 0, 2 and 4 and view them to confirm the globe, labels and narrator actually render (a green test does not prove the picture is right).
- [ ] **Step 5: Run `pnpm check:private`; commit** `feat(demo): fictional sample journey and smoke tests`.

---

### Task 10: CI, budgets and published schema

**Files:**
- Create: `.github/workflows/ci.yml`, `packages/journey-atlas/schema/journey.schema.json` (generated), `scripts/gen-schema.mjs`, `.size-limit.json`
- Test: `packages/journey-atlas/src/core/schema.artifact.test.ts`

**Interfaces:**
- Produces: CI jobs `typecheck`, `lint`, `test`, `build`, `e2e`, `check:private`, `size`; a committed JSON Schema that a test proves is current.

- [ ] **Step 1: Write failing test:** regenerating the schema in memory deep-equals the committed `journey.schema.json`.
- [ ] **Step 2: Implement `gen-schema.mjs` and commit the artifact; test passes.**
- [ ] **Step 3: Add size-limit budgets** measured from the first green build (root entry under 15 KB gzip with zod tree-shaken; `./react` entry excluding peers under a figure taken from the build, written into `.size-limit.json`); the globe chunk must be a separate lazy chunk, asserted by a test that the entry bundle does not contain `WebGLRenderer`.
- [ ] **Step 4: Write `ci.yml`** running the root scripts on Node 20 with pnpm cache; `check:private` skips (with a notice) when the denylist is absent, because the denylist is local.
- [ ] **Step 5: Run the scripts locally; commit** `chore: CI, size budgets and generated JSON Schema`.

---

### Task 11: README and contributor docs

**Files:**
- Create: `README.md`, `docs/content-format.md`, `CONTRIBUTING.md`, `LICENSE` (MIT)
- Modify: `PLAN.md` (replace with a short pointer to `docs/superpowers/plans/`)

- [ ] **Step 1: Write the README** with a screenshot taken from the demo in Task 9, a 10-line quickstart (`<Journey content={json} assets={...} />`), the content-format overview generated from the schema's field descriptions, the privacy stance, and the licence and attribution table (engine MIT; texture credits).
- [ ] **Step 2: Verify the quickstart** by pasting it into a throwaway page in `apps/demo` and loading it; delete the page afterwards.
- [ ] **Step 3: Run the full pipeline** (`pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm check:private`); expected: exit 0.
- [ ] **Step 4: Commit** `docs: README, content format and contributing guide`.

---

## Follow-on plans (not in this plan)

- **Plan 2, pins and importers:** `pins[]` in the schema (v2 plus migration), instanced pin layer with grid clustering, `journey-atlas/import` adapters (GPX, Google Timeline, EXIF photo folder, Pinly if a real export exists), privacy transforms (EXIF strip, coordinate fuzzing, home blur), `journey import` CLI.
- **Plan 3, terrain baking and publishing:** a bake tool that produces terrain patches and road routes for any region, then npm publish with changesets.

## Self-review

- **Spec coverage:** library-first and workspace links (Tasks 1, 9); versioned schema and JSON Schema (2, 10); compile-once model and optimisations (3, 4); context instead of singletons (5, 6, 7); optional terrain (6); region-agnostic 2D path (8); story-specific deletions (6, 7, 8); no Next in packages (5, 7); history stays clean (1, every task's check). Pins, importers and privacy transforms are explicitly deferred to Plan 2.
- **Type consistency:** `View`, `Journey`, `FlightPlan`, `Assets`, `NarratorAdapter` and `IconName` are defined once and consumed by later tasks under the same names. Core functions take a `Journey` first argument everywhere (`viewAt`, `activeLeg`, `legT`, `glideSeconds`).
- **Proportion:** the plan lists signatures, assertions and values, not bodies.
