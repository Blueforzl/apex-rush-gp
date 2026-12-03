// cars.js — car physics (arcade model) and the rival AI drivers.
// A car is a point with a heading and a speed; grip, drag and the grass
// decide how it behaves. Rivals steer for a point on the centreline ahead
// of them and brake for the sharpest corner in their lookahead, each with
// its own pace and racing line so the field stays mixed.

import { TRACK, ROAD_HALF_WIDTH, CAR_RADIUS, pointAt, locate, maxCurveAhead, gridPose } from './track.js';

export const TOP_SPEED = 348;        // px/s on asphalt
const GRASS_TOP_SPEED = 118;         // px/s wading through grass
const ACCEL = 265;                   // px/s^2 at full throttle
const BRAKE = 430;                   // px/s^2
const REVERSE_TOP = 88;
const DRAG = 0.55;                   // rolling drag coefficient
const TURN_RATE = 3.05;              // rad/s at parking speed

export const RIVALS = [
  { name: 'VEX', color: '#e8b13a', pace: 0.955, line: -16 },
  { name: 'MIRA', color: '#3aa6e8', pace: 0.925, line: 14 },
  { name: 'OTTO', color: '#9be83a', pace: 0.895, line: 0 },
];

export function makeCar(slot, driver) {
  const pose = gridPose(slot);
  return {
    slot,
    name: driver.name,
    color: driver.color,
    isPlayer: Boolean(driver.isPlayer),
    pace: driver.pace ?? 1,
    line: driver.line ?? 0,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    speed: 0,
    steer: 0,
    trackIndex: -1,
    s: pose.s,
    d: 0,
    progress: pose.s - TRACK.length, // unwrapped race distance, start line at 0
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: 0,
    offroad: false,
    scraping: false,
    skill: 0.9 + ((slot * 37) % 10) / 55, // small deterministic spread
  };
}

export function makeGrid() {
  const player = { name: 'YOU', color: '#e83a4e', isPlayer: true, pace: 1, line: 0 };
  return [makeCar(0, player), ...RIVALS.map((r, i) => makeCar(i + 1, r))];
}

// Advance one car. input = { throttle: -1..1, steer: -1..1 }.
export function stepCar(car, input, dt) {
  const onRoad = Math.abs(car.d) <= ROAD_HALF_WIDTH - CAR_RADIUS + 6;
  car.offroad = !onRoad;
  const topSpeed = onRoad ? TOP_SPEED * car.pace : GRASS_TOP_SPEED;

  if (input.throttle > 0) {
    car.speed += ACCEL * input.throttle * dt * (car.isPlayer ? 1 : car.skill);
  } else if (input.throttle < 0) {
    car.speed -= (car.speed > 4 ? BRAKE : ACCEL * 0.6) * dt;
  }
  car.speed -= car.speed * DRAG * dt * (onRoad ? 1 : 2.6);
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 320 * dt);
  if (car.speed < -REVERSE_TOP) car.speed = -REVERSE_TOP;
  if (Math.abs(car.speed) < 1.5 && input.throttle === 0) car.speed = 0;

  // Steering bites less as speed rises; on grass it bites less still.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 120);
  const grip = onRoad ? 1 : 0.62;
  car.steer = input.steer;
  car.angle += input.steer * TURN_RATE * grip * (0.35 + 0.65 * speedFactor) * dt * Math.sign(car.speed || 1);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Keep cars inside the world; the walls of the world are tyre stacks.
  car.x = Math.min(1264, Math.max(16, car.x));
  car.y = Math.min(784, Math.max(16, car.y));

  updateTrackPosition(car);
}

// Refresh a car's track coordinates and unwrapped race progress.
export function updateTrackPosition(car) {
  const before = car.s;
  const loc = locate(car.x, car.y, car.trackIndex);
  car.trackIndex = loc.index;
  car.s = loc.s;
  car.d = loc.d;
  let delta = loc.s - before;
  if (delta < -TRACK.length / 2) delta += TRACK.length;
  if (delta > TRACK.length / 2) delta -= TRACK.length;
  car.progress += delta;
  // Scraping = pressed against the road edge at speed.
  car.scraping = Math.abs(car.d) > ROAD_HALF_WIDTH - CAR_RADIUS - 2 && Math.abs(car.speed) > 130;
}

// The AI's control for this frame: aim at a point ahead on its own line,
// throttle by the corner that is coming.
export function aiInput(car, dt) {
  const look = 46 + Math.abs(car.speed) * 0.42;
  const wobble = Math.sin(car.progress * 0.004 + car.slot * 2.3) * 9;
  const target = pointAt(car.s + look, car.line + wobble);
  let want = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  const curve = maxCurveAhead(car.s + 30, 190);
  // A hairpin (curve ~0.011) wants about 150 px/s; a straight wants all.
  const cornerSpeed = Math.min(TOP_SPEED, 118 + 0.028 / Math.max(curve, 0.0009));
  const targetSpeed = Math.min(TOP_SPEED * car.pace * car.skill, cornerSpeed * car.pace + 26);
  let throttle = 1;
  if (car.speed > targetSpeed + 12) throttle = -0.85;
  else if (car.speed > targetSpeed - 8) throttle = 0.25;
  if (car.offroad) throttle = 1;
  return { throttle, steer };
}

// Soft car-to-car collisions: overlapping cars push apart and trade a
// little speed, so a nudge costs time but never ends a race.
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = CAR_RADIUS * 2 - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const swap = (a.speed + b.speed) / 2;
        a.speed = swap * 0.94;
        b.speed = swap * 0.94;
        updateTrackPosition(a);
        updateTrackPosition(b);
      }
    }
  }
}

// Race order: finished cars by finish time, the rest by progress.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.62);
}
