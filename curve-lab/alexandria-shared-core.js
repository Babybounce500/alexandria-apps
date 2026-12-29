// SPDX-License-Identifier: Apache-2.0
// Shared Alexandria Code drawing and interaction core.
// File: core/drawing.js
export const TAU = Math.PI * 2;

export function fmt(value, digits = 3) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)).toString() : '—';
}

export function formatCount(value) {
  return new Intl.NumberFormat('en').format(value);
}

export function color(token) {
  const variable = token.startsWith('--') ? token : `--${token}`;
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || token;
}

export function samples(fn, start, end, count = 900) {
  return Array.from({ length: count + 1 }, (_, i) => fn(start + (end - start) * i / count));
}

export function currentTrace(points, trace = 0.38) {
  return points[Math.min(points.length - 1, Math.round(trace * (points.length - 1)))];
}

export function fitMap(points, width, height, padding = 48) {
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (maxX - minX < 1e-6) { minX -= 1; maxX += 1; }
  if (maxY - minY < 1e-6) { minY -= 1; maxY += 1; }
  const scale = Math.max(1, Math.min(
    (width - padding * 2) / (maxX - minX),
    (height - padding * 2) / (maxY - minY),
  ));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return {
    scale, minX, maxX, minY, maxY, centerX, centerY, width, height,
    toScreen(point) {
      return { x: width / 2 + (point.x - centerX) * scale, y: height / 2 - (point.y - centerY) * scale };
    },
    toWorld(point) {
      return { x: centerX + (point.x - width / 2) / scale, y: centerY - (point.y - height / 2) / scale };
    },
  };
}

export function setupCanvas(canvas, context) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { width, height };
}

export function drawGrid(context, width, height) {
  context.strokeStyle = color('line');
  context.globalAlpha = .34;
  context.lineWidth = 1;
  const size = 36;
  context.beginPath();
  for (let x = size; x < width; x += size) { context.moveTo(x, 0); context.lineTo(x, height); }
  for (let y = size; y < height; y += size) { context.moveTo(0, y); context.lineTo(width, y); }
  context.stroke();
  context.globalAlpha = 1;
}

export function drawAxes(context, map) {
  context.strokeStyle = color('muted');
  context.globalAlpha = .65;
  context.lineWidth = 1;
  context.beginPath();
  if (map.minX <= 0 && map.maxX >= 0) {
    const x = map.toScreen({ x: 0, y: 0 }).x;
    context.moveTo(x, 0); context.lineTo(x, map.height);
  }
  if (map.minY <= 0 && map.maxY >= 0) {
    const y = map.toScreen({ x: 0, y: 0 }).y;
    context.moveTo(0, y); context.lineTo(map.width, y);
  }
  context.stroke();
  context.globalAlpha = 1;
}

export function drawPath(context, points, map, stroke, width = 2.4, dash = []) {
  if (points.length < 2) return;
  context.beginPath();
  context.setLineDash(dash);
  const first = map.toScreen(points[0]);
  context.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i += 1) {
    const point = map.toScreen(points[i]);
    context.lineTo(point.x, point.y);
  }
  context.strokeStyle = stroke;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
  context.setLineDash([]);
}

export function drawPoint(context, point, map, fill = color('warm'), radius = 5) {
  const screen = map.toScreen(point);
  context.beginPath();
  context.arc(screen.x, screen.y, radius, 0, TAU);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = color('bg-deep');
  context.lineWidth = 2;
  context.stroke();
}

export function drawMappedCircle(context, center, radius, map, stroke, fill = '') {
  const screen = map.toScreen(center);
  context.beginPath();
  context.arc(screen.x, screen.y, radius * map.scale, 0, TAU);
  context.strokeStyle = stroke;
  context.lineWidth = 1.4;
  if (fill) { context.fillStyle = fill; context.fill(); }
  context.stroke();
}

export function drawColoredPath(context, points, map, hue = 168) {
  if (points.length < 2) return;
  context.lineWidth = 2.1;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (let i = 1; i < points.length; i += 1) {
    const a = map.toScreen(points[i - 1]);
    const b = map.toScreen(points[i]);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.strokeStyle = `hsl(${hue} 68% ${Math.round(38 + 30 * i / points.length)}%)`;
    context.stroke();
  }
}

export const drawingHelpers = {
  TAU, fmt, formatCount, color, samples, currentTrace, fitMap, setupCanvas,
  drawGrid, drawAxes, drawPath, drawPoint, drawMappedCircle, drawColoredPath,
};

