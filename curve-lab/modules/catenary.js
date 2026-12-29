export function catenaryY(x, a) {
  const u = x / a;
  if (Math.abs(u) > 710) return Infinity;
  return a * (Math.cosh(u) - 1);
}

export function catenaryParameterForSag(span, sag) {
  if (!(span > 0) || !(sag > 0)) throw new RangeError('Span and sag must be positive.');
  let low = Math.max(span * 1e-5, 1e-8);
  let high = Math.max(span * 1e6, sag * 1e6);
  for (let i = 0; i < 100; i += 1) {
    const mid = (low + high) / 2;
    if (catenaryY(span / 2, mid) > sag) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function catenaryArcLength(a, x1, x2) {
  return a * (Math.sinh(x2 / a) - Math.sinh(x1 / a));
}

export function catenaryArcLengthNumeric(a, x1, x2, intervals = 4000) {
  const count = Math.max(2, Math.floor(intervals / 2) * 2);
  const step = (x2 - x1) / count;
  let sum = Math.cosh(x1 / a) + Math.cosh(x2 / a);
  for (let i = 1; i < count; i += 1) sum += (i % 2 === 0 ? 2 : 4) * Math.cosh((x1 + step * i) / a);
  return sum * step / 3;
}

export function createModule(helpers, config) {
  const { fmt, color, samples, fitMap, drawGrid, drawAxes, drawPath, drawPoint, currentTrace } = helpers;
  return {
    id: 'catenary',
    params: config.parameters,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const a = catenaryParameterForSag(values.span, values.sag);
      const x1 = -values.span / 2;
      const x2 = values.span / 2;
      const chain = samples(x => ({ x, y: catenaryY(x, a) }), x1, x2, 700);
      const parabola = samples(x => ({ x, y: 4 * values.sag * (x / values.span) ** 2 }), x1, x2, 700);
      const map = fitMap([...chain, ...parabola], width, height);
      drawGrid(context, width, height);
      drawAxes(context, map);
      drawPath(context, parabola, map, color('secondary'), 1.8, [7, 5]);
      drawPath(context, chain, map, color('accent'), 2.6);
      drawPoint(context, currentTrace(chain, state.trace), map);
      return chain;
    },
    metrics({ values, state }) {
      const a = catenaryParameterForSag(values.span, values.sag);
      const chain = samples(x => ({ x, y: catenaryY(x, a) }), -values.span / 2, values.span / 2, 700);
      const trace = currentTrace(chain, state.trace);
      return {
        items: [
          ['Fitted parameter a', `${fmt(a)} units`],
          ['Centre sag', `${fmt(values.sag)} units`],
          ['At quarter-span', `${fmt(catenaryY(values.span / 4, a))} units`],
          ['Comparison', 'same span and sag'],
          ['Trace coordinates', `(${fmt(trace.x)}, ${fmt(trace.y)})`],
        ],
        formula: 'y = a cosh(x / a) − a · dashed curve: parabola with equal support height',
      };
    },
  };
}
