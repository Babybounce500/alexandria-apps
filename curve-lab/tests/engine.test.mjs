import test from 'node:test';
import assert from 'node:assert/strict';
import { TAU } from '../core/drawing.js';
import { apollonianGasket, descartesResidual } from '../modules/apollonian.js';
import { bezierAt, bezierBernstein, bezierDerivative } from '../modules/bezier.js';
import { cardioidPoint, cardioidRollingPoint } from '../modules/cardioid.js';
import { catenaryArcLength, catenaryArcLengthNumeric, catenaryParameterForSag, catenaryY } from '../modules/catenary.js';
import { cycloidPoint } from '../modules/cycloid.js';
import { dragonTurns } from '../modules/dragon.js';
import { fresnel } from '../modules/clothoid.js';
import { hilbertLSystemPath, hilbertPath } from '../modules/hilbert.js';

function simpson(fn, start, end, intervals = 12000) {
  const n = intervals % 2 === 0 ? intervals : intervals + 1;
  const h = (end - start) / n;
  let sum = fn(start) + fn(end);
  for (let i = 1; i < n; i += 1) sum += (i % 2 ? 4 : 2) * fn(start + i * h);
  return sum * h / 3;
}

function mulberry32(seed) {
  return function next() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

test('Fresnel integrals match the published x=1 reference values', () => {
  const result = fresnel(1);
  assert.ok(Math.abs(result.c - 0.7798934003768228) < 1e-7);
  assert.ok(Math.abs(result.s - 0.4382591473903548) < 1e-7);
});

test('cycloid arch length and area agree with independent numerical integrals', () => {
  const radius = 1.7;
  const length = simpson(t => Math.hypot(
    radius * (1 - Math.cos(t)),
    radius * Math.sin(t),
  ), 0, TAU);
  const area = simpson(t => {
    const point = cycloidPoint(radius, t);
    const dxdt = radius * (1 - Math.cos(t));
    return point.y * dxdt;
  }, 0, TAU);
  assert.ok(Math.abs(length - 8 * radius) < 1e-4);
  assert.ok(Math.abs(area - 3 * Math.PI * radius * radius) < 1e-4);
});

test('catenary equation solves sag and arc length matches numeric integration', () => {
  const span = 12;
  const sag = 2.25;
  const a = catenaryParameterForSag(span, sag);
  assert.ok(Math.abs(catenaryY(span / 2, a) - sag) < 1e-9);
  assert.ok(Math.abs(catenaryArcLength(a, -span / 2, span / 2) - catenaryArcLengthNumeric(a, -span / 2, span / 2)) < 1e-8);
});

test('cardioid polar and equal-circle rolling constructions coincide', () => {
  const radius = 1.3;
  for (let step = 0; step <= 200; step += 1) {
    const turn = TAU * step / 200;
    const polar = cardioidPoint(radius, ((Math.PI - turn) % TAU + TAU) % TAU);
    const rolling = cardioidRollingPoint(radius, turn);
    assert.ok(Math.abs(polar.x - rolling.x) < 1e-9);
    assert.ok(Math.abs(polar.y - rolling.y) < 1e-9);
  }
});

test('de Casteljau equals Bernstein and the derivative matches finite differences', () => {
  const random = mulberry32(0xA1E7);
  for (let trial = 0; trial < 200; trial += 1) {
    const count = 2 + Math.floor(random() * 5);
    const points = Array.from({ length: count }, () => ({ x: random() * 20 - 10, y: random() * 20 - 10 }));
    const t = 0.05 + random() * 0.9;
    const a = bezierAt(points, t);
    const b = bezierBernstein(points, t);
    assert.ok(Math.abs(a.x - b.x) < 1e-9);
    assert.ok(Math.abs(a.y - b.y) < 1e-9);
    const h = 1e-6;
    const before = bezierAt(points, t - h);
    const after = bezierAt(points, t + h);
    const derivative = bezierDerivative(points, t);
    assert.ok(Math.abs(derivative.x - (after.x - before.x) / (2 * h)) < 1e-5);
    assert.ok(Math.abs(derivative.y - (after.y - before.y) / (2 * h)) < 1e-5);
  }
});

test('Hilbert paths visit distinct adjacent cells and match an independent L-system', () => {
  for (let order = 1; order <= 7; order += 1) {
    const direct = hilbertPath(order);
    const lsystem = hilbertLSystemPath(order);
    assert.equal(direct.length, 4 ** order);
    assert.equal(new Set(direct.map(point => `${point.x},${point.y}`)).size, 4 ** order);
    assert.equal(lsystem.length, direct.length);
    for (let i = 0; i < direct.length; i += 1) {
      assert.deepEqual(lsystem[i], direct[i]);
      if (i > 0) {
        const distance = Math.abs(direct[i].x - direct[i - 1].x) + Math.abs(direct[i].y - direct[i - 1].y);
        assert.equal(distance, 1);
      }
    }
  }
});

test('dragon paper-folding sequence matches its first fifteen known turns', () => {
  assert.equal(dragonTurns(4).slice(0, 15).join(''), '110110011100100');
});

test('Apollonian bends produce the first generation and satisfy Descartes relation', () => {
  const circles = apollonianGasket(4);
  const firstGeneration = circles.filter(circle => circle.generation === 1).map(circle => circle.bend).sort((a, b) => a - b);
  assert.deepEqual(firstGeneration, [6, 6, 15]);
  for (const circle of circles.filter(item => item.generation > 0)) {
    const parentBends = circle.parentIds.map(id => circles.find(parent => parent.id === id).bend);
    assert.ok(Math.abs(descartesResidual([...parentBends, circle.bend])) < 1e-7);
  }
  assert.equal(apollonianGasket(4), circles, 'same-depth renders should reuse the cached packing');
});
