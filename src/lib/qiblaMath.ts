export const KAABA_COORDS = { lat: 21.4225, lng: 39.8262 } as const;

export function normalizeDegrees(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Great-circle initial bearing from (lat, lng) to the Holy Kaaba in degrees clockwise from True North (0..360).
 */
export function calculateQiblaBearing(lat: number, lng: number): number {
  const phi1 = (lat * Math.PI) / 180;
  const lambda1 = (lng * Math.PI) / 180;
  const phi2 = (KAABA_COORDS.lat * Math.PI) / 180;
  const lambda2 = (KAABA_COORDS.lng * Math.PI) / 180;

  const y = Math.sin(lambda2 - lambda1);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(lambda2 - lambda1);
  return normalizeDegrees((Math.atan2(y, x) * 180) / Math.PI);
}

/**
 * Computes great-circle distance in kilometers to the Holy Kaaba using the Haversine formula.
 */
export function calculateDistanceToKaabaKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = ((KAABA_COORDS.lat - lat) * Math.PI) / 180;
  const dLng = ((KAABA_COORDS.lng - lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat * Math.PI) / 180) *
      Math.cos((KAABA_COORDS.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Arabic cardinal/intercardinal direction label for a bearing in degrees.
 */
export function getArabicDirectionLabel(bearingDeg: number): string {
  const deg = normalizeDegrees(bearingDeg);
  const labels = [
    'شمالاً',
    'شمال شرق',
    'شرقاً',
    'جنوب شرق',
    'جنوباً',
    'جنوب غرب',
    'غرباً',
    'شمال غرب',
  ];
  const idx = Math.round(deg / 45) % 8;
  return labels[idx];
}

/**
 * Shortest signed angular delta (-180..180) from current heading to target bearing.
 */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

/**
 * Checks whether the device orientation is aligned with the Qibla bearing within toleranceDeg.
 */
export function isAlignedWithQibla(headingDeg: number, qiblaDeg: number, toleranceDeg = 5): boolean {
  return Math.abs(shortestAngleDelta(headingDeg, qiblaDeg)) <= toleranceDeg;
}

/**
 * Extracts a compass heading (0..360, clockwise from North) ONLY from true/absolute sources.
 * Returns null for relative (non-absolute) deviceorientation events so Android Chrome does not
 * corrupt the dial with arbitrary startup yaw values.
 */
export function extractAbsoluteCompassHeading(event: {
  webkitCompassHeading?: number | null;
  alpha?: number | null;
  absolute?: boolean;
}, isAbsoluteEvent: boolean): number | null {
  if (typeof event.webkitCompassHeading === 'number' && Number.isFinite(event.webkitCompassHeading)) {
    return normalizeDegrees(event.webkitCompassHeading);
  }
  if (
    (isAbsoluteEvent || event.absolute === true) &&
    typeof event.alpha === 'number' &&
    Number.isFinite(event.alpha)
  ) {
    return normalizeDegrees(360 - event.alpha);
  }
  return null;
}
