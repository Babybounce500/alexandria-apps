# Alexandria Apps

[Open the live Alexandria Code gallery](https://babybounce500.github.io/alexandria-apps/)

Nine standalone, interactive learning apps for the public English Alexandria encyclopedia. The gallery and app pages are live through GitHub Pages from the `main` branch root.

## Try an app directly

- [Apollonian Gasket](https://babybounce500.github.io/alexandria-apps/curve-lab/dist/shapes-curves-and-tilings-apollonian-gasket.html)

## Build and test

```sh
node curve-lab/build.mjs
npm --prefix curve-lab test
```

The build regenerates the root gallery, `code-index.json`, and nine pages under `curve-lab/dist/`. The source includes focused math modules, accessible controls, a copyable Code tab, standalone HTML downloads, tests, and the full Apache-2.0 license.

## Alexandria site integration

The `curve-lab/site-nav.patch` and `curve-lab/site-code-integration.patch` files add Code navigation and article-level links to the main Alexandria website. They target the current public-site source and are separate from this GitHub Pages preview.

## Licenses

App software is Apache-2.0. Article excerpts are CC BY-SA 4.0 and link to their source articles.
