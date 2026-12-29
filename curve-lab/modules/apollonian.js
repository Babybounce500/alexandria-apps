const circleCache = new Map();
const INDEX_CELL = 1e-8;

function complexAdd(a, b) { return { re: a.re + b.re, im: a.im + b.im }; }
function complexMultiply(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
function complexScale(a, value) { return { re: a.re * value, im: a.im * value }; }
function complexSqrt(z) {
  const magnitude = Math.hypot(z.re, z.im);
  const re = Math.sqrt(Math.max(0, (magnitude + z.re) / 2));
  const im = Math.sign(z.im || 1) * Math.sqrt(Math.max(0, (magnitude - z.re) / 2));
  return { re, im };
}
function stateKey(circles) { return circles.map(circle => circle.id).sort((a, b) => a - b).join(':'); }
function spatialKey(bend, re, im) {
  return `${Math.round(bend / INDEX_CELL)}:${Math.round(re / INDEX_CELL)}:${Math.round(im / INDEX_CELL)}`;
}
function findCircle(index, candidate) {
  const bx = Math.round(candidate.bend / INDEX_CELL);
  const x = Math.round(candidate.center.re / INDEX_CELL);
  const y = Math.round(candidate.center.im / INDEX_CELL);
  for (let db = -1; db <= 1; db += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const circle of index.get(`${bx + db}:${x + dx}:${y + dy}`) ?? []) {
          if (Math.abs(circle.bend - candidate.bend) < INDEX_CELL &&
              Math.hypot(circle.center.re - candidate.center.re, circle.center.im - candidate.center.im) < INDEX_CELL) return circle;
        }
      }
    }
  }
  return null;
}
function addToIndex(index, circle) {
  const key = spatialKey(circle.bend, circle.center.re, circle.center.im);
  if (!index.has(key)) index.set(key, []);
  index.get(key).push(circle);
}

function tangentCircleForTriple(others, oldCircle, id, generation) {
  const [a, b, c] = others;
  const bend = 2 * (a.bend + b.bend + c.bend) - oldCircle.bend;
  if (!Number.isFinite(bend) || Math.abs(bend) < 1e-10) return null;
  const weighted = [a, b, c].reduce((sum, circle) => complexAdd(sum, complexScale(circle.center, circle.bend)), { re: 0, im: 0 });
  const radicand = complexAdd(
    complexAdd(
      complexScale(complexMultiply(a.center, b.center), a.bend * b.bend),
      complexScale(complexMultiply(b.center, c.center), b.bend * c.bend),
    ),
    complexScale(complexMultiply(c.center, a.center), c.bend * a.bend),
  );
  const root = complexScale(complexSqrt(radicand), 2);
  const plus = complexScale(complexAdd(weighted, root), 1 / oldCircle.bend);
  const minus = complexScale(complexAdd(weighted, complexScale(root, -1)), 1 / oldCircle.bend);
  const distance = (p, q) => Math.hypot(p.re - q.re, p.im - q.im);
  const oldSign = distance(plus, oldCircle.center) <= distance(minus, oldCircle.center) ? 1 : -1;
  const center = complexScale(complexAdd(weighted, complexScale(root, -oldSign)), 1 / bend);
  return { id, bend, radius: Math.abs(1 / bend), center, generation, parentIds: others.map(circle => circle.id), replacesId: oldCircle.id };
}

export function descartesResidual(bends) {
  if (bends.length !== 4) throw new RangeError('Exactly four bends are required.');
  const sum = bends.reduce((total, bend) => total + bend, 0);
  return bends.reduce((total, bend) => total + bend * bend, 0) - sum * sum / 2;
}

