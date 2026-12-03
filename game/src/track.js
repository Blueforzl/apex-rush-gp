// track.js — the circuit: a closed Catmull-Rom spline through hand-placed
// control points, sampled into a dense polyline with cumulative lengths,
// headings and curvature. Everything else (physics, AI, rendering) works
// in track coordinates: s = distance along the centreline, d = signed
// lateral offset from it.

// Canvas is 1280x800 and the whole circuit stays in view, classic
// top-down style. Control points wander on purpose: a fast top straight,
// a tight hairpin at the bottom right, a sweeping left-hander home.
const CONTROL_POINTS = [
  [228, 196], [452, 118], [742, 128], [1018, 178],
  [1092, 348], [962, 452], [1024, 618], [772, 694],
  [486, 664], [262, 606], [168, 408],
];

export const ROAD_HALF_WIDTH = 54;   // asphalt half width, px
export const CAR_RADIUS = 13;        // a car counts as off-road past this

// One Catmull-Rom segment between p1 and p2, with p0/p3 as neighbours.
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline every few pixels into points {x, y, s, angle,
// curve}: angle is the direction of travel, curve the signed turn rate
// (radians per pixel) used to slow AI cars and to warn the player.
function buildCentreline() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  const SAMPLES_PER_SEGMENT = 26;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const [x, y] = splinePoint(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT);
      pts.push({ x, y, s: 0, angle: 0, curve: 0 });
    }
  }
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i + pts.length - 1) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const cur = pts[i];
    cur.angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    let turn = next.angle - prev.angle;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const segLen = Math.hypot(cur.x - prev.x, cur.y - prev.y) + Math.hypot(next.x - cur.x, next.y - cur.y);
    cur.curve = segLen > 0 ? turn / segLen : 0;
  }
  return { pts, length };
}

export const TRACK = buildCentreline();

// Point on the centreline at distance s (wraps), shifted laterally by d
// (positive = left of the direction of travel).
export function pointAt(s, d = 0) {
  const pts = TRACK.pts;
  const total = TRACK.length;
  let dist = s % total;
  if (dist < 0) dist += total;
  // Binary search for the sample at or just before dist.
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].s <= dist) lo = mid;
    else hi = mid - 1;
  }
  const a = pts[lo];
  const b = pts[(lo + 1) % pts.length];
  const segLen = (b.s - a.s + total) % total || 1;
  const t = Math.min(1, (dist - a.s) / segLen);
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const angle = a.angle;
  return {
    x: x + Math.cos(angle - Math.PI / 2) * d * -1,
    y: y + Math.sin(angle - Math.PI / 2) * d * -1,
    angle,
    curve: a.curve,
  };
}

// The worst curvature in the stretch of track ahead of s — AI cars brake
// for the sharpest corner coming up, not the one they are already in.
export function maxCurveAhead(s, lookahead) {
  let worst = 0;
  const step = 14;
  for (let d = 0; d < lookahead; d += step) {
    const c = Math.abs(pointAt(s + d).curve);
    if (c > worst) worst = c;
  }
  return worst;
}

// Locate a world position on the track: search samples near the hint
// index first (cars move continuously), fall back to a full scan. Returns
// { s, d, index } with d signed (positive = right of travel direction).
export function locate(x, y, hintIndex = -1) {
  const pts = TRACK.pts;
  const n = pts.length;
  let best = -1;
  let bestDist2 = Infinity;
  const scan = (i) => {
    const dx = x - pts[i].x;
    const dy = y - pts[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      best = i;
    }
  };
  if (hintIndex >= 0) {
    for (let k = -14; k <= 22; k++) scan(((hintIndex + k) % n + n) % n);
    if (bestDist2 > 160 * 160) {
      best = -1;
      bestDist2 = Infinity;
      for (let i = 0; i < n; i++) scan(i);
    }
  } else {
    for (let i = 0; i < n; i++) scan(i);
  }
  const p = pts[best];
  const dx = x - p.x;
  const dy = y - p.y;
  // Right of travel = rotate heading by -90 degrees.
  const rx = Math.cos(p.angle - Math.PI / 2);
  const ry = Math.sin(p.angle - Math.PI / 2);
  const d = -(dx * rx + dy * ry);
  return { s: p.s, d, index: best };
}

// Where a car starts: grid slot i sits behind the start line, staggered
// left/right like a real grid.
export function gridPose(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const s = TRACK.length - 46 - row * 44;
  const d = side * (ROAD_HALF_WIDTH * 0.45);
  const p = pointAt(s, d);
  return { x: p.x, y: p.y, angle: p.angle, s };
}
