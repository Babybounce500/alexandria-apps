export const TAU = Math.PI * 2;

export function fmt(value, digits = 3) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)).toString() : '—';
}

export function formatCount(value) {
  return new Intl.NumberFormat('en').format(value);
}

export function color(token) {
  const variable = token.startsWith('--') ? token : `--${token}`;
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || token;
}

export function samples(fn, start, end, count = 900) {
  return Array.from({ length: count + 1 }, (_, i) => fn(start + (end - start) * i / count));
}

export function currentTrace(points, trace = 0.38) {
  return points[Math.min(points.length - 1, Math.round(trace * (points.length - 1)))];
}

export function fitMap(points, width, height, padding = 48) {
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (maxX - minX < 1e-6) { minX -= 1; maxX += 1; }
  if (maxY - minY < 1e-6) { minY -= 1; maxY += 1; }
  const scale = Math.max(1, Math.min(
    (width - padding * 2) / (maxX - minX),
    (height - padding * 2) / (maxY - minY),
  ));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return {
    scale, minX, maxX, minY, maxY, centerX, centerY, width, height,
    toScreen(point) {
      return { x: width / 2 + (point.x - centerX) * scale, y: height / 2 - (point.y - centerY) * scale };
    },
    toWorld(point) {
      return { x: centerX + (point.x - width / 2) / scale, y: centerY - (point.y - height / 2) / scale };
    },
  };
}

export function setupCanvas(canvas, context) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { width, height };
}

export function drawGrid(context, width, height) {
  context.strokeStyle = color('line');
  context.globalAlpha = .34;
  context.lineWidth = 1;
  const size = 36;
  context.beginPath();
  for (let x = size; x < width; x += size) { context.moveTo(x, 0); context.lineTo(x, height); }
  for (let y = size; y < height; y += size) { context.moveTo(0, y); context.lineTo(width, y); }
  context.stroke();
  context.globalAlpha = 1;
}

export function drawAxes(context, map) {
  context.strokeStyle = color('muted');
  context.globalAlpha = .65;
  context.lineWidth = 1;
  context.beginPath();
  if (map.minX <= 0 && map.maxX >= 0) {
    const x = map.toScreen({ x: 0, y: 0 }).x;
    context.moveTo(x, 0); context.lineTo(x, map.height);
  }
  if (map.minY <= 0 && map.maxY >= 0) {
    const y = map.toScreen({ x: 0, y: 0 }).y;
    context.moveTo(0, y); context.lineTo(map.width, y);
  }
  context.stroke();
  context.globalAlpha = 1;
}

export function drawPath(context, points, map, stroke, width = 2.4, dash = []) {
  if (points.length < 2) return;
  context.beginPath();
  context.setLineDash(dash);
  const first = map.toScreen(points[0]);
  context.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i += 1) {
    const point = map.toScreen(points[i]);
    context.lineTo(point.x, point.y);
  }
  context.strokeStyle = stroke;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
  context.setLineDash([]);
}

export function drawPoint(context, point, map, fill = color('warm'), radius = 5) {
  const screen = map.toScreen(point);
  context.beginPath();
  context.arc(screen.x, screen.y, radius, 0, TAU);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = color('bg-deep');
  context.lineWidth = 2;
  context.stroke();
}

export function drawMappedCircle(context, center, radius, map, stroke, fill = '') {
  const screen = map.toScreen(center);
  context.beginPath();
  context.arc(screen.x, screen.y, radius * map.scale, 0, TAU);
  context.strokeStyle = stroke;
  context.lineWidth = 1.4;
  if (fill) { context.fillStyle = fill; context.fill(); }
  context.stroke();
}

export function drawColoredPath(context, points, map, hue = 168) {
  if (points.length < 2) return;
  context.lineWidth = 2.1;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (let i = 1; i < points.length; i += 1) {
    const a = map.toScreen(points[i - 1]);
    const b = map.toScreen(points[i]);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.strokeStyle = `hsl(${hue} 68% ${Math.round(38 + 30 * i / points.length)}%)`;
    context.stroke();
  }
}

export const drawingHelpers = {
  TAU, fmt, formatCount, color, samples, currentTrace, fitMap, setupCanvas,
  drawGrid, drawAxes, drawPath, drawPoint, drawMappedCircle, drawColoredPath,
};
