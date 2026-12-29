import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');

test('all article builds are self-contained, CSP-restricted and under 90 KB', async () => {
  const files = (await readdir(dist)).filter(name => name.endsWith('.html'));
  assert.equal(files.length, 9);
  for (const file of files) {
    const fullPath = path.join(dist, file);
    const html = await readFile(fullPath, 'utf8');
    const bytes = (await stat(fullPath)).size;
    assert.ok(bytes < 90 * 1024, `${file} is ${bytes} bytes`);
    assert.match(html, /default-src 'none'/);
    assert.match(html, /script-src 'unsafe-inline'/);
    assert.match(html, /font-src data:/);
    assert.match(html, /data:font\/woff2;base64,/);
    assert.match(html, /id="plot"/);
    assert.match(html, /aria-live="polite"/);
    assert.doesNotMatch(html, /id="metrics"[^>]*aria-live/);
    assert.doesNotMatch(html, /<script[^>]+src=/i);
    assert.doesNotMatch(html, /\.innerHTML\b|\beval\s*\(|new Function/i);
    assert.doesNotMatch(html, /fonts\.bunny\.net/);
    assert.match(html, /SPDX-License-Identifier: Apache-2\.0/);
    assert.match(html, /id="code-tab"/);
    assert.match(html, /id="copy-code"/);
    assert.match(html, /id="download-module"/);
    assert.match(html, /id="download-core"[^>]+href="\.\.\/alexandria-shared-core\.js"[^>]+download/);
    assert.match(html, /id="download-html"/);
    assert.match(html, /module contains this app/);
    const licenseNode = html.match(/<script type="application\/json" id="apache-license">([\s\S]*?)<\/script>/);
    assert.ok(licenseNode, `${file}: full Apache license is missing`);
    assert.match(JSON.parse(licenseNode[1]), /Apache License\s+Version 2\.0/);
    const fontLicenseNode = html.match(/<script type="application\/json" id="orbitron-license">([\s\S]*?)<\/script>/);
    assert.ok(fontLicenseNode, `${file}: Orbitron license is missing`);
    assert.match(JSON.parse(fontLicenseNode[1]), /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(html, /https:\/\/babybounce500\.github\.io\/alexandria\/#\/a\//);
  }
});

test('shared core download contains both reusable source files', async () => {
  const core = await readFile(path.join(root, 'alexandria-shared-core.js'), 'utf8');
  assert.match(core, /File: core\/drawing\.js/);
  assert.match(core, /export function setupCanvas/);
  assert.match(core, /File: core\/runtime\.js/);
  assert.match(core, /export function startApp/);
  assert.match(core, /SPDX-License-Identifier: Apache-2\.0/);
});

test('gallery filters fill their columns and use the local Alexandria font', async () => {
  const gallery = await readFile(path.join(root, '..', 'index.html'), 'utf8');
  assert.match(gallery, /font-src 'self'/);
  assert.match(gallery, /curve-lab\/fonts\/Orbitron-Variable\.woff2/);
  assert.match(gallery, /\.filters label\{display:block;min-width:0\}/);
  assert.match(gallery, /input,select\{display:block;width:100%;min-width:0/);
  assert.match(gallery, /prefers-reduced-motion:reduce/);
});

test('generated module source is app-specific and the local discovery index is complete', async () => {
  const configs = (await readdir(path.join(root, 'configs'))).filter(file => file.endsWith('.json'));
  const index = JSON.parse(await readFile(path.join(root, '..', 'code-index.json'), 'utf8'));
  assert.equal(index.length, configs.length);
  for (const file of configs) {
    const config = JSON.parse(await readFile(path.join(root, 'configs', file), 'utf8'));
    const html = await readFile(path.join(dist, `${config.articleId}.html`), 'utf8');
    const moduleSourceMatch = html.match(/<script type="application\/json" id="module-source">([\s\S]*?)<\/script>/);
    assert.ok(moduleSourceMatch, `${config.articleId}: app source JSON missing`);
    const source = JSON.parse(moduleSourceMatch[1]);
    assert.match(source, /SPDX-License-Identifier: Apache-2\.0/);
    assert.match(source, new RegExp(`createModule`));
    assert.deepEqual(index.find(item => item.articleId === config.articleId)?.tags, config.tags);
    assert.ok(index.find(item => item.articleId === config.articleId)?.app);
    for (const other of configs) {
      const otherConfig = JSON.parse(await readFile(path.join(root, 'configs', other), 'utf8'));
      if (otherConfig.module === config.module) continue;
      const distinctive = {
        archimedean: 'archimedeanPoint',
        cycloid: 'cycloidPoint',
        cardioid: 'cardioidRollingPoint',
        catenary: 'catenaryParameterForSag',
        clothoid: 'clothoidPoint',
        bezier: 'bezierAt',
        hilbert: 'hilbertD2xy',
        dragon: 'dragonTurn',
        apollonian: 'apollonianGasket',
      }[otherConfig.module];
      assert.doesNotMatch(source, new RegExp(`\\b${distinctive}\\b`), `${config.articleId} should not include ${otherConfig.module}`);
    }
  }
});
