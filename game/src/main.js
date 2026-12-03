// main.js — boot: wire the canvas, the race and the input together and
// run the frame loop. With ?shot=<scene> the loop renders one frozen,
// real game state instead (see shots.js) so screenshots are exact.

import { Race } from './race.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const race = new Race();
const frozen = applyShotScene(race);
const input = new Input(canvas, () => race.startRace());

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) race.update(dt, input.axes());
  draw(ctx, race);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
