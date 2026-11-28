# journey-page: extraction plan

Engine files are copied from the author's site into `src/components/journey/`. They do not compile yet.
The author's real story, photos and places live in `.private-source/` (gitignored) and must never be committed.

## Next steps
1. **Content schema.** `chapters.ts` mixes engine and copy (MODES, leg drawing logic next to personal text).
   Split into `src/journey/engine.ts` (modes, icons map, legs, easing) and `content/journey.ts`
   (`stops`, `chapters`, `legs`, `photos`) typed by one `JourneyContent` interface.
2. **Inject content.** Engine components take `content` as a prop or via context instead of importing
   `./chapters`, `./photos.json`, `./places.json` directly (FlatMap, GlobeScene, JourneyGlobe, Narrator,
   JourneyStory, flightPath, geo).
3. **Sample content.** A fictional traveller with 5 stops, CC0 or self-made images in `public/journey/`.
   Earth textures in `.private-source`'s `public/journey/*.webp` need license checks before reuse.
4. **Pet narrator.** Replace `PetSprite` / `BUILTIN_PETS` imports in `Narrator.tsx` with `sprite-buddy/react`
   (sibling repo `../sprite-buddy`) and its sample pet `blip`.
5. **Drop site-specific bits.** `@/lib/utils` is just `cn`; `indiaGeo.ts` is region geometry that
   should become optional per-stop `region` data. No author-specific SEO/JSON-LD in the template.
6. **2D fallback.** `FlatMap` is the no-WebGL / reduced-motion path; keep it first-class.
7. App scaffold (`src/app`, tailwind, tsconfig), README with a screenshot, Vercel demo.

## Before going public
- Fresh git history only. Secret scan. Photo credits (`photos.json` has per-photo license and author).
- Content license: engine MIT; the author's own story and photos stay private.
