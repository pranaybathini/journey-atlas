---
title: Troubleshooting and questions
description: What to check when the globe is black or unstyled and answers to the questions people ask first.
order: 15
group: Reference
---

## Something looks wrong

| What you see | What to do |
| --- | --- |
| The globe is a black box | Your browser may not support WebGL. You should still get the flat map and if not please open an issue. |
| It says Loading the map forever or the page has no styling | Check that the `@import "journey-atlas/styles.css"` line comes after `@import "tailwindcss"`. |
| `Cannot find module` or `require is not defined` | This package is ESM only. Use `import` and not `require`. |
| A warning about `three` | Use `three` 0.170 to 0.180 because newer versions are not tested yet. |
| `check` prints errors | Read them because each one names the chapter and the field to fix. |
| City names float over the sea on the overview | The overview view is probably `"world"` on a trip that stays in one region. Change it to `"fit"`. |
| The globe restarts when the page updates | The `content` object changes on every render. Import the JSON directly or keep it in `useMemo`. |
| A buddy guide does not move | Create the narrator once with `useMemo` and make sure `sprite-buddy` is installed. |

## Questions

**Does it need an account or a key?** No. It is a free package under the MIT licence and it needs no account.

**Can I use it without React?** Not yet. The component is React only.

**How big is it?** The story file is usually under 2 KB. The globe code loads only when the reader reaches the page.

**Can I change the Earth picture?** Yes. Point `earthTexture` at any equirectangular image.

**Is there a hosted version?** No. You put it on your own site.

**Where do I ask for something that is missing?** Open an issue on [GitHub](https://github.com/pranaybathini/journey-atlas/issues). Feature requests are very welcome.
