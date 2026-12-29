# Local integration with the public Alexandria site

The current Replit workspace contains Alexandria Engine, not the public static-site source. The builder writes the Code section into a local Alexandria clone, but it does not change the public website or any remote branch.

From the root of the standalone `alexandria-apps` repository, run:

```sh
node curve-lab/build.mjs --site-root /path/to/alexandria
```

This writes:

- `web/code/index.html`, with searchable app discovery
- `web/code/index.json`, mapping article IDs to app pages
- `web/code/alexandria-shared-core.js` and the licensed `web/code/fonts/` assets
- Nine standalone pages under `web/code/apps/`

The public site also needs two local integration patches:

```sh
git apply /path/to/alexandria-apps/curve-lab/site-nav.patch
git apply /path/to/alexandria-apps/curve-lab/site-code-integration.patch
```

The first adds Code to the main and footer navigation. The second reads the generated article-to-app index and adds a “Try it: interactive app” link to article pages that have a matching app. Both patches target the current public-site source shape; inspect the diff and run the site's tests before committing.

## Source and licensing

Each app uses short quoted passages from its corresponding public Alexandria article, numbered by prose sentence. Article text is CC BY-SA 4.0; the app and gallery retain attribution and link back to the source article. The code license is Apache-2.0, matching the public repository.

## Verification

Run the Curve Lab math, UI, and browser smoke tests before integrating. In the public-site clone, verify the Code navigation, gallery search/domain filter, each app page, and the article-level app link. No changes are pushed or published by these steps.
