export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;
  let slide = null;
  let sweep = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds) {
    const c = ensure();
    const n = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last * 3.2;
    }
    return buf;
  }

  function startLoop(kind) {
    const c = ensure();
    if (!c) return null;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(1.4);
    src.loop = true;
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    gain.gain.value = 0;
    if (kind === "slide") {
      filter.type = "lowpass";
      filter.frequency.value = 280;
      const rumble = c.createOscillator();
      rumble.type = "sine";
      rumble.frequency.value = 62;
      const rg = c.createGain();
      rg.gain.value = 0.0;
      rumble.connect(rg);
      rg.connect(master);
      rumble.start();
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      return { src, gain, rumble, rg, filter };
    }
    filter.type = "bandpass";
    filter.frequency.value = 2400;
    filter.Q.value = 0.7;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    return { src, gain, filter };
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === "suspended") c.resume();
    },
    setMuted(v) {
      muted = v;
      if (master) master.gain.value = muted ? 0 : 0.9;
    },
    isMuted() {
      return muted;
    },
    toggle() {
      this.setMuted(!muted);
      return muted;
    },
    setSlide(speed) {
      if (!ensure()) return;
      if (!slide) slide = startLoop("slide");
      if (!slide) return;
      const g = Math.min(0.22, speed * 0.045);
      slide.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.05);
      slide.rg.gain.setTargetAtTime(Math.min(0.08, speed * 0.016), ctx.currentTime, 0.05);
      slide.filter.frequency.setTargetAtTime(180 + speed * 40, ctx.currentTime, 0.08);
    },
    stopSlide() {
      if (!slide || !ctx) return;
      slide.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      slide.rg.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    },
    setSweep(amount) {
      if (!ensure()) return;
      if (!sweep) sweep = startLoop("sweep");
      if (!sweep) return;
      sweep.gain.gain.setTargetAtTime(Math.min(0.18, amount * 0.2), ctx.currentTime, 0.04);
    },
    stopSweep() {
      if (!sweep || !ctx) return;
      sweep.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    },
    clack(strength) {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(920 + Math.random() * 180, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
      const g = c.createGain();
      const amp = Math.min(0.55, 0.12 + strength * 0.08);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.13);

      const src = c.createBufferSource();
      src.buffer = noiseBuffer(0.08);
      const f = c.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 1400;
      const ng = c.createGain();
      ng.gain.setValueAtTime(Math.min(0.35, 0.08 + strength * 0.05), t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      src.connect(f);
      f.connect(ng);
      ng.connect(master);
      src.start(t);
      src.stop(t + 0.08);
    },
    chime() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = c.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.55);
        osc.connect(g);
        g.connect(master);
        osc.start(t + i * 0.09);
        osc.stop(t + i * 0.09 + 0.58);
      });
    },
    ui() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      osc.type = "square";
      osc.frequency.value = 440;
      const g = c.createGain();
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.09);
    },
  };
}
