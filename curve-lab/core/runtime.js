export function startApp(appModule, config, sourceCode) {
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
  byId('download-html').addEventListener('click', () => {
    const page = document.documentElement.cloneNode(true);
    page.querySelector('#interactive-tab').setAttribute('aria-selected', 'true');
    page.querySelector('#interactive-tab').tabIndex = 0;
    page.querySelector('#code-tab').setAttribute('aria-selected', 'false');
    page.querySelector('#code-tab').tabIndex = -1;
    page.querySelector('#interactive-view').hidden = false;
    page.querySelector('#code-view').hidden = true;
    const blob = new Blob([`<!-- SPDX-License-Identifier: Apache-2.0 -->\n<!doctype html>\n${page.outerHTML}`], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.articleId}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
