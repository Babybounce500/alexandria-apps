import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inlineExports, safeTemplateReplace } from './build-utils.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const appTemplate = await readFile(path.join(root, 'app.html'), 'utf8');
const drawingSource = await readFile(path.join(root, 'core', 'drawing.js'), 'utf8');
const runtimeSource = await readFile(path.join(root, 'core', 'runtime.js'), 'utf8');
const licenseText = await readFile(path.join(root, 'LICENSE'), 'utf8');
const fontPath = path.join(root, 'fonts', 'Orbitron-Variable.woff2');
const fontBytes = await readFile(fontPath);
const fontLicenseText = await readFile(path.join(root, 'fonts', 'OFL.txt'), 'utf8');
const embeddedFontUrl = `data:font/woff2;base64,${fontBytes.toString('base64')}`;
const sharedCoreSource = [
  '// SPDX-License-Identifier: Apache-2.0',
  '// Shared Alexandria Code drawing and interaction core.',
  '// File: core/drawing.js',
  drawingSource.trimEnd(),
  '',
  '// File: core/runtime.js',
  runtimeSource.trimEnd(),
  '',
].join('\n');
const configDir = path.join(root, 'configs');
const configFiles = (await readdir(configDir)).filter(file => file.endsWith('.json')).sort();
const configs = await Promise.all(configFiles.map(async file => JSON.parse(await readFile(path.join(configDir, file), 'utf8'))));

const siteRootFlag = process.argv.indexOf('--site-root');
const siteRoot = siteRootFlag >= 0 ? path.resolve(process.argv[siteRootFlag + 1] ?? '.') : null;
const outputDir = siteRoot ? path.join(siteRoot, 'web', 'code', 'apps') : path.join(root, 'dist');
const galleryPath = siteRoot ? path.join(siteRoot, 'web', 'code', 'index.html') : path.join(root, '..', 'index.html');
const indexPath = siteRoot ? path.join(siteRoot, 'web', 'code', 'index.json') : path.join(root, '..', 'code-index.json');
const sharedCorePath = siteRoot
  ? path.join(siteRoot, 'web', 'code', 'alexandria-shared-core.js')
  : path.join(root, 'alexandria-shared-core.js');

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function safeJson(value) {
  return JSON.stringify(value).replace(/</g, () => '\\u003c');
}

function buildIndex(items, integrated) {
  return items.map(config => ({
    articleId: config.articleId,
    app: integrated ? `apps/${config.articleId}.html` : `curve-lab/dist/${config.articleId}.html`,
    title: config.title,
    domain: config.domain,
    tags: config.tags ?? [],
    purpose: config.purpose,
  }));
}

