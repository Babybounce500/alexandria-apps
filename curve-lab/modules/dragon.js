export function dragonTurn(step) {
  if (!Number.isInteger(step) || step < 1) throw new RangeError('Step must be a positive integer.');
  let trailingZeros = 0;
  let value = step;
  while ((value & 1) === 0) { trailingZeros += 1; value >>= 1; }
  return 1 - ((step >> (trailingZeros + 1)) & 1);
}

export function dragonTurns(order) {
  if (!Number.isInteger(order) || order < 1 || order > 14) throw new RangeError('Order must be from 1 to 14.');
  return Array.from({ length: 2 ** order - 1 }, (_, index) => dragonTurn(index + 1));
}

export function dragonPoints(order) {
  const turns = dragonTurns(order);
  let x = 0;
  let y = 0;
  let heading = 0;
  const points = [{ x, y }];
  for (let i = 0; i < 2 ** order; i += 1) {
    if (heading === 0) x += 1;
    else if (heading === 1) y += 1;
    else if (heading === 2) x -= 1;
    else y -= 1;
    points.push({ x, y });
    if (i < turns.length) heading = (heading + (turns[i] === 1 ? 1 : 3)) % 4;
  }
  return points;
}

export function createModule(helpers, config) {
  const { fmt, formatCount, color, fitMap, drawGrid, drawPath, drawPoint, currentTrace } = helpers;
  return {
    id: 'dragon',
    params: config.parameters,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const points = dragonPoints(values.order);
      const map = fitMap(points, width, height, 40);
      drawGrid(context, width, height);
      drawPath(context, points, map, color('accent'), 2.1);
      drawPoint(context, currentTrace(points, state.trace), map);
      return points;
    },
    metrics({ values, state }) {
      const points = dragonPoints(values.order);
      const trace = currentTrace(points, state.trace);
      const turns = dragonTurns(values.order).slice(0, 15).map(turn => turn === 1 ? 'L' : 'R').join(' ');
      return {
        items: [
          ['Segments', formatCount(2 ** values.order)],
          ['Fold order', `${values.order}`],
          ['Right-angle turns', formatCount(Math.max(0, points.length - 2))],
          ['First turns', turns || '—'],
          ['Trace coordinates', `(${trace.x}, ${trace.y})`],
        ],
        formula: 'After n folds: 2ⁿ equal-length segments joined at right angles',
      };
    },
  };
}
