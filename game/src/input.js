// input.js — keyboard and mouse. Arrows or WASD drive; Enter or a click
// starts and restarts. The game reads a plain { throttle, steer } pair
// plus edge-triggered start presses.

export class Input {
  constructor(canvas, onStart) {
    this.keys = new Set();
    this.onStart = onStart;
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'Enter' || e.key === ' ') this.onStart();
      this.keys.add(e.key.toLowerCase());
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', () => this.onStart());
  }

  // -1..1 on each axis; both a direction key pair and WASD work.
  axes() {
    const k = this.keys;
    let throttle = 0;
    let steer = 0;
    if (k.has('arrowup') || k.has('w')) throttle += 1;
    if (k.has('arrowdown') || k.has('s')) throttle -= 1;
    if (k.has('arrowleft') || k.has('a')) steer -= 1;
    if (k.has('arrowright') || k.has('d')) steer += 1;
    return { throttle, steer };
  }
}
