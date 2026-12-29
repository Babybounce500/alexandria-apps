// SPDX-License-Identifier: Apache-2.0
// Renders one 16:10 WebP thumbnail per built app from its canvas, using headless Chrome (DevTools protocol, no dependencies).
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = path.join(root, 'thumbs');
const profile = await mkdtemp(path.join(os.tmpdir(), 'thumbs-'));
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let page;
for (let i = 0; i < 50 && !page; i++) { await sleep(200); try { page = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(t => t.type === 'page'); } catch {} }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); });
const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
await mkdir(out, { recursive: true });
const crop = `(() => { const c = document.getElementById('plot'); const o = document.createElement('canvas'); o.width = 480; o.height = 300;
  const x = o.getContext('2d'); x.fillStyle = '#070d15'; x.fillRect(0, 0, 480, 300);
  const s = Math.min(480 / c.width, 300 / c.height); x.drawImage(c, (480 - c.width * s) / 2, (300 - c.height * s) / 2, c.width * s, c.height * s);
  return o.toDataURL('image/webp', 0.86); })()`;
for (const file of (await readdir(path.join(root, 'dist'))).filter(f => f.endsWith('.html')).sort()) {
  await send('Page.navigate', { url: pathToFileURL(path.join(root, 'dist', file)).href });
  await sleep(1500);
  const r = await send('Runtime.evaluate', { expression: crop, returnByValue: true });
  const data = Buffer.from(r.result.result.value.split(',')[1], 'base64');
  await writeFile(path.join(out, file.replace('.html', '.webp')), data);
  console.log(file.replace('.html', '.webp'), data.length, 'bytes');
}
ws.close(); proc.kill(); await sleep(500); await rm(profile, { recursive: true, force: true }).catch(() => {});
