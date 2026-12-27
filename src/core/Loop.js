// Frame loop with a fixed simulation step. `fixed(h)` runs 0..maxSteps times per frame at exactly `step`
// seconds (deterministic-friendly: what co-op prediction / server simulation need); `frame(dt, alpha)` runs once
// per rendered frame with the interpolation factor between the last two simulation states. `paused` (menus) stops
// the steps in the live loop; advance() (tests, audits) always steps.
export class Loop {
  constructor({ step = 1 / 60, maxSteps = 5, maxFrame = 0.1 } = {}) {
    Object.assign(this, { step, maxSteps, maxFrame });
    this.acc = 0; this.alpha = 0; this.time = 0; this.tick = 0;
    this.running = false;
  }
  // pre(dt): once per frame before simulation (input); fixed(h): 0..n steps; frame(dt, alpha): presentation
  start(pre, fixed, frame) {
    this.running = true;
    let last = performance.now();
    const run = (now) => {
      if (!this.running) return;
      const dt = Math.min((now - last) / 1000, this.maxFrame);
      last = now;
      if (this.paused) { pre(dt); frame(dt, this.alpha); }   // a menu is open: keep drawing, no simulation
      else this.advance(dt, pre, fixed, frame);
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  advance(dt, pre, fixed, frame) {
    pre(dt);
    this.acc = Math.min(this.acc + dt, this.step * this.maxSteps);
    while (this.acc >= this.step) {
      fixed(this.step, this.tick++);
      this.acc -= this.step; this.time += this.step;
    }
    this.alpha = this.acc / this.step;
    frame(dt, this.alpha);
  }
  stop() { this.running = false; }
}