// File: core/runtime.js
export function startApp(appModule, config, sourceCode, pristineHtml) {
  const byId = id => document.getElementById(id);
  const makeElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const state = appModule.createState();
  const values = Object.fromEntries(Object.entries(appModule.params).map(([key, item]) => [key, item.value]));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const plot = byId('plot');
  const plotContext = plot.getContext('2d');
  const secondaryCanvas = byId('curvature-plot');
  const secondaryContext = secondaryCanvas.getContext('2d');
  const traceRange = byId('trace-range');
  const rangeInputs = new Map();
  let hooks = {};
  let lastMap = null;
  let animationFrame = 0;
  let previousFrameTime = 0;

  byId('app-title').textContent = config.title;
  byId('domain-label').textContent = `${config.domain} · Interactive curve`;
  byId('purpose').textContent = config.purpose;
  byId('stage-heading').textContent = config.title;
  byId('construction-button').textContent = config.labels.construction;
  byId('article-link').href = `https://babybounce500.github.io/alexandria/#/a/${encodeURIComponent(config.articleId)}`;
  byId('footer-article').href = `https://babybounce500.github.io/alexandria/#/a/${encodeURIComponent(config.articleId)}`;
  byId('footer-article').textContent = `Read ${config.title} in Alexandria`;
  plot.setAttribute('aria-label', `${config.title}: interactive drawing`);
  if (appModule.secondaryPlot) {
    secondaryCanvas.hidden = false;
    byId('curvature-caption').hidden = false;
  }
  if (appModule.animation) byId('play-button').hidden = false;

  for (const item of config.source) {
    const line = makeElement('li');
    line.append(
      makeElement('span', 'sentence-tag', `Article sentence ${item.sentence}`),
      makeElement('span', '', `“${item.quote}”`),
    );
    byId('source-list').append(line);
  }
  for (const experiment of config.experiments) byId('try-list').append(makeElement('li', '', experiment));

  function setStatus(message = '') {
    byId('status').textContent = message;
  }

  function updateReadout() {
    const result = appModule.metrics({ values, state });
    byId('metrics').replaceChildren(...result.items.map(([label, value]) => {
      const metric = makeElement('div', 'metric');
      metric.append(makeElement('span', '', label), makeElement('strong', '', value));
      return metric;
    }));
    byId('formula').textContent = result.formula;
  }

  function render({ announce } = {}) {
    if (!plotContext) return;
    const { width, height } = setupCanvas(plot, plotContext);
    const points = appModule.render({
      context: plotContext,
      width,
      height,
      values,
      state,
      secondaryCanvas,
      secondaryContext,
    });
    lastMap = fitMap(points, width, height);
    traceRange.value = String(state.trace);
    byId('trace-value').textContent = `${Math.round(state.trace * 100)}%`;
    updateReadout();
    if (announce) setStatus(announce);
  }

  function syncRange(key) {
    const control = rangeInputs.get(key);
    if (!control) return;
    control.input.value = String(values[key]);
    control.output.textContent = `${fmt(values[key], 2)} ${control.item.unit}`;
  }

  function addRange(parent, key, item) {
    const wrap = makeElement('label', 'range-control');
    wrap.htmlFor = `control-${key}`;
    const heading = makeElement('span', 'range-heading');
    const name = makeElement('span', '', item.label);
    const output = makeElement('output', '', `${fmt(values[key], 2)} ${item.unit}`);
    output.htmlFor = `control-${key}`;
    heading.append(name, output);
    const input = document.createElement('input');
    input.type = 'range';
    input.id = `control-${key}`;
    input.min = String(item.min);
    input.max = String(item.max);
    input.step = String(item.step);
    input.value = String(values[key]);
    input.setAttribute('aria-label', item.label);
    input.addEventListener('input', () => {
      values[key] = Number(input.value);
      output.textContent = `${fmt(values[key], 2)} ${item.unit}`;
      hooks.parameterChanged?.(key, values[key]);
      state.playing = false;
      updatePlayButton();
      render({ announce: `${item.label} updated.` });
    });
    wrap.append(heading, input);
    parent.append(wrap);
    rangeInputs.set(key, { input, output, item });
  }
  for (const [key, item] of Object.entries(appModule.params)) addRange(byId('controls'), key, item);

  hooks = appModule.mount?.({
    extra: byId('extra-controls'),
    values,
    state,
    makeElement,
    render,
    syncRange,
  }) ?? {};

  for (const preset of config.presets) {
    const button = makeElement('button', 'button', preset.label);
    button.type = 'button';
    button.addEventListener('click', () => {
      for (const [key, next] of Object.entries(preset.values)) {
        values[key] = next;
        syncRange(key);
        hooks.parameterChanged?.(key, next);
      }
      state.playing = false;
      updatePlayButton();
      render({ announce: `${preset.label} preset applied.` });
    });
    byId('presets').append(button);
  }

  traceRange.addEventListener('input', () => {
    state.trace = Number(traceRange.value);
    state.playing = false;
    updatePlayButton();
    render({ announce: 'Trace position updated.' });
  });
  byId('construction-button').addEventListener('click', event => {
    state.showConstruction = !state.showConstruction;
    event.currentTarget.setAttribute('aria-pressed', String(state.showConstruction));
    render({ announce: state.showConstruction ? 'Construction view shown.' : 'Construction view hidden.' });
  });

  function updatePlayButton() {
    const button = byId('play-button');
    button.textContent = state.playing ? 'Pause rolling wheel' : 'Play rolling wheel';
    button.setAttribute('aria-pressed', String(state.playing));
  }
  function animate(now) {
    if (!state.playing) return;
    if (previousFrameTime) {
      const elapsed = Math.min(80, now - previousFrameTime);
      const speed = Number(values[appModule.animation?.speedKey] ?? 1);
      state.trace = (state.trace + elapsed / 1000 * speed) % 1;
      render();
    }
    previousFrameTime = now;
    animationFrame = requestAnimationFrame(animate);
  }
  byId('play-button').addEventListener('click', () => {
    if (reducedMotion.matches) {
      setStatus('Reduced motion is enabled. Use the trace slider to step through the wheel.');
      return;
    }
    state.playing = !state.playing;
    previousFrameTime = 0;
    updatePlayButton();
    if (state.playing) {
      setStatus('Wheel moving. Pause or scrub the trace slider.');
      animationFrame = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(animationFrame);
      setStatus('Animation paused.');
    }
  });

  if (appModule.draggablePoints && hooks.pointerDown && hooks.pointerMove) {
    plot.addEventListener('pointerdown', event => {
      if (!lastMap) return;
      const rect = plot.getBoundingClientRect();
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      state.dragPoint = hooks.pointerDown({ point, map: lastMap });
      if (state.dragPoint >= 0) {
        plot.setPointerCapture(event.pointerId);
        render();
      }
    });
    plot.addEventListener('pointermove', event => {
      if (state.dragPoint < 0 || !lastMap) return;
      const rect = plot.getBoundingClientRect();
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      if (hooks.pointerMove({ point, map: lastMap })) render();
    });
    const stopDrag = () => {
      if (state.dragPoint < 0) return;
      hooks.pointerUp?.();
      render({ announce: 'Control point moved.' });
    };
    plot.addEventListener('pointerup', stopDrag);
    plot.addEventListener('pointercancel', stopDrag);
  }

  const tabs = [byId('interactive-tab'), byId('code-tab')];
  function selectTab(selected) {
    const codeActive = selected === byId('code-tab');
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    byId('interactive-view').hidden = codeActive;
    byId('code-view').hidden = !codeActive;
    if (codeActive && !byId('source-code').dataset.ready) {
      highlightSource(sourceCode, byId('source-code'));
      byId('source-code').dataset.ready = 'true';
    }
    selected.focus();
  }
  tabs.forEach(tab => tab.addEventListener('click', () => selectTab(tab)));
  byId('tab-list').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = tabs.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (current + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    selectTab(tabs[next]);
  });

  byId('copy-code').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(sourceCode);
      setStatus('App module source copied.');
    } catch {
      setStatus('Clipboard access is unavailable. Select the source text and copy it.');
    }
  });
  function downloadFile(filename, contents, type) {
    const blob = new Blob([contents], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  byId('download-module').addEventListener('click', () => {
    downloadFile(`${config.module}.js`, sourceCode, 'text/javascript;charset=utf-8');
    setStatus('App module download started.');
  });
  byId('download-html').addEventListener('click', () => {
    downloadFile(`${config.articleId}.html`, pristineHtml, 'text/html;charset=utf-8');
    setStatus('Standalone HTML download started.');
  });

  const resizeObserver = new ResizeObserver(() => render());
  resizeObserver.observe(plot);
  window.addEventListener('resize', () => render(), { passive: true });
  render();
}

export function highlightSource(source, container) {
  const code = container.querySelector('code');
  const tokenPattern = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:export|function|return|const|let|var|new|if|else|for|while|throw|class|extends|async|await|import|from)\b|\b\d+(?:\.\d+)?\b)/g;
  let cursor = 0;
  for (const match of source.matchAll(tokenPattern)) {
    if (match.index > cursor) code.append(document.createTextNode(source.slice(cursor, match.index)));
    const span = document.createElement('span');
    span.className = match[0].startsWith('//') || match[0].startsWith('/*') ? 'token-comment'
      : /^["'`]/.test(match[0]) ? 'token-string'
        : /^\d/.test(match[0]) ? 'token-number' : 'token-keyword';
    span.textContent = match[0];
    code.append(span);
    cursor = match.index + match[0].length;
  }
  if (cursor < source.length) code.append(document.createTextNode(source.slice(cursor)));
}
