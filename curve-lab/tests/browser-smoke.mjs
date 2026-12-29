import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const candidates = [process.env.CHROMIUM_PATH, '/repl/tools/bin/chromium', 'chromium'].filter(Boolean);
let executable = '';
for (const candidate of candidates) {
  try {
    await access(candidate);
    executable = candidate;
    break;
  } catch {}
}
if (!executable) {
  console.log('Browser smoke test skipped: Chromium is unavailable. See the manual checklist in README.md.');
  process.exit(0);
}

const webRoot = path.resolve(root, '..');
let galleryFixture = false;
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const filePath = path.resolve(webRoot, `.${pathname}`);
    if (!filePath.startsWith(`${webRoot}${path.sep}`)) {
      response.writeHead(403).end();
      return;
    }
    let body = await readFile(filePath);
    if (galleryFixture && filePath.endsWith(`${path.sep}code-index.json`)) {
      const items = JSON.parse(body.toString('utf8'));
      items.push({
        articleId: 'browser-smoke-extra',
        title: 'Browser Smoke Extra',
        domain: 'Test domain',
        purpose: 'Exercises the domain filter.',
        tags: ['browser'],
        app: 'browser-smoke-extra.html',
      });
      body = Buffer.from(JSON.stringify(items));
    }
    const contentType = filePath.endsWith('.html') ? 'text/html; charset=utf-8'
      : filePath.endsWith('.json') ? 'application/json; charset=utf-8'
        : filePath.endsWith('.js') ? 'text/javascript; charset=utf-8'
          : filePath.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
    response.writeHead(200, { 'content-type': contentType }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const httpOrigin = `http://127.0.0.1:${server.address().port}`;

const profile = await mkdtemp(path.join(os.tmpdir(), 'alexandria-curve-chrome-'));
const child = spawn(executable, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--allow-file-access-from-files',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

function failIfStopped() {
  if (child.exitCode !== null) throw new Error(`Chromium exited with code ${child.exitCode}.`);
}
async function waitForPort() {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 100; attempt += 1) {
    failIfStopped();
    try {
      const [port] = (await readFile(portFile, 'utf8')).split(/\r?\n/);
      if (port) return Number(port);
    } catch {}
    await delay(100);
  }
  throw new Error('Chromium did not publish a DevTools port.');
}
async function waitForTarget(port) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const page = targets.find(target => target.type === 'page');
      if (page?.webSocketDebuggerUrl) return page;
    } catch {}
    await delay(100);
  }
  throw new Error('Could not connect to the Chromium page target.');
}

