# Contributing

Node 22 or newer and pnpm 9.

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

## Before you release: test it like a stranger

The repo working is not enough. The bug in 0.1.0 (a Next.js page failed to build) passed every test
because the tests ran against the source, not against what people install. Run these in order, and do
not publish until every one passes.

**1. Fast checks (about a minute).**

```sh
pnpm install --frozen-lockfile
pnpm --filter journey-atlas build
pnpm lint && pnpm typecheck && pnpm test
pnpm audit --prod --audit-level high
pnpm check:private
```

**2. The package as a stranger gets it (a few minutes).**

```sh
pnpm check:pack         # exactly which files ship; client entries marked "use client"
pnpm check:consumer     # packed tarball into a fresh project: init, check, imports, tsc
pnpm size               # bundle budgets
```

**3. Real apps (5 to 10 minutes, needs network).** This builds fresh Vite, Next.js App Router and Next.js Pages Router apps with `scripts/new-app.mjs`, the same script [docs/try-it.md](docs/try-it.md) uses for manual testing.

```sh
pnpm check:frameworks          # fresh Vite and Next.js apps, README steps, built, opened in a browser
pnpm check:frameworks next     # just one
```

It installs the tarball into new apps, builds them, and checks on desktop and phone sizes that the
globe draws, Next moves the story, and the console has no errors. To prove it still catches the old
bug, run it against the broken release: `TARBALL=$(npm pack journey-atlas@0.1.0 --pack-destination /tmp --json | node -p "'/tmp/'+JSON.parse(require('fs').readFileSync(0))[0].filename") pnpm check:frameworks next` should fail.

**4. Browser tests of the demo (about 6 minutes).**

```sh
pnpm --filter journey-atlas-demo build && pnpm e2e
```

**5. By hand, once (10 minutes).** Open the demo on your own phone and in Safari and Firefox. The
automated tests only use Chromium with software 3D. Click through every chapter, open a photo, try night
mode, and check the credit text is readable.

**6. After publishing, test the real thing.** Wait a few minutes, then in an empty folder:

```sh
npm view journey-atlas version      # is the new version the latest?
npx journey-atlas@latest init       # does the command exist?
```

and run `pnpm check:frameworks` with `TARBALL` pointing at `npm pack journey-atlas@latest`. If a
release is broken, run `npm deprecate journey-atlas@<version> "Broken: use <fixed version>"` and
publish a fixed patch version (npm does not let you overwrite a version).

**Every time a bug reaches a user,** add a check for it before fixing it, so it cannot come back.

## Releasing

Publishing uses npm trusted publishing, so there is no token to store.

1. First release only: publish `0.1.0` by hand once (`cd packages/journey-atlas && npm publish --access public`), because npm can only attach a trusted publisher to a package that exists.
2. On npmjs.com, open the package, then Settings, then Trusted Publisher, and add GitHub Actions: owner `pranaybathini`, repository `journey-atlas`, workflow `release.yml`.
3. After that, bump the version in `packages/journey-atlas/package.json`, update `CHANGELOG.md`, commit, then push a tag such as `v0.1.1`. The Release workflow checks the tag matches the version, runs the checks and publishes with provenance.

Provenance needs a public repository.
