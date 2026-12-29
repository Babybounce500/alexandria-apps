export function integrateSimpson(fn, start, end, intervals = 2000) {
  const count = Math.max(2, Math.floor(intervals / 2) * 2);
  const step = (end - start) / count;
  let sum = fn(start) + fn(end);
  for (let i = 1; i < count; i += 1) sum += (i % 2 === 0 ? 2 : 4) * fn(start + step * i);
  return sum * step / 3;
}

export function fresnel(x, intervals = 10000) {
  const c = integrateSimpson(u => Math.cos(Math.PI * u * u / 2), 0, x, intervals);
  const s = integrateSimpson(u => Math.sin(Math.PI * u * u / 2), 0, x, intervals);
  return { c, s };
}

export function clothoidPoint(s, scale = 1) {
  if (!(scale > 0)) throw new RangeError('Scale must be positive.');
  const u = s / (scale * Math.sqrt(Math.PI));
  const { c, s: fresnelS } = fresnel(u, 1000);
  const factor = scale * Math.sqrt(Math.PI);
  return { x: factor * c, y: factor * fresnelS, curvature: s / (scale * scale) };
}

export function createModule(helpers, config) {
  const { fmt, color, samples, fitMap, setupCanvas, drawGrid, drawAxes, drawPath, drawPoint } = helpers;
  return {
    id: 'clothoid',
    params: config.parameters,
    secondaryPlot: true,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state, secondaryContext, secondaryCanvas }) {
      const points = samples(s => clothoidPoint(s, values.scale), 0, values.length, 700);
      const map = fitMap(points, width, height);
      drawGrid(context, width, height);
      drawAxes(context, map);
      drawPath(context, points, map, color('accent'), 2.6);
      const traceS = state.trace * values.length;
      const trace = clothoidPoint(traceS, values.scale);
      drawPoint(context, trace, map);

      const size = setupCanvas(secondaryCanvas, secondaryContext);
      const valuesForCurve = samples(s => ({ x: s, y: s / (values.scale * values.scale) }), 0, values.length, 150);
      const profileMap = fitMap(valuesForCurve, size.width, size.height, 28);
      drawGrid(secondaryContext, size.width, size.height);
      drawAxes(secondaryContext, profileMap);
      drawPath(secondaryContext, valuesForCurve, profileMap, color('secondary'), 2);
      drawPoint(secondaryContext, { x: traceS, y: trace.curvature }, profileMap, color('warm'), 4);
      secondaryContext.fillStyle = color('muted');
      secondaryContext.font = '11px system-ui, sans-serif';
      secondaryContext.fillText('s · units', size.width - 64, size.height - 10);
      secondaryContext.save();
      secondaryContext.translate(14, 68);
      secondaryContext.rotate(-Math.PI / 2);
      secondaryContext.fillText('κ(s) · 1 / units', 0, 0);
      secondaryContext.restore();
      return points;
    },
    metrics({ values, state }) {
      const traceS = state.trace * values.length;
      const trace = clothoidPoint(traceS, values.scale);
      return {
        items: [
          ['Arc length s', `${fmt(traceS)} units`],
          ['Curvature κ(s)', `${fmt(trace.curvature)} per unit`],
          ['End curvature', `${fmt(values.length / (values.scale ** 2))} per unit`],
          ['Trace coordinates', `(${fmt(trace.x)}, ${fmt(trace.y)})`],
          ['Start curvature', '0 per unit'],
        ],
        formula: 'κ(s) = s / A² · Fresnel coordinates use C and S (Abramowitz & Stegun, §7.3)',
      };
    },
  };
}