let socket;
try {
  const port = await waitForPort();
  const target = await waitForTarget(port);
  socket = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  const browserErrors = [];
  let nextId = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') browserErrors.push(message.params.exceptionDetails.text);
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      browserErrors.push(message.params.entry.text);
    }
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`Chromium command timed out: ${method}`));
      }
    }, 10000).unref();
  });
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Log.enable');

  const pages = (await import('node:fs/promises')).readdir(dist);
  for (const file of (await pages).filter(name => name.endsWith('.html')).sort()) {
    browserErrors.length = 0;
    await command('Page.navigate', { url: `${httpOrigin}/curve-lab/dist/${file}` });
    let state;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const ready = await command('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
      if (ready.result.value === 'complete') {
        state = await command('Runtime.evaluate', {
           expression: `(async () => {
            const canvas = document.getElementById('plot');
            const ctx = canvas.getContext('2d');
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let drawn = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) drawn++;
            const trace = document.getElementById('trace-range');
            const before = document.getElementById('trace-value').textContent;
            trace.value = '0.71';
            trace.dispatchEvent(new Event('input', { bubbles: true }));
            const after = document.getElementById('trace-value').textContent;
            const control = document.querySelector('#controls input[type="range"]');
            const controlBefore = document.getElementById('metrics').innerText;
            control.value = control.max;
            control.dispatchEvent(new Event('input', { bubbles: true }));
             const metricsLive = document.getElementById('metrics').getAttribute('aria-live');
             const source = JSON.parse(document.getElementById('module-source').textContent);
             Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copiedSource = text; } } });
             document.getElementById('code-tab').click();
             const code = document.querySelector('#source-code code');
             const codeVisible = getComputedStyle(document.getElementById('code-view')).display !== 'none';
             const highlightedTokens = code.querySelectorAll('span').length;
             document.getElementById('copy-code').click();
             await new Promise(resolve => setTimeout(resolve, 0));
             let downloadedBlob = null;
             let downloadedName = '';
             Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: blob => { downloadedBlob = blob; return 'blob:curve-lab-test'; } });
             HTMLAnchorElement.prototype.click = function() { downloadedName = this.download; };
              async function captureDownload(id) {
                downloadedBlob = null;
                downloadedName = '';
                document.getElementById(id).click();
                return { name: downloadedName, text: downloadedBlob ? await downloadedBlob.text() : '' };
              }
              const moduleDownload = await captureDownload('download-module');
              downloadedName = '';
              const coreLink = document.getElementById('download-core');
              coreLink.click();
              const coreDownload = { name: downloadedName, href: coreLink.href };
              const htmlDownload = await captureDownload('download-html');
              const downloadedHtml = htmlDownload.text;
             const downloadedPage = new DOMParser().parseFromString(downloadedHtml, 'text/html');
              await document.fonts.ready;
              const ids = [...document.querySelectorAll('[id]')].map(node => node.id);
             document.getElementById('interactive-tab').click();
            return {
              title: document.title,
              canvasWidth: canvas.width,
              canvasHeight: canvas.height,
              drawnPixels: drawn,
              traceUpdated: before !== after,
              controlUpdated: controlBefore !== document.getElementById('metrics').innerText,
              playVisible: getComputedStyle(document.getElementById('play-button')).display !== 'none',
              curvatureVisible: getComputedStyle(document.getElementById('curvature-plot')).display !== 'none',
               sourceItems: document.querySelectorAll('#source-list li').length,
                experimentItems: document.querySelectorAll('#try-list li').length,
                rangeControls: document.querySelectorAll('#controls .range-control').length,
                idsAreUnique: new Set(ids).size === ids.length,
                displayFontLoaded: document.fonts.check('700 20px Orbitron'),
               metricsLive,
               codeVisible,
               sourceLength: code.textContent.length,
               sourceHasHeader: source.startsWith('// SPDX-License-Identifier: Apache-2.0'),
               highlightedTokens,
               copyWorked: window.__copiedSource === source,
                moduleDownloadName: moduleDownload.name,
                moduleDownloadHasHeader: moduleDownload.text.startsWith('// SPDX-License-Identifier: Apache-2.0'),
                coreDownloadName: coreDownload.name,
                coreDownloadHref: coreDownload.href,
                downloadName: htmlDownload.name,
               downloadHasLicense: downloadedHtml.includes('SPDX-License-Identifier: Apache-2.0')
                  && JSON.parse(downloadedPage.getElementById('apache-license').textContent).includes('Apache License')
                  && JSON.parse(downloadedPage.getElementById('orbitron-license').textContent).includes('SIL OPEN FONT LICENSE'),
                downloadHasEmbeddedFont: downloadedHtml.includes('data:font/woff2;base64,'),
               downloadStartsInteractive: downloadedPage.getElementById('interactive-tab')?.getAttribute('aria-selected') === 'true'
                 && !downloadedPage.getElementById('interactive-view')?.hidden,
                interactiveRestored: getComputedStyle(document.getElementById('interactive-view')).display !== 'none',
                downloadedHtml: ${JSON.stringify(file.endsWith('-cycloid.html'))} ? downloadedHtml : ''
            };
          })()`,
          returnByValue: true,
          awaitPromise: true,
        });
        break;
      }
      await delay(100);
    }
    const result = state?.result?.value;
    assert.ok(result, `${file}: page did not finish loading`);
    assert.ok(result.canvasWidth > 0 && result.canvasHeight > 0, `${file}: canvas has no dimensions`);
    assert.ok(result.drawnPixels > 0, `${file}: canvas remained empty`);
    assert.equal(result.traceUpdated, true, `${file}: trace slider did not update its readout`);
    assert.equal(result.controlUpdated, true, `${file}: parameter slider did not update its readout`);
    assert.equal(result.playVisible, file.endsWith('-cycloid.html'), `${file}: cycloid play control visibility is wrong`);
    assert.equal(result.curvatureVisible, file.endsWith('-clothoid.html'), `${file}: curvature plot visibility is wrong`);
    assert.ok(result.sourceItems >= 2, `${file}: source passages did not render`);
    assert.ok(result.experimentItems >= 2, `${file}: experiments did not render`);
    assert.ok(result.rangeControls >= 1, `${file}: parameter controls did not render`);
    assert.equal(result.idsAreUnique, true, `${file}: page has duplicate IDs`);
    assert.equal(result.displayFontLoaded, true, `${file}: local Orbitron font did not load`);
    assert.equal(result.metricsLive, null, `${file}: metrics must not be announced on every frame`);
    assert.equal(result.codeVisible, true, `${file}: code tab did not open`);
    assert.ok(result.sourceLength > 100, `${file}: app-specific source was not shown`);
    assert.equal(result.sourceHasHeader, true, `${file}: source is missing its SPDX header`);
    assert.ok(result.highlightedTokens > 0, `${file}: source syntax was not highlighted`);
    assert.equal(result.copyWorked, true, `${file}: copy button did not copy app source`);
    assert.ok(result.moduleDownloadName.endsWith('.js'), `${file}: module download name is not a JavaScript file`);
    assert.equal(result.moduleDownloadHasHeader, true, `${file}: module download is missing its SPDX header`);
    assert.equal(result.coreDownloadName, 'alexandria-shared-core.js', `${file}: shared core download name is wrong`);
    assert.ok(result.coreDownloadHref.endsWith('/alexandria-shared-core.js'), `${file}: shared core download target is wrong`);
    assert.ok(result.downloadName.endsWith('.html'), `${file}: download name is not an HTML file`);
    assert.equal(result.downloadHasLicense, true, `${file}: downloaded HTML is missing its SPDX header`);
    assert.equal(result.downloadHasEmbeddedFont, true, `${file}: standalone download is missing the embedded display font`);
    assert.equal(result.downloadStartsInteractive, true, `${file}: downloaded page did not open in its interactive tab`);
    assert.equal(result.interactiveRestored, true, `${file}: failed to return to the interactive tab`);
    const coreResponse = await fetch(result.coreDownloadHref);
    assert.equal(coreResponse.ok, true, `${file}: shared core download returned HTTP ${coreResponse.status}`);
    const coreText = await coreResponse.text();
    assert.match(coreText, /File: core\/drawing\.js/);
    assert.match(coreText, /export function setupCanvas/);
    assert.match(coreText, /File: core\/runtime\.js/);
    assert.match(coreText, /export function startApp/);
    assert.deepEqual(browserErrors, [], `${file}: browser console errors`);
    await command('Runtime.evaluate', { expression: 'document.getElementById("trace-range").focus()' });
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39 });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39 });
    const keyboardValue = await command('Runtime.evaluate', {
      expression: 'document.getElementById("trace-range").value',
      returnByValue: true,
    });
    assert.notEqual(keyboardValue.result.value, '0.71', `${file}: trace slider did not respond to keyboard input`);
    if (file.includes('bezier-curve')) {
      const beforePoint = await command('Runtime.evaluate', { expression: 'document.getElementById("point-0-x").value', returnByValue: true });
      await command('Runtime.evaluate', { expression: 'document.getElementById("point-0-x").focus()' });
      await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39 });
      await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39 });
      const afterPoint = await command('Runtime.evaluate', { expression: 'document.getElementById("point-0-x").value', returnByValue: true });
      assert.notEqual(afterPoint.result.value, beforePoint.result.value, `${file}: Bézier coordinate did not respond to keyboard input`);
    }
    if (file.endsWith('-cycloid.html')) {
      await command('Runtime.evaluate', { expression: 'document.getElementById("play-button").click()' });
      const playing = await command('Runtime.evaluate', {
        expression: 'document.getElementById("play-button").getAttribute("aria-pressed")',
        returnByValue: true,
      });
      assert.equal(playing.result.value, 'true', 'cycloid: play button did not start the animation');
      await delay(120);
      await command('Runtime.evaluate', { expression: 'document.getElementById("play-button").click()' });
      const paused = await command('Runtime.evaluate', {
        expression: 'document.getElementById("play-button").getAttribute("aria-pressed")',
        returnByValue: true,
      });
      assert.equal(paused.result.value, 'false', 'cycloid: pause button did not stop the animation');
      await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await command('Runtime.evaluate', { expression: 'document.getElementById("play-button").click()' });
      const reduced = await command('Runtime.evaluate', {
        expression: '({pressed: document.getElementById("play-button").getAttribute("aria-pressed"), message: document.getElementById("status").textContent})',
        returnByValue: true,
      });
      assert.equal(reduced.result.value.pressed, 'false', 'cycloid: animation ran with reduced motion enabled');
      assert.match(reduced.result.value.message, /Reduced motion is enabled/);
      await command('Emulation.setEmulatedMedia', { features: [] });
    }
    await command('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
    const mobile = await command('Runtime.evaluate', {
      expression: '({width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth})',
      returnByValue: true,
    });
    assert.ok(mobile.result.value.scrollWidth <= mobile.result.value.width, `${file}: horizontal overflow at 360 px`);
    await command('Emulation.clearDeviceMetricsOverride');
    if (file.endsWith('-cycloid.html')) {
      const downloadedPath = path.join(dist, '__downloaded-smoke.html');
      assert.ok(result.downloadedHtml.length > 0, 'cycloid: standalone HTML download was not captured');
      await writeFile(downloadedPath, result.downloadedHtml, 'utf8');
      browserErrors.length = 0;
      try {
        await command('Page.navigate', { url: `${httpOrigin}/curve-lab/dist/__downloaded-smoke.html` });
        let downloadedState;
        for (let attempt = 0; attempt < 80; attempt += 1) {
          downloadedState = await command('Runtime.evaluate', {
            expression: `(async () => {
              await document.fonts.ready;
              return {
                ready: document.readyState,
                sourceItems: document.querySelectorAll('#source-list li').length,
                experimentItems: document.querySelectorAll('#try-list li').length,
                rangeControls: document.querySelectorAll('#controls .range-control').length,
                idsAreUnique: new Set([...document.querySelectorAll('[id]')].map(node => node.id)).size === document.querySelectorAll('[id]').length,
                displayFontLoaded: document.fonts.check('700 20px Orbitron')
              };
            })()`,
            returnByValue: true,
            awaitPromise: true,
          });
          const value = downloadedState.result.value;
          if (value.ready === 'complete' && value.sourceItems > 0) break;
          await delay(100);
        }
        const reopened = downloadedState?.result?.value;
        assert.ok(reopened?.sourceItems > 0, 'downloaded cycloid HTML did not render its source passages');
        assert.equal(reopened.sourceItems, result.sourceItems, 'downloaded cycloid HTML duplicated source passages');
        assert.equal(reopened.experimentItems, result.experimentItems, 'downloaded cycloid HTML duplicated experiments');
        assert.equal(reopened.rangeControls, result.rangeControls, 'downloaded cycloid HTML duplicated parameter controls');
        assert.equal(reopened.idsAreUnique, true, 'downloaded cycloid HTML contains duplicate IDs');
        assert.equal(reopened.displayFontLoaded, true, 'downloaded cycloid HTML did not load its embedded font');
        assert.deepEqual(browserErrors, [], 'downloaded cycloid HTML: browser console errors');
        console.log(`Browser OK downloaded cycloid HTML: ${reopened.sourceItems} quotes, ${reopened.experimentItems} experiments, ${reopened.rangeControls} controls`);
      } finally {
        await rm(downloadedPath, { force: true });
      }
    }
    console.log(`Browser OK ${file}: painted canvas, responsive at 360 px, controls work, ${result.sourceItems} source quotes`);
  }
  browserErrors.length = 0;
  galleryFixture = true;
  await command('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
  await command('Page.navigate', { url: `${httpOrigin}/index.html` });
  let gallery;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    gallery = await command('Runtime.evaluate', {
      expression: `(async () => {
        const entries = document.querySelectorAll('#entries .entry');
        if (entries.length !== 10) return null;
        const search = document.getElementById('search');
        const domain = document.getElementById('domain');
        await document.fonts.ready;
        const initial = entries.length;
        search.value = 'apollonian';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        const searchResultCount = document.querySelectorAll('#entries .entry').length;
        const searchResultTitle = document.querySelector('#entries .entry h2').textContent;
        search.value = '';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        const domainOptions = domain.options.length;
        domain.value = 'Test domain';
        domain.dispatchEvent(new Event('change', { bubbles: true }));
        return {
          initial,
          searchResultCount,
          searchResultTitle,
          domainOptions,
          domainResultCount: document.querySelectorAll('#entries .entry').length,
          searchWidth: search.getBoundingClientRect().width,
          searchLabelWidth: search.parentElement.getBoundingClientRect().width,
          domainWidth: domain.getBoundingClientRect().width,
          domainLabelWidth: domain.parentElement.getBoundingClientRect().width,
          displayFontLoaded: document.fonts.check('700 20px Orbitron'),
          width: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth
        };
      })()`,
      returnByValue: true,
      awaitPromise: true,
    });
    if (gallery.result.value) break;
    await delay(100);
  }
  const galleryResult = gallery?.result?.value;
  assert.ok(galleryResult, 'gallery: index did not load');
  assert.equal(galleryResult.initial, 10, 'gallery: not all apps are discoverable');
  assert.equal(galleryResult.searchResultCount, 1, 'gallery: text search did not filter apps');
  assert.match(galleryResult.searchResultTitle, /Apollonian/i);
  assert.equal(galleryResult.domainOptions, 3, 'gallery: domain filter did not list available domains');
  assert.equal(galleryResult.domainResultCount, 1, 'gallery: domain filter did not isolate the selected domain');
  assert.ok(Math.abs(galleryResult.searchWidth - galleryResult.searchLabelWidth) < 1, 'gallery: search field does not fill its grid column');
  assert.ok(Math.abs(galleryResult.domainWidth - galleryResult.domainLabelWidth) < 1, 'gallery: domain field does not fill its grid column');
  assert.equal(galleryResult.displayFontLoaded, true, 'gallery: local Orbitron font did not load');
  assert.ok(galleryResult.scrollWidth <= galleryResult.width, 'gallery: horizontal overflow at 360 px');
  assert.deepEqual(browserErrors, [], 'gallery: browser console errors');
  console.log('Browser OK gallery: index loaded, app search and domain filter work at 360 px');
} finally {
  if (socket) socket.close();
  child.kill('SIGTERM');
  await new Promise(resolve => {
    if (child.exitCode !== null) return resolve();
    child.once('exit', resolve);
    setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 2000).unref();
  });
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  await new Promise(resolve => server.close(resolve));
}
