export function bezierAt(points, t) {
  if (!Array.isArray(points) || points.length < 2) throw new RangeError('At least two control points are required.');
  let level = points.map(point => ({ x: point.x, y: point.y }));
  while (level.length > 1) {
    level = level.slice(0, -1).map((point, i) => ({
      x: point.x * (1 - t) + level[i + 1].x * t,
      y: point.y * (1 - t) + level[i + 1].y * t,
    }));
  }
  return level[0];
}

export function bezierBernstein(points, t) {
  if (!Array.isArray(points) || points.length < 2) throw new RangeError('At least two control points are required.');
  const degree = points.length - 1;
  const choose = (n, k) => {
    let value = 1;
    for (let i = 1; i <= k; i += 1) value = value * (n - i + 1) / i;
    return value;
  };
  return points.reduce((sum, point, index) => {
    const weight = choose(degree, index) * (1 - t) ** (degree - index) * t ** index;
    return { x: sum.x + weight * point.x, y: sum.y + weight * point.y };
  }, { x: 0, y: 0 });
}

export function bezierDerivative(points, t) {
  if (!Array.isArray(points) || points.length < 2) throw new RangeError('At least two control points are required.');
  const degree = points.length - 1;
  const reduced = points.slice(0, -1).map((point, i) => ({
    x: degree * (points[i + 1].x - point.x),
    y: degree * (points[i + 1].y - point.y),
  }));
  return reduced.length === 1 ? reduced[0] : bezierAt(reduced, t);
}

function deCasteljauLevels(points, t) {
  const levels = [points.map(point => ({ ...point }))];
  while (levels.at(-1).length > 1) {
    const current = levels.at(-1);
    levels.push(current.slice(0, -1).map((point, index) => ({
      x: point.x * (1 - t) + current[index + 1].x * t,
      y: point.y * (1 - t) + current[index + 1].y * t,
    })));
  }
  return levels;
}

