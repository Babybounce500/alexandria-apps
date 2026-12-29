# Alexandria Apps

Nine standalone, interactive learning apps connected to the public English Alexandria encyclopedia. This repository includes app source modules, generated HTML pages, a searchable gallery, tests, an article-to-app index, and integration patches for the public site.

## Try the gallery

The root `index.html` is the app gallery. The generated interactive pages are under `curve-lab/dist/`. Every app includes its source view, copy action, standalone HTML download, and a link back to its Alexandria article.

The repository is public, but this upload does not enable or configure GitHub Pages. Publishing a hosted site is a separate step.

## Build and test

```sh
node curve-lab/build.mjs
npm --prefix curve-lab test
```

The build regenerates the root gallery, `code-index.json`, and all nine pages under `curve-lab/dist/`. The browser smoke test uses Chromium when available and otherwise reports a skip.

## Public-site integration

To build the app section into a local clone of the Alexandria site, run:

```sh
node curve-lab/build.mjs --site-root /path/to/alexandria
```

Then apply `curve-lab/site-nav.patch` and `curve-lab/site-code-integration.patch` from the Alexandria site repository root. The patches add Code navigation and a matching app link to article pages. They were checked against the current public-site source.

## Licenses

App software is Apache-2.0; the full license is in `LICENSE` and `curve-lab/LICENSE`. Quoted Alexandria article excerpts are CC BY-SA 4.0 and link to their source articles.
