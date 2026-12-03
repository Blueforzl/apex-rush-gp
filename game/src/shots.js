// shots.js — deterministic scenes for the screenshots, chosen with
// ?shot=start|play|chase|finish. Each scene is a real game state (cars
// placed on the track by progress, real lap counts, times and speeds)
// rendered by the ordinary renderer; the simulation is then frozen so
// the camera sees exactly this moment. In a normal visit (no ?shot=)
// nothing here runs.

import { TRACK, pointAt, locate } from './track.js';

// Put a car at an absolute race progress (laps included) and lateral
// offset, facing along the track, with a speed.
function placeCar(car, progress, d, speed) {
  const wrapped = ((progress % TRACK.length) + TRACK.length) % TRACK.length;
  const p = pointAt(wrapped, d);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.speed = speed;
  const loc = locate(car.x, car.y, -1);
  car.trackIndex = loc.index;
  car.s = loc.s;
  car.d = loc.d;
  car.progress = progress;
}

const SCENES = {
  // The grid on the start line under the title panel.
  start(race) {
    race.phase = 'title';
  },

  // Lap 2 on the top straight: the player chases VEX toward turn one.
  play(race) {
    race.phase = 'racing';
    race.raceTime = 22.1;
    const L = TRACK.length;
    const [player, vex, mira, otto] = race.cars;
    placeCar(player, L + 640, -12, 302);
    player.lap = 2;
    player.bestLap = 17.6;
    player.lapStart = 17.6;
    placeCar(vex, L + 760, 16, 296);
    vex.lap = 2;
    placeCar(mira, L + 430, 22, 268);
    mira.lap = 2;
    placeCar(otto, L + 210, -24, 244);
    otto.lap = 2;
  },

  // Final lap at the hairpin: three cars bunch up, the player rides the
  // kerb and the HUD flashes the scraping warning.
  chase(race) {
    race.phase = 'racing';
    race.raceTime = 46.2;
    const L = TRACK.length;
    const [player, vex, mira, otto] = race.cars;
    const hairpin = L * 0.62;
    placeCar(player, 2 * L + hairpin, 38, 168);
    player.lap = 3;
    player.bestLap = 17.4;
    player.lapStart = 35.2;
    player.scraping = true;
    placeCar(vex, 2 * L + hairpin + 130, -6, 188);
    vex.lap = 3;
    placeCar(mira, 2 * L + hairpin - 120, -20, 176);
    mira.lap = 3;
    placeCar(otto, 2 * L + hairpin - 330, 8, 205);
    otto.lap = 3;
  },

  // The results table: the player won by a whisker.
  finish(race) {
    race.phase = 'finished';
    race.raceTime = 52.6;
    const L = TRACK.length;
    const [player, vex, mira, otto] = race.cars;
    placeCar(player, 3 * L + 260, -8, 90);
    placeCar(vex, 3 * L + 130, 14, 96);
    placeCar(mira, 3 * L - 190, -18, 210);
    placeCar(otto, 3 * L - 520, 10, 226);
    player.finished = true;
    player.finishTime = 52.6;
    player.lap = 3;
    player.bestLap = 17.2;
    vex.finished = true;
    vex.finishTime = 53.4;
    vex.bestLap = 17.8;
    mira.bestLap = 18.3;
    otto.bestLap = 19.0;
    race.results = [
      { place: 1, name: 'YOU', color: player.color, isPlayer: true, total: 52.6, best: 17.2 },
      { place: 2, name: 'VEX', color: vex.color, isPlayer: false, total: 53.4, best: 17.8 },
      { place: 3, name: 'MIRA', color: mira.color, isPlayer: false, total: null, best: 18.3 },
      { place: 4, name: 'OTTO', color: otto.color, isPlayer: false, total: null, best: 19.0 },
    ];
  },
};

export function applyShotScene(race) {
  const name = new URLSearchParams(location.search).get('shot');
  if (!name || !SCENES[name]) return false;
  SCENES[name](race);
  return true;
}
