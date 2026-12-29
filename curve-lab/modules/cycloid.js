export function cycloidPoint(radius, t) {
  return { x: radius * (t - Math.sin(t)), y: radius * (1 - Math.cos(t)) };
}

export function integrateSimpson(fn, start, end, intervals = 2000) {
  const count = Math.max(2, Math.floor(intervals / 2) * 2);
  const step = (end - start) / count;
  let sum = fn(start) + fn(end);
  for (let i = 1; i < count; i += 1) sum += (i % 2 === 0 ? 2 : 4) * fn(start + step * i);
  return sum * step / 3;
}

export function cycloidArcLength(radius, start = 0, end = Math.PI * 2, intervals = 4000) {
  return integrateSimpson(t => 2 * radius * Math.abs(Math.sin(t / 2)), start, end, intervals);
}

export function cycloidArea(radius, start = 0, end = Math.PI * 2, intervals = 4000) {
  return integrateSimpson(t => radius ** 2 * (1 - Math.cos(t)) ** 2, start, end, intervals);
}

export function createModule(helpers, config) {
  const { TAU, fmt, color, samples, fitMap, drawGrid, drawAxes, drawPath, drawPoint, drawMappedCircle } = helpers;
  return {
    id: 'cycloid',
    params: config.parameters,
    animation: true,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const radius = values.radius;
      const points = samples(t => cycloidPoint(radius, t), 0, TAU, 1000);
      const t = state.trace * TAU;
      const movingPoint = cycloidPoint(radius, t);
      const wheelCenter = { x: radius * t, y: radius };
      const bounds = [...points, { x: wheelCenter.x - radius, y: wheelCenter.y - radius }, { x: wheelCenter.x + radius, y: wheelCenter.y + radius }];
      const map = fitMap(bounds, width, height);
      drawGrid(context, width, height);
      drawAxes(context, map);
      drawPath(context, points, map, color('accent'), 2.5);
      if (state.showConstruction) {
        drawMappedCircle(context, wheelCenter, radius, map, color('secondary'));
        drawPath(context, [{ x: wheelCenter.x, y: 0 }, wheelCenter], map, color('muted'), 1, [4, 5]);
      }
      drawPoint(context, movingPoint, map);
      return points;
    },
    metrics({ values, state }) {
      const point = cycloidPoint(values.radius, state.trace * TAU);
      return {
        items: [
          ['Arch width', `${fmt(TAU * values.radius)} units`],
          ['Peak height', `${fmt(2 * values.radius)} units`],
          ['Arch length', `${fmt(8 * values.radius)} units`],
          ['Area below arch', `${fmt(3 * Math.PI * values.radius ** 2)} square units`],
          ['Trace coordinates', `(${fmt(point.x)}, ${fmt(point.y)})`],
        ],
        formula: `x = r(t − sin t), y = r(1 − cos t) · one arch area = 3πr²`,
      };
    },
  };
}
