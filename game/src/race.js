// race.js — the race itself: phases (title, countdown, racing, finished),
// lap counting, timing and the results table. Rendering lives in
// render.js; this module only owns state and rules.

import { TRACK } from './track.js';
import { makeGrid, stepCar, aiInput, collideCars, raceOrder } from './cars.js';

export const TOTAL_LAPS = 3;
const COUNTDOWN_SECONDS = 3.2;

export class Race {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = 'title';       // title | countdown | racing | finished
    this.cars = makeGrid();
    this.player = this.cars[0];
    this.countdown = COUNTDOWN_SECONDS;
    this.raceTime = 0;
    this.banner = '';           // big centre message: LAP 2, FINAL LAP...
    this.bannerTime = 0;
    this.results = null;        // filled when the player finishes
  }

  startRace() {
    if (this.phase === 'title' || this.phase === 'finished') {
      const keepPhase = 'countdown';
      this.reset();
      this.phase = keepPhase;
    }
  }

  // Record a lap for a car whose progress just crossed a lap boundary.
  noteLap(car) {
    const lapTime = this.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = this.raceTime;
    car.lap += 1;
    if (car.isPlayer) {
      if (car.lap === TOTAL_LAPS) this.showBanner('FINAL LAP');
      else if (car.lap <= TOTAL_LAPS) this.showBanner(`LAP ${car.lap}`);
    }
  }

  showBanner(text) {
    this.banner = text;
    this.bannerTime = 1.6;
  }

  update(dt, playerInput) {
    if (this.bannerTime > 0) this.bannerTime -= dt;

    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.phase = 'racing';
        this.showBanner('GO!');
        for (const car of this.cars) car.lapStart = 0;
      }
      return;
    }
    if (this.phase === 'finished') {
      // The results panel is up; the field cruises on behind it.
      for (const car of this.cars) {
        const input = car.finished
          ? { throttle: car.speed > 30 ? -0.3 : 0, steer: 0 }
          : aiInput(car, dt);
        stepCar(car, input, dt);
      }
      collideCars(this.cars);
      return;
    }
    if (this.phase !== 'racing') return;

    this.raceTime += dt;
    for (const car of this.cars) {
      if (car.finished) {
        // Finished cars cruise to a stop off the racing line.
        stepCar(car, { throttle: car.speed > 40 ? -0.4 : 0, steer: 0 }, dt);
        continue;
      }
      const input = car.isPlayer ? playerInput : aiInput(car, dt);
      const lapBefore = Math.floor(car.progress / TRACK.length);
      stepCar(car, input, dt);
      const lapAfter = Math.floor(car.progress / TRACK.length);
      if (lapAfter > lapBefore && car.progress > 0) {
        if (car.lap >= TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = this.raceTime;
          if (car.isPlayer) this.finishRace();
        } else {
          this.noteLap(car);
        }
      }
    }
    collideCars(this.cars);
  }

  finishRace() {
    this.phase = 'finished';
    this.showBanner('FINISH!');
    const order = raceOrder(this.cars);
    this.results = order.map((car, i) => ({
      place: i + 1,
      name: car.name,
      color: car.color,
      isPlayer: car.isPlayer,
      total: car.finished ? car.finishTime : null,
      best: car.bestLap === Infinity ? null : car.bestLap,
    }));
  }

  playerPlace() {
    return raceOrder(this.cars).indexOf(this.player) + 1;
  }
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