export function apollonianGasket(depth) {
  if (!Number.isInteger(depth) || depth < 1 || depth > 7) throw new RangeError('Depth must be from 1 to 7.');
  if (circleCache.has(depth)) return circleCache.get(depth);
  const circles = [
    { id: 0, bend: -1, radius: 1, center: { re: 0, im: 0 }, generation: 0 },
    { id: 1, bend: 2, radius: 0.5, center: { re: -0.5, im: 0 }, generation: 0 },
    { id: 2, bend: 2, radius: 0.5, center: { re: 0.5, im: 0 }, generation: 0 },
    { id: 3, bend: 3, radius: 1 / 3, center: { re: 0, im: 2 / 3 }, generation: 0 },
  ];
  const index = new Map();
  circles.forEach(circle => addToIndex(index, circle));
  let states = [[...circles]];
  let nextId = 4;

  for (let generation = 1; generation <= depth; generation += 1) {
    const nextStates = [];
    const seenStates = new Set();
    for (const state of states) {
      for (let replaceIndex = 0; replaceIndex < 4; replaceIndex += 1) {
        const oldCircle = state[replaceIndex];
        const others = state.filter((_, position) => position !== replaceIndex);
        const bend = 2 * others.reduce((sum, circle) => sum + circle.bend, 0) - oldCircle.bend;
        if (Math.abs(bend - oldCircle.bend) < 1e-10) continue;
        const candidate = tangentCircleForTriple(others, oldCircle, nextId, generation);
        if (!candidate) continue;
        let circle = findCircle(index, candidate);
        if (!circle) {
          circle = candidate;
          nextId += 1;
          circles.push(circle);
          addToIndex(index, circle);
        }
        const child = [...others, circle];
        const key = stateKey(child);
        if (!seenStates.has(key)) {
          seenStates.add(key);
          nextStates.push(child);
        }
      }
    }
    states = nextStates;
  }
  circleCache.set(depth, circles);
  return circles;
}

export function createModule(helpers, config) {
  const { fmt, formatCount, color, fitMap, drawGrid, drawAxes, drawMappedCircle, drawPoint } = helpers;
  return {
    id: 'apollonian',
    params: config.parameters,
    createState: () => ({ trace: 0.38, showConstruction: false, playing: false }),
    render({ context, width, height, values, state }) {
      const circles = apollonianGasket(values.depth);
      const innerCircles = circles.filter(circle => circle.bend > 0);
      const map = fitMap([{ x: -1.05, y: -1.05 }, { x: 1.05, y: 1.05 }], width, height, 24);
      drawGrid(context, width, height);
      drawAxes(context, map);
      const maxBend = Math.max(...innerCircles.map(circle => circle.bend));
      for (const circle of circles) {
        if (circle.bend < 0) {
          drawMappedCircle(context, { x: circle.center.re, y: circle.center.im }, circle.radius, map, color('line'));
          continue;
        }
        const point = map.toScreen({ x: circle.center.re, y: circle.center.im });
        const level = Math.log(Math.max(1, circle.bend)) / Math.log(Math.max(2, maxBend));
        context.beginPath();
        context.arc(point.x, point.y, circle.radius * map.scale, 0, Math.PI * 2);
        context.fillStyle = `hsl(${168 - 38 * level} 58% ${Math.max(28, 55 - 15 * level)}% / .45)`;
        context.fill();
        context.strokeStyle = color('accent');
        context.lineWidth = circle.generation === 0 ? 1.6 : .9;
        context.stroke();
      }
      const selected = innerCircles[Math.min(innerCircles.length - 1, Math.floor(state.trace * innerCircles.length))];
      if (selected) drawPoint(context, { x: selected.center.re, y: selected.center.im }, map);
      return innerCircles.map(circle => ({ x: circle.center.re, y: circle.center.im }));
    },
    metrics({ values, state }) {
      const innerCircles = apollonianGasket(values.depth).filter(circle => circle.bend > 0);
      const maxBend = Math.max(...innerCircles.map(circle => circle.bend));
      const selected = innerCircles[Math.min(innerCircles.length - 1, Math.floor(state.trace * innerCircles.length))];
      const first = innerCircles.filter(circle => circle.generation === 1).map(circle => fmt(circle.bend, 0)).sort((a, b) => Number(a) - Number(b)).join(', ');
      return {
        items: [
          ['Circles drawn', formatCount(innerCircles.length)],
          ['Selected bend', selected ? fmt(selected.bend, 5) : '—'],
          ['First added bends', first || '—'],
          ['Largest bend', fmt(maxBend, 0)],
          ['Selected centre', selected ? `(${fmt(selected.center.re, 4)}, ${fmt(selected.center.im, 4)})` : '—'],
        ],
        formula: 'Bend k = 1 / radius · Descartes: (k₁ + k₂ + k₃ + k₄)² = 2(k₁² + k₂² + k₃² + k₄²)',
      };
    },
  };
}
