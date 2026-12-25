import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  extractAbsoluteCompassHeading,
  getArabicDirectionLabel,
  isAlignedWithQibla,
  shortestAngleDelta,
} from './qiblaMath.ts';

test('calculateQiblaBearing computes accurate bearings for major cities', () => {
  const casablanca = calculateQiblaBearing(33.5731, -7.5898);
  assert.ok(casablanca > 93 && casablanca < 95, `Casablanca expected ~94°, got ${casablanca}`);
  assert.equal(getArabicDirectionLabel(casablanca), 'شرقاً');

  const riyadh = calculateQiblaBearing(24.7136, 46.6753);
  assert.ok(riyadh > 243 && riyadh < 246, `Riyadh expected ~244°, got ${riyadh}`);
  assert.equal(getArabicDirectionLabel(riyadh), 'جنوب غرب');

  const cairo = calculateQiblaBearing(30.0444, 31.2357);
  assert.ok(cairo > 135 && cairo < 138, `Cairo expected ~136°, got ${cairo}`);
  assert.equal(getArabicDirectionLabel(cairo), 'جنوب شرق');
});

test('calculateDistanceToKaabaKm returns accurate distances', () => {
  assert.ok(calculateDistanceToKaabaKm(21.4225, 39.8262) < 0.1);
  const casaDist = calculateDistanceToKaabaKm(33.5731, -7.5898);
  assert.ok(casaDist > 4700 && casaDist < 4900, `Casablanca dist got ${casaDist}`);
});

test('extractAbsoluteCompassHeading ignores relative deviceorientation events', () => {
  assert.equal(extractAbsoluteCompassHeading({ alpha: 180, absolute: false }, false), null);
  assert.equal(extractAbsoluteCompassHeading({ alpha: 180 }, false), null);
  assert.equal(extractAbsoluteCompassHeading({ alpha: 90, absolute: true }, false), 270);
  assert.equal(extractAbsoluteCompassHeading({ alpha: 90, absolute: false }, true), 270);
  assert.equal(extractAbsoluteCompassHeading({ webkitCompassHeading: 120 }, false), 120);
});

test('shortestAngleDelta and isAlignedWithQibla handle 0/360 wraparound', () => {
  assert.equal(shortestAngleDelta(358, 2), 4);
  assert.equal(shortestAngleDelta(2, 358), -4);
  assert.equal(isAlignedWithQibla(358, 2, 5), true);
  assert.equal(isAlignedWithQibla(90, 94, 5), true);
  assert.equal(isAlignedWithQibla(180, 94, 5), false);
});
