# Contributing

Node 20 or newer and pnpm 9.

```sh
pnpm install
pnpm --filter journey-atlas build   # the demo, some tests and the schema script need dist
pnpm typecheck && pnpm lint && pnpm test
pnpm size                           # bundle budgets, see .size-limit.json
pnpm --filter journey-atlas-demo build && pnpm e2e   # Playwright smoke tests
```

## Rules the code keeps

- `src/core` imports nothing from React, three, Next or the DOM, so the root entry works in Node.
  `src/react` imports nothing from Next. Tests enforce both (`packages/journey-atlas/test/`).
- Content is rendered as text only (no `dangerouslySetInnerHTML`), and content URLs are `http(s)` or root-relative.
- Per-frame code does no allocation beyond its result and no work proportional to the number of chapters.
- Write the failing test first. The visual parts also need a look in a real browser; a green test does not prove the picture is right.
- Strict TypeScript: no `any`, no non-null `!` outside tests.

## Changing the content format

Edit `packages/journey-atlas/src/core/schema.ts`, then run `pnpm gen:schema` and commit the regenerated
`schema/journey.schema.json` (a test fails when it is stale). Update `docs/content-format.md`.

## Privacy guard

Add terms that must never appear in tracked files (names, places, employers) to
`.private-source/denylist.txt`, one per line. The file is gitignored; `pnpm check:private` reads it, and
skips with a notice when it is missing. Never commit anything from `.private-source/`.

## Commits

Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`.

## Releasing

Publishing uses npm trusted publishing, so there is no token to store.

1. First release only: publish `0.1.0` by hand once (`cd packages/journey-atlas && npm publish --access public`), because npm can only attach a trusted publisher to a package that exists.
2. On npmjs.com, open the package, then Settings, then Trusted Publisher, and add GitHub Actions: owner `pranaybathini`, repository `journey-atlas`, workflow `release.yml`.
3. After that, bump the version in `packages/journey-atlas/package.json`, update `CHANGELOG.md`, commit, then push a tag such as `v0.1.1`. The Release workflow checks the tag matches the version, runs the checks and publishes with provenance.

Provenance needs a public repository.