export function createModule(helpers, config) {
  const { fmt, color, samples, fitMap, drawGrid, drawAxes, drawPath, drawPoint } = helpers;
  return {
    id: 'bezier',
    params: config.parameters,
    draggablePoints: true,
    createState: () => ({
      trace: 0.38, showConstruction: false, playing: false, dragPoint: -1,
      bezierPoints: [{ x: -4, y: -1.2 }, { x: -2, y: 2.1 }, { x: 1.6, y: -2 }, { x: 4, y: 1.15 }],
    }),
    mount({ extra, values, state, makeElement, render, syncRange }) {
      const row = makeElement('div', 'preset-row');
      const add = makeElement('button', 'button', 'Add control point');
      const remove = makeElement('button', 'button', 'Remove control point');
      const pointControls = makeElement('div', 'point-controls');
      pointControls.id = 'point-coordinate-controls';
      add.type = remove.type = 'button';
      let coordinates = [];
      const rebuild = () => {
        pointControls.replaceChildren();
        coordinates = [];
        state.bezierPoints.forEach((point, index) => {
          const fieldset = makeElement('fieldset', 'point-control');
          fieldset.append(makeElement('legend', '', `Point ${String.fromCharCode(65 + index)}`));
          const rowControls = {};
          for (const axis of ['x', 'y']) {
            const label = makeElement('label', 'range-control');
            const id = `point-${index}-${axis}`;
            label.htmlFor = id;
            const heading = makeElement('span', 'range-heading');
            heading.append(makeElement('span', '', axis.toUpperCase()));
            const output = makeElement('output', '', fmt(point[axis], 1));
            output.htmlFor = id;
            heading.append(output);
            const input = document.createElement('input');
            input.type = 'range';
            input.id = id;
            input.min = '-5';
            input.max = '5';
            input.step = '0.1';
            input.value = String(point[axis]);
            input.setAttribute('aria-label', `Point ${String.fromCharCode(65 + index)} ${axis.toUpperCase()} coordinate`);
            input.addEventListener('input', () => {
              state.bezierPoints[index][axis] = Number(input.value);
              output.textContent = fmt(state.bezierPoints[index][axis], 1);
              render({ announce: `Updated point ${String.fromCharCode(65 + index)} ${axis.toUpperCase()}.` });
            });
            label.append(heading, input);
            fieldset.append(label);
            rowControls[axis] = { input, output };
          }
          coordinates.push(rowControls);
          pointControls.append(fieldset);
        });
      };
      const sync = () => coordinates.forEach((pointControls, index) => {
        for (const axis of ['x', 'y']) {
          const control = pointControls[axis];
          if (!control) continue;
          control.input.value = String(Math.max(-5, Math.min(5, state.bezierPoints[index][axis])));
          control.output.textContent = fmt(state.bezierPoints[index][axis], 1);
        }
      });
      const setPointCount = count => {
        const next = Math.max(2, Math.min(6, Math.round(count)));
        while (state.bezierPoints.length < next) {
          const index = state.bezierPoints.length;
          state.bezierPoints.splice(index - 1, 0, { x: index - 1, y: index % 2 === 0 ? -1.1 : 1.1 });
        }
        while (state.bezierPoints.length > next) state.bezierPoints.splice(state.bezierPoints.length - 2, 1);
        rebuild();
      };
      add.addEventListener('click', () => {
        if (state.bezierPoints.length >= 6) return;
        state.bezierPoints.splice(state.bezierPoints.length - 1, 0, { x: 0, y: state.bezierPoints.length % 2 ? 1.2 : -1.2 });
        values.pointCount = state.bezierPoints.length;
        syncRange('pointCount');
        rebuild();
        render({ announce: 'Added a control point.' });
      });
      remove.addEventListener('click', () => {
        if (state.bezierPoints.length <= 2) return;
        state.bezierPoints.splice(state.bezierPoints.length - 2, 1);
        values.pointCount = state.bezierPoints.length;
        syncRange('pointCount');
        rebuild();
        render({ announce: 'Removed a control point.' });
      });
      row.append(add, remove);
      extra.append(row, makeElement('p', 'control-note', 'Drag points on the canvas or edit their coordinates with the keyboard.'), pointControls);
      rebuild();
      return {
        syncPoints: sync,
        parameterChanged(key, value) { if (key === 'pointCount') setPointCount(value); },
        pointerDown({ point, map }) {
          const nearest = state.bezierPoints.map((item, index) => ({ index, screen: map.toScreen(item) }))
            .map(item => ({ index: item.index, distance: Math.hypot(item.screen.x - point.x, item.screen.y - point.y) }))
            .sort((a, b) => a.distance - b.distance)[0];
          return nearest && nearest.distance < 20 ? nearest.index : -1;
        },
        pointerMove({ point, map }) {
          if (state.dragPoint < 0) return false;
          state.bezierPoints[state.dragPoint] = {
            x: Math.max(-5, Math.min(5, map.toWorld(point).x)),
            y: Math.max(-5, Math.min(5, map.toWorld(point).y)),
          };
          sync();
          return true;
        },
        pointerUp() { state.dragPoint = -1; },
      };
    },
    render({ context, width, height, values, state }) {
      const control = state.bezierPoints;
      const points = samples(t => bezierAt(control, t), 0, 1, 500);
      const map = fitMap([...points, ...control], width, height);
      drawGrid(context, width, height);
      drawAxes(context, map);
      drawPath(context, control, map, color('muted'), 1.2, [5, 5]);
      for (const [index, level] of deCasteljauLevels(control, values.t).slice(0, -1).entries()) {
        drawPath(context, level, map, color(index === 0 ? 'secondary' : 'warm'), 1.15);
      }
      drawPath(context, points, map, color('accent'), 2.6);
      control.forEach((point, index) => {
        drawPoint(context, point, map, color(index === state.dragPoint ? 'warm' : 'secondary'), 6);
        const screen = map.toScreen(point);
        context.fillStyle = color('text');
        context.font = '12px system-ui, sans-serif';
        context.fillText(String.fromCharCode(65 + index), screen.x + 9, screen.y - 8);
      });
      drawPoint(context, bezierAt(control, values.t), map, color('warm'), 5.5);
      return points;
    },
    metrics({ values, state }) {
      const trace = bezierAt(state.bezierPoints, values.t);
      const derivative = bezierDerivative(state.bezierPoints, values.t);
      return {
        items: [
          ['Control points', `${state.bezierPoints.length}`],
          ['Parameter t', fmt(values.t, 2)],
          ['Trace point', `(${fmt(trace.x)}, ${fmt(trace.y)})`],
          ['Tangent', `(${fmt(derivative.x)}, ${fmt(derivative.y)})`],
        ],
        formula: 'B(t) = Σ C(n,i)(1 − t)ⁿ⁻ⁱ tⁱ Pᵢ · construction: de Casteljau interpolation',
      };
    },
  };
}
