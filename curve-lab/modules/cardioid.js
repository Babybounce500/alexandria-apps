export function cardioidPoint(radius, theta) {
  const r = 2 * radius * (1 + Math.cos(theta));
  return { x: r * Math.cos(theta), y: r * Math.sin(theta), r, theta };
}

export function cardioidRollingPoint(radius, turn) {
  const cosine = Math.cos(turn);
  return {
    x: 2 * radius * cosine * (cosine - 1),
    y: 2 * radius * Math.sin(turn) * (1 - cosine),
  };
}

export function createModule(helpers, config) {
  const { TAU, fmt, color, samples, fitMap, drawGrid, drawAxes, drawPath, drawPoint, drawMappedCircle } = helpers;
  return {
    id: 'cardioid',
    params: config.parameters,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const radius = values.radius;
      const points = samples(theta => cardioidPoint(radius, theta), 0, TAU, 1000);
      const turn = Math.PI + TAU * state.trace;
      const rolling = cardioidRollingPoint(radius, turn);
      const fixedCenter = { x: radius, y: 0 };
      const movingCenter = { x: radius - 2 * radius * Math.cos(turn), y: 2 * radius * Math.sin(turn) };
      const bounds = state.showConstruction
        ? [...points, { x: fixedCenter.x - radius, y: fixedCenter.y - radius }, { x: fixedCenter.x + radius, y: fixedCenter.y + radius },
          { x: movingCenter.x - radius, y: movingCenter.y - radius }, { x: movingCenter.x + radius, y: movingCenter.y + radius }]
        : points;
      const map = fitMap(bounds, width, height);
      drawGrid(context, width, height);
      drawAxes(context, map);
      drawPath(context, points, map, color('accent'), 2.5);
      if (state.showConstruction) {
        drawMappedCircle(context, fixedCenter, radius, map, color('muted'));
        drawMappedCircle(context, movingCenter, radius, map, color('secondary'));
        drawPath(context, [movingCenter, rolling], map, color('secondary'), 1.5, [4, 4]);
        drawPoint(context, rolling, map, color('secondary'), 6);
      }
      return points;
    },
    metrics({ values, state }) {
      const turn = Math.PI + TAU * state.trace;
      const traceAngle = ((Math.PI - turn) % TAU + TAU) % TAU;
      const trace = cardioidPoint(values.radius, traceAngle);
      return {
        items: [
          ['Enclosed area', `${fmt(6 * Math.PI * values.radius ** 2)} square units`],
          ['Arc length', `${fmt(16 * values.radius)} units`],
          ['Rolling radius', `${fmt(values.radius)} units`],
          ['Trace angle θ', `${fmt(traceAngle)} radians`],
          ['Trace coordinates', `(${fmt(trace.x)}, ${fmt(trace.y)})`],
        ],
        formula: 'r = 2a(1 + cos θ) · rolling circles have equal radius a',
      };
    },
  };
}
