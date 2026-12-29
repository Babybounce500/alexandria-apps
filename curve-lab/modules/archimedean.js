export function archimedeanPoint(a, b, theta) {
  const radius = a + b * theta;
  return { x: radius * Math.cos(theta), y: radius * Math.sin(theta), radius, theta };
}

export function createModule(helpers, config) {
  const { TAU, fmt, color, samples, currentTrace, fitMap, drawGrid, drawAxes, drawPath, drawPoint } = helpers;
  return {
    id: 'archimedean',
    params: config.parameters,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const points = samples(theta => archimedeanPoint(values.a, values.b, theta), 0, values.turns * TAU, Math.max(700, values.turns * 220));
      const map = fitMap(points, width, height);
      drawGrid(context, width, height);
      drawAxes(context, map);
      drawPath(context, points, map, color('accent'), 2.5);
      drawPoint(context, currentTrace(points, state.trace), map);
      return points;
    },
    metrics({ values, state }) {
      const trace = archimedeanPoint(values.a, values.b, state.trace * values.turns * TAU);
      const spacing = TAU * values.b;
      return {
        items: [
          ['Turn spacing', `${fmt(spacing)} units`],
          ['Trace angle θ', `${fmt(trace.theta)} radians`],
          ['Trace coordinates', `(${fmt(trace.x)}, ${fmt(trace.y)})`],
          ['Trace radius r', `${fmt(trace.radius)} units`],
        ],
        formula: `r = a + bθ · adjacent-turn gap = 2πb = ${fmt(spacing)}`,
      };
    },
  };
}
