# Alexandria Apps

[Open the live Alexandria Code gallery](https://babybounce500.github.io/alexandria-apps/)

Nine standalone, interactive learning apps for the public English Alexandria encyclopedia. The gallery and app pages are live through GitHub Pages from the `main` branch root.

## Try an app directly

- [Apollonian Gasket](https://babybounce500.github.io/alexandria-apps/curve-lab/dist/shapes-curves-and-tilings-apollonian-gasket.html)

## Music apps

Two browser-only music tools live in [`music-apps/`](https://babybounce500.github.io/alexandria-apps/music-apps/): [DJ-Pult](https://babybounce500.github.io/alexandria-apps/music-apps/DJ-Pult.html) (two decks, tempo and key tools, WAV recording) and [DJ-Studio](https://babybounce500.github.io/alexandria-apps/music-apps/Studio.html) (eight-track studio with levels, EQ, tempo/key matching, ducking and WAV export). They are standalone pages and are not part of the Alexandria article gallery.

## Build and test

```sh
node curve-lab/build.mjs
npm --prefix curve-lab test
```

The build regenerates the root gallery, `code-index.json`, a downloadable shared core, the licensed Orbitron display font, and nine pages under `curve-lab/dist/`. The Code tab offers the app module, shared drawing/runtime core, and complete standalone HTML. The source includes focused math modules, accessible controls, regression tests, and the full Apache-2.0 license.

## Alexandria site integration

The `curve-lab/site-nav.patch` and `curve-lab/site-code-integration.patch` files add Code navigation and article-level links to the main Alexandria website. They target the current public-site source and are separate from this GitHub Pages preview.

## Licenses

App software is Apache-2.0. The Orbitron display font uses SIL OFL 1.1. Article excerpts are CC BY-SA 4.0 and link to their source articles.