function makeGallery(integrated, manifestName) {
  const appPrefix = integrated ? 'apps/' : 'curve-lab/dist/';
  const fontUrl = integrated ? 'fonts/Orbitron-Variable.woff2' : 'curve-lab/fonts/Orbitron-Variable.woff2';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
  <meta name="description" content="Interactive, source-grounded learning apps for Alexandria encyclopedia articles.">
  <title>Alexandria Code · Curve Lab</title>
  <style>
    @font-face{font-family:Orbitron;src:url(${JSON.stringify(fontUrl)}) format("woff2");font-style:normal;font-weight:400 900;font-display:swap}
    :root{color-scheme:dark;--bg:#0b1320;--deep:#070d15;--panel:#111c2e;--panel-high:#192840;--line:#2a3d5c;--text:#dfeaff;--muted:#a3bbd9;--accent:#4fe3d0;--green:#8be04e;--focus:#4fe3d0;--display:Orbitron,system-ui,sans-serif;font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
    @media(prefers-color-scheme:light){:root{color-scheme:light;--bg:#f2f6fb;--deep:#e4ebf5;--panel:#fff;--panel-high:#e8eff8;--line:#b9c7dc;--text:#132036;--muted:#46566f;--accent:#00756a;--green:#3f7d00;--focus:#005c53}}
    *{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;min-width:320px;background:radial-gradient(ellipse at 50% -25%,color-mix(in srgb,var(--accent) 8%,transparent),transparent 55%),var(--bg);color:var(--text)}
    a{color:var(--accent);text-underline-offset:.2em}:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
    .wrap{width:min(1040px,calc(100% - 2rem));margin:auto}.top{border-bottom:1px solid var(--line);background:var(--deep)}
    .top-in{display:flex;align-items:center;justify-content:space-between;min-height:64px;gap:1rem}
    .brand{color:var(--text);font:700 .86rem/1.2 var(--display);letter-spacing:.035em;text-decoration:none;text-transform:uppercase}.brand b{color:var(--accent)}
    header.main{padding:clamp(2rem,7vw,5rem) 0 2rem}.eyebrow{color:var(--accent);font-size:.72rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
    h1{margin:.4rem 0;color:var(--accent);font:700 clamp(2.2rem,7vw,4.5rem)/1.05 var(--display);letter-spacing:-.025em}header.main p{max-width:65ch;color:var(--muted)}
    .filters{display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,.45fr);gap:.7rem;margin:1rem 0}
    .filters label{display:block;min-width:0}input,select{display:block;width:100%;min-width:0;min-height:44px;padding:.6rem .75rem;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--text);font:inherit}
    input:focus-visible,select:focus-visible{border-color:var(--accent)}
    .entry-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr));gap:1rem;padding:0 0 3rem;margin:0;list-style:none}.entry{display:flex;flex-direction:column;overflow:hidden;padding:0;border:1px solid var(--line);border-radius:14px;background:linear-gradient(145deg,color-mix(in srgb,var(--panel-high) 20%,var(--panel)),var(--panel) 44%);box-shadow:0 12px 32px color-mix(in srgb,var(--deep) 30%,transparent);transition:border-color .18s ease,transform .18s ease}
    .entry:hover{transform:translateY(-2px);border-color:var(--accent)}
    .thumb{display:block;border-bottom:1px solid var(--line);background:#070d15}.thumb img{display:block;width:100%;height:auto;aspect-ratio:16/10}.info{flex:1;padding:.9rem 1rem .4rem}.entry h2{margin:.15rem 0 .35rem;font-size:1.15rem}.entry h2 a{text-decoration:none;color:var(--text)}.entry p{margin:.2rem 0;color:var(--muted)}
    .micro{font-size:.68rem!important;font-weight:800;letter-spacing:.12em;color:var(--green)!important}.article{display:inline-block;margin-top:.35rem;font-size:.82rem}
    .open{margin:.4rem 1rem 1rem;text-align:center;padding:.6rem .8rem;border:1px solid var(--accent);border-radius:9px;text-decoration:none;font-weight:700;transition:background-color .18s ease,color .18s ease}.open:hover{background:var(--accent);color:var(--deep)}
    .empty{padding:1rem;border:1px dashed var(--line);border-radius:12px;color:var(--muted)}.status{min-height:1.5rem;color:var(--muted);font-size:.85rem}
    .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    footer{padding:1rem 0 2rem;border-top:1px solid var(--line);color:var(--muted);font-size:.8rem}footer p{margin:.3rem 0}
    ::selection{color:var(--deep);background:var(--accent)}
    @media(max-width:600px){.filters{grid-template-columns:1fr}}
    @media(max-width:380px){.wrap{width:calc(100% - 1.25rem)}.top-in{min-height:58px}.brand{font-size:.72rem}.top-in>a:last-child{font-size:.82rem}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{scroll-behavior:auto!important;transition-duration:.01ms!important;animation-duration:.01ms!important}}
  </style>
</head>
<body>
  <div class="top"><div class="wrap top-in"><a class="brand" href="https://babybounce500.github.io/alexandria/"><b>A</b> Alexandria · Code</a><a href="https://babybounce500.github.io/alexandria/">Encyclopedia home</a></div></div>
  <main class="wrap">
    <header class="main"><p class="eyebrow">Interactive learning · Curve Lab</p><h1>Alexandria Code</h1><p>Small mathematical instruments grounded in Alexandria articles. Adjust a parameter, inspect the result, and follow each claim back to its source.</p></header>
    <div class="filters"><label><span class="sr-only">Search apps</span><input id="search" type="search" placeholder="Search apps, topics, or tags"></label><label><span class="sr-only">Filter by domain</span><select id="domain"><option value="">All domains</option></select></label></div>
    <p id="status" class="status" role="status" aria-live="polite"></p>
    <ul id="entries" class="entry-list"></ul>
    <p id="empty" class="empty" hidden>No apps match this search.</p>
    <p class="micro" id="music-apps">Music apps</p>
    <ul class="entry-list">
      <li class="entry">
        <a class="thumb" href="music-apps/" tabindex="-1" aria-hidden="true"><img src="music-apps/thumbs/dj-studio.webp" width="480" height="300" loading="lazy" alt=""></a>
        <div class="info">
          <p class="micro">Music · Browser</p>
          <h2><a href="music-apps/">Music Apps</a></h2>
          <p>DJ-Pult, DJ-Studio and the FINAL mega mix. Audio stays in your browser.</p>
        </div>
        <a class="open" href="music-apps/" aria-label="Open music apps">Open music apps</a>
      </li>
    </ul>
  </main>
  <footer><div class="wrap"><p>Article excerpts: Alexandria, CC BY-SA 4.0.</p><p>Interactive code is educational and is not professional advice.</p><p>Software: Apache-2.0.</p></div></footer>
  <script>
    const prefix=${JSON.stringify(appPrefix)};
    const manifestName=${JSON.stringify(manifestName)};
    const thumbs=${JSON.stringify(integrated ? 'thumbs/' : 'curve-lab/thumbs/')};
    const search=document.getElementById('search');
    const domain=document.getElementById('domain');
    const entries=document.getElementById('entries');
    const status=document.getElementById('status');
    const empty=document.getElementById('empty');
    function el(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
    function render(items){
      const query=search.value.trim().toLocaleLowerCase();
      const selectedDomain=domain.value;
      const shown=items.filter(item=>(!selectedDomain||item.domain===selectedDomain)&&(!query||[item.title,item.domain,item.purpose,...item.tags].join(' ').toLocaleLowerCase().includes(query)));
      entries.replaceChildren(...shown.map(item=>{
        const li=el('li','entry');
        const info=el('div','info');
        const shot=el('a','thumb');shot.href=prefix+encodeURIComponent(item.articleId)+'.html';shot.tabIndex=-1;shot.setAttribute('aria-hidden','true');
        const img=el('img');img.src=thumbs+encodeURIComponent(item.articleId)+'.webp';img.width=480;img.height=300;img.loading='lazy';img.alt='';shot.append(img);
        info.append(el('p','micro',item.domain),el('h2'));
        const heading=info.lastChild;
        const title=el('a','',item.title);title.href=prefix+encodeURIComponent(item.articleId)+'.html';heading.append(title);
        info.append(el('p','',item.purpose));
        const article=el('a','article','Open the source article');article.href='https://babybounce500.github.io/alexandria/#/a/'+encodeURIComponent(item.articleId);info.append(article);
        const open=el('a','open','Open lab');open.href=prefix+encodeURIComponent(item.articleId)+'.html';open.setAttribute('aria-label','Open '+item.title+' lab');
        li.append(shot,info,open);return li;
      }));
      empty.hidden=shown.length!==0;
      status.textContent=shown.length+' of '+items.length+' apps';
    }
    fetch(manifestName).then(response=>{if(!response.ok)throw new Error('Index unavailable');return response.json();}).then(items=>{
      const domains=[...new Set(items.map(item=>item.domain))].sort();
      for(const value of domains){const option=el('option','',value);option.value=value;domain.append(option);}
      search.addEventListener('input',()=>render(items));
      domain.addEventListener('change',()=>render(items));
      render(items);
    }).catch(()=>{status.textContent='The app index could not be loaded.';});
  </script>
</body>
</html>`;
}

await mkdir(outputDir, { recursive: true });
await mkdir(path.dirname(sharedCorePath), { recursive: true });
await writeFile(sharedCorePath, sharedCoreSource, 'utf8');
if (siteRoot) {
  const publicFontDir = path.join(siteRoot, 'web', 'code', 'fonts');
  await mkdir(publicFontDir, { recursive: true });
  await copyFile(fontPath, path.join(publicFontDir, 'Orbitron-Variable.woff2'));
  await copyFile(path.join(root, 'fonts', 'OFL.txt'), path.join(publicFontDir, 'OFL.txt'));
  const publicThumbDir = path.join(siteRoot, 'web', 'code', 'thumbs');
  await mkdir(publicThumbDir, { recursive: true });
  for (const config of configs) await copyFile(path.join(root, 'thumbs', `${config.articleId}.webp`), path.join(publicThumbDir, `${config.articleId}.webp`));
}
for (const config of configs) {
  if (!config.articleId || !config.source?.length || !config.module) throw new Error(`Invalid app config: ${config.title ?? 'untitled'}`);
  const modulePath = path.join(root, 'modules', `${config.module}.js`);
  const moduleSource = await readFile(modulePath, 'utf8');
  const appSource = `// SPDX-License-Identifier: Apache-2.0\n${moduleSource}`;
  const bundle = [
    inlineExports(drawingSource),
    inlineExports(runtimeSource),
    inlineExports(moduleSource),
    `const config=JSON.parse(document.getElementById('cfg').textContent);`,
    `const source=JSON.parse(document.getElementById('module-source').textContent);`,
    `const pristineHtml="<!-- SPDX-License-Identifier: Apache-2.0 -->\\n<!doctype html>\\n"+document.documentElement.outerHTML;`,
    `startApp(createModule(drawingHelpers,config),config,source,pristineHtml);`,
  ].join('\n');
  const replacements = [
    ['__CONFIG__', safeJson(config)],
    ['__MODULE_SOURCE__', safeJson(appSource)],
    ['__APACHE_LICENSE__', safeJson(licenseText)],
    ['__FONT_LICENSE__', safeJson(fontLicenseText)],
    ['__ORBITRON_DATA_URL__', embeddedFontUrl],
  ];
  let html = appTemplate;
  for (const [token, value] of replacements) html = safeTemplateReplace(html, token, value);
  html = safeTemplateReplace(html, '/*__APP_BUNDLE__*/', bundle);
  if (replacements.some(([token]) => html.includes(token)) || html.includes('/*__APP_BUNDLE__*/')) {
    throw new Error(`Template placeholders were not replaced for ${config.articleId}`);
  }
  const outputPath = path.join(outputDir, `${config.articleId}.html`);
  await writeFile(outputPath, html, 'utf8');
  const bytes = Buffer.byteLength(html);
  if (bytes >= 90 * 1024) throw new Error(`${config.articleId}.html exceeds 90 KB (${bytes} bytes)`);
  console.log(`Built ${path.basename(outputPath)} (${bytes} bytes)`);
}

const indexItems = buildIndex(configs, Boolean(siteRoot));
await mkdir(path.dirname(indexPath), { recursive: true });
await writeFile(indexPath, `${JSON.stringify(indexItems, null, 2)}\n`, 'utf8');
await mkdir(path.dirname(galleryPath), { recursive: true });
await writeFile(galleryPath, makeGallery(Boolean(siteRoot), siteRoot ? 'index.json' : 'code-index.json'), 'utf8');
console.log(`Built gallery at ${path.relative(process.cwd(), galleryPath)}`);
console.log(`Built article-to-app index at ${path.relative(process.cwd(), indexPath)}`);
