export function hilbertD2xy(order, distance) {
  if (!Number.isInteger(order) || order < 1 || order > 10) throw new RangeError('Order must be from 1 to 10.');
  const side = 2 ** order;
  if (!Number.isInteger(distance) || distance < 0 || distance >= side * side) throw new RangeError('Distance is outside the Hilbert grid.');
  let x = 0;
  let y = 0;
  let t = distance;
  for (let size = 1; size < side; size *= 2) {
    const rx = 1 & Math.floor(t / 2);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) { x = size - 1 - x; y = size - 1 - y; }
      [x, y] = [y, x];
    }
    x += size * rx;
    y += size * ry;
    t = Math.floor(t / 4);
  }
  return { x, y };
}

export function hilbertPath(order) {
  return Array.from({ length: 4 ** order }, (_, distance) => hilbertD2xy(order, distance));
}

export function hilbertLSystemPath(order) {
  if (!Number.isInteger(order) || order < 1 || order > 7) throw new RangeError('Order must be from 1 to 7.');
  let word = 'A';
  for (let step = 1; step <= order; step += 1) {
    let next = '';
    for (const symbol of word) {
      if (symbol === 'A') next += '+BF-AFA-FB+';
      else if (symbol === 'B') next += '-AF+BFB+FA-';
      else next += symbol;
    }
    word = next;
  }
  let x = 0;
  let y = 0;
  let heading = 0;
  const points = [{ x, y }];
  for (const symbol of word) {
    if (symbol === '+') heading = (heading + 1) % 4;
    else if (symbol === '-') heading = (heading + 3) % 4;
    else if (symbol === 'F') {
      if (heading === 0) x += 1;
      else if (heading === 1) y += 1;
      else if (heading === 2) x -= 1;
      else y -= 1;
      points.push({ x, y });
    }
  }
  const minX = Math.min(...points.map(point => point.x));
  const minY = Math.min(...points.map(point => point.y));
  return points.map(point => ({ x: point.x - minX, y: point.y - minY }));
}

export function createModule(helpers, config) {
  const { fmt, formatCount, samples, fitMap, drawGrid, drawColoredPath, drawPoint, currentTrace } = helpers;
  return {
    id: 'hilbert',
    params: config.parameters,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const points = hilbertPath(values.order);
      const map = fitMap(points, width, height, 38);
      drawGrid(context, width, height);
      drawColoredPath(context, points, map);
      drawPoint(context, currentTrace(points, state.trace), map);
      return points;
    },
    metrics({ values, state }) {
      const points = hilbertPath(values.order);
      const trace = currentTrace(points, state.trace);
      return {
        items: [
          ['Grid cells visited', formatCount(points.length)],
          ['Path length', `${formatCount(points.length - 1)} grid steps`],
          ['Order', `${values.order}`],
          ['Points per stage', '×4'],
          ['Trace grid cell', `(${trace.x}, ${trace.y})`],
        ],
        formula: 'Each stage uses four rotated or reflected copies · finite path length = 4ⁿ − 1 grid steps',
      };
    },
  };
}
