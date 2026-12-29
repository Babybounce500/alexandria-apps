# Alexandria Code: Curve Lab foundation

Nine small interactive math apps for Alexandria's public English encyclopedia. This folder establishes the Code section's reusable build pattern: each app has one focused math module, shared drawing/runtime helpers, a data-only configuration, and a standalone generated HTML page.

The app page has Interactive and Code tabs. Code shows the app-specific module with safe text-based highlighting, copies or downloads that module, downloads the shared drawing/runtime core, and downloads the complete standalone HTML. That HTML embeds the Alexandria display font and carries both software and font licenses, so it opens offline without duplicating rendered content. The gallery provides text search, domain filtering, and links back to the source articles. App pages do not make network calls.

## Build and test

From the Replit workspace root:

```sh
node apps/curve-lab/build.mjs
node --test apps/curve-lab/tests/*.test.mjs
node apps/curve-lab/tests/browser-smoke.mjs
```

From the root of the standalone `alexandria-apps` repository:

```sh
npm --prefix curve-lab test
```

The family has no package dependencies. The browser smoke test uses the Chromium available in this Replit environment through its DevTools protocol; set `CHROMIUM_PATH` if Chromium lives elsewhere. It checks all nine pages, source tabs, separate module/core/HTML downloads, reopening a downloaded page without duplicate quotes, experiments, or controls, canvas output, keyboard input, reduced motion, responsive layout, and gallery search/domain filtering.

The build writes:

- Standalone pages to `apps/curve-lab/dist/`
- The shared drawing/runtime download to `apps/curve-lab/alexandria-shared-core.js`
- The licensed Orbitron font to `apps/curve-lab/fonts/`
- The local discovery gallery to `apps/index.html`
- Its article-to-app index to `apps/code-index.json`

To write the public-site output into a local Alexandria repository, run from the root of the relevant checkout:

```sh
node curve-lab/build.mjs --site-root /path/to/alexandria
```

This creates `web/code/index.html`, `web/code/index.json`, the shared core and font assets in `web/code/`, and standalone pages in `web/code/apps/`. The public-site source is not checked out in this workspace, so the build does not patch its article renderer or navigation. Apply `site-nav.patch` and `site-code-integration.patch` in that repository to expose the section and add an app link to matching article pages. Do not push or publish until the owner reviews the result.

## Apps

| Article | Instrument |
|---|---|
| Archimedean Spiral | Constant turn spacing and radial growth |
| Cycloid | Rolling rim point, arch dimensions, length and area |
| Cardioid | Polar form beside the equal-circle construction |
| Catenary | Chain sag with a same-span, same-sag parabola |
| Clothoid | Curvature transition and curvature-versus-distance plot |
| Bézier Curve | Draggable points, keyboard coordinate controls and de Casteljau steps |
| Hilbert Curve | Visit-order color path, cell count and length |
| Dragon Curve | Paper-folding sequence and right-angle path |
| Apollonian Gasket | Recursive tangent-circle packing and bend values |

## App structure

- `core/drawing.js` contains reusable canvas and coordinate helpers.
- `core/runtime.js` owns tabs, accessible controls, rendering, reduced motion, safe source highlighting, copy, and module/core/standalone downloads.
- `modules/*.js` contain only one app's mathematical functions and rendering.
- `configs/*.json` hold app metadata, parameter ranges, presets, tags, experiments, and short source quotes.
- `app.html` is the shared accessible page shell.
- `LICENSE` contains the full Apache-2.0 license; generated pages and standalone downloads carry a copy. `fonts/OFL.txt` carries the Orbitron font license; generated pages embed the font and include its license.
- `build.mjs` combines one selected module with the shared core and writes the gallery/index.

Each generated page contains one app module rather than the entire math library. The Code tab displays that module, the core download combines the shared drawing and runtime files, and the HTML download includes the complete runnable page.

## Configuration and source checks

Each JSON config contains:

- `articleId`, `title`, `domain`, `module`, `purpose`, and searchable `tags`
- Parameter labels, units, ranges, and defaults
- Short verbatim article quotes with sentence numbers
- Presets and concrete experiments

To add another article to this family, add one config and one focused module, verify every quote against its public article, then run all tests. Do not add a factual claim unless the app's quotes support it or a code comment names a standard reference.

## Math references

- The cycloid area uses the standard circle area formula `πr²`; the article source says one arch has three times the generating circle's area. Reference: Archimedes, *Measurement of a Circle*, Proposition 1.
- Fresnel C and S use `C(x) = ∫ cos(πt²/2)dt` and `S(x) = ∫ sin(πt²/2)dt`; the implementation comment points to Abramowitz and Stegun, *Handbook of Mathematical Functions*, §7.3.
- Bézier evaluation includes independent de Casteljau and Bernstein forms.
- The Hilbert direct index-to-cell mapping is tested against an independently expanded L-system.
- Apollonian packing uses the Descartes bend relation and complex bend-centre relation. It caches by depth and uses a spatial hash for duplicate detection rather than an all-pairs scan.

## Licenses

The generated app software is Apache-2.0, matching the public repository's license. The Orbitron display font uses the SIL Open Font License 1.1. Article excerpts remain CC BY-SA 4.0 and link back to the relevant encyclopedia article. Keep all notices when copying or redistributing an app.
