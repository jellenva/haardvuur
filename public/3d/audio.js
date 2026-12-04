// Al het geluid wordt in de browser gemaakt (Web Audio), zonder geluidsbestanden.
export function createAudio() {
  let ac = null, master, roar, hiss, bus, noise, brown, nextCrackle = 0;
  const running = () => !!ac && ac.state === 'running';

  function init() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.85;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ac.destination);
    const n = ac.sampleRate * 2;
    noise = ac.createBuffer(1, n, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    brown = ac.createBuffer(1, n * 2, ac.sampleRate);
    const b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n * 2; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    const s1 = ac.createBufferSource(); s1.buffer = brown; s1.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    roar = ac.createGain(); roar.gain.value = 0;
    s1.connect(lp); lp.connect(roar); roar.connect(master); s1.start();
    const s2 = ac.createBufferSource(); s2.buffer = noise; s2.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.6;
    hiss = ac.createGain(); hiss.gain.value = 0;
    s2.connect(bp); bp.connect(hiss); hiss.connect(master); s2.start();
    bus = ac.createBiquadFilter(); bus.type = 'highpass'; bus.frequency.value = 900; bus.connect(master);
  }
  function unlock() { init(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); }

  function noiseBurst({ t = 0, dur = 0.2, gain = 0.5, type = 'lowpass', f0 = 800, f1 = null, q = 0.7, rate = 1 }) {
    const s = ac.currentTime + t;
    const src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = rate;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, s); if (f1) f.frequency.exponentialRampToValueAtTime(f1, s + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(s, Math.random(), dur + 0.05);
  }
  function tone({ t = 0, dur = 0.4, gain = 0.5, f0 = 90, f1 = 40, type = 'sine' }) {
    const s = ac.currentTime + t;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g); g.connect(master); o.start(s); o.stop(s + dur + 0.05);
  }

  function crackle(strength) {
    if (!running()) return;
    const t = ac.currentTime + Math.random() * 0.02, dur = 0.005 + Math.random() * 0.03;
    const src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.5 + Math.random() * 1.5;
    const g = ac.createGain();
    g.gain.setValueAtTime(strength, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(g); g.connect(bus);
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }
  const later = (ms, fn) => setTimeout(fn, ms);

  return {
    unlock, running, crackle,
    thud(weight) {
      if (!running()) return;
      tone({ dur: 0.4, gain: 0.9 * weight, f0: 95 * (1.3 - weight * 0.4), f1: 42 });
      noiseBurst({ dur: 0.16, gain: 0.6 * weight + 0.15, f0: 700 });
      for (let i = 0; i < 9; i++) later(60 + Math.random() * 800, () => crackle(0.3 + Math.random() * 0.5));
    },
    whoosh(power) {
      if (!running()) return;
      const s = ac.currentTime, dur = 0.55;
      const src = ac.createBufferSource(); src.buffer = noise;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(350, s); bp.frequency.exponentialRampToValueAtTime(1400, s + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.12 + 0.12 * power, s + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, s + dur);
      src.connect(bp); bp.connect(g); g.connect(master); src.start(s, Math.random(), dur + 0.05);
    },
    flare() { if (running()) noiseBurst({ dur: 1.4, gain: 0.5, type: 'bandpass', f0: 300, f1: 1800, q: 0.5 }); },
    pop() { crackle(0.9); later(40, () => crackle(0.7)); later(110, () => crackle(0.5)); },
    fizz(dur) { if (running()) noiseBurst({ dur, gain: 0.18, type: 'highpass', f0: 4000, q: 0.3 }); },
    boom(big = 1) {
      if (!running()) return;
      tone({ dur: 1.6, gain: 1.0 * big, f0: 70, f1: 24 });
      tone({ dur: 0.5, gain: 0.6 * big, f0: 140, f1: 50, type: 'triangle' });
      noiseBurst({ dur: 1.8, gain: 1.0 * big, f0: 1600, f1: 120 });
      noiseBurst({ dur: 0.25, gain: 0.7, type: 'highpass', f0: 2000 });
      for (let i = 0; i < 24; i++) later(150 + Math.random() * 2200, () => crackle(0.4 + Math.random() * 0.6));
    },
    whistle() { if (running()) { tone({ dur: 0.9, gain: 0.15, f0: 900, f1: 2600, type: 'sine' }); noiseBurst({ dur: 0.9, gain: 0.2, type: 'bandpass', f0: 2000, f1: 5000, q: 2 }); } },
    // vuurpijl die vertrekt: ontsteking, aanzwellend geraas en een fluit die omhoog gaat
    rocket() {
      if (!running()) return;
      const s = ac.currentTime;
      noiseBurst({ dur: 0.18, gain: 0.8, type: 'highpass', f0: 1200 });             // pssht
      noiseBurst({ t: 0.05, dur: 1.4, gain: 0.55, type: 'bandpass', f0: 500, f1: 4200, q: 0.8 });   // wooosh omhoog
      noiseBurst({ t: 0.05, dur: 1.0, gain: 0.35, f0: 900, f1: 250 });               // geraas
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(700, s + 0.1); o.frequency.exponentialRampToValueAtTime(3200, s + 1.3);
      const lfo = ac.createOscillator(); lfo.frequency.value = 22;
      const lg = ac.createGain(); lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.22, s + 0.25); g.gain.linearRampToValueAtTime(0.18, s + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, s + 1.45);
      o.connect(g); g.connect(master); o.start(s + 0.1); lfo.start(s + 0.1); o.stop(s + 1.5); lfo.stop(s + 1.5);
      for (let i = 0; i < 16; i++) later(80 + Math.random() * 1000, () => crackle(0.25 + Math.random() * 0.3));
    },
    bang() {
      if (!running()) return;
      tone({ dur: 0.6, gain: 0.7, f0: 120, f1: 40 });
      noiseBurst({ dur: 0.5, gain: 0.8, f0: 3000, f1: 300 });
      for (let i = 0; i < 30; i++) later(200 + Math.random() * 1500, () => crackle(0.2 + Math.random() * 0.4));
    },
    // stoom: lang sissen
    hiss(dur = 3) { if (running()) { noiseBurst({ dur, gain: 0.55, type: 'highpass', f0: 2500, q: 0.4 }); noiseBurst({ dur: 0.4, gain: 0.6, f0: 500 }); } },
    // zak meel: doffe plof
    poof() { if (running()) { tone({ dur: 0.35, gain: 0.6, f0: 110, f1: 45 }); noiseBurst({ dur: 0.9, gain: 0.5, f0: 900, f1: 200 }); } },
    // gasbus: blazende straal
    jet(dur) { if (running()) { noiseBurst({ dur, gain: 0.45, type: 'bandpass', f0: 1800, q: 0.6 }); noiseBurst({ dur, gain: 0.3, f0: 300 }); } },
    // asbest: harde knal en gekraak
    crack() {
      if (!running()) return;
      noiseBurst({ dur: 0.12, gain: 0.9, type: 'highpass', f0: 1500 });
      tone({ dur: 0.18, gain: 0.5, f0: 300, f1: 90, type: 'triangle' });
      for (let i = 0; i < 5; i++) later(30 + Math.random() * 250, () => crackle(0.6));
    },
    splash() { if (running()) { noiseBurst({ dur: 0.8, gain: 0.7, type: 'bandpass', f0: 1200, f1: 400, q: 0.5 }); } },
    // blazen: extra geruis van het vuur
    wind(level) { if (running() && level > 0.02) roar.gain.setTargetAtTime(0.04 + 0.6 * level, ac.currentTime, 0.1); },
    update(dt, level) {
      if (!running()) return;
      const t = ac.currentTime;
      roar.gain.setTargetAtTime(0.04 + 0.32 * level, t, 0.5);
      hiss.gain.setTargetAtTime(0.004 + 0.02 * level, t, 0.5);
      const rate = 1.5 + 22 * level;
      nextCrackle -= dt;
      while (nextCrackle <= 0) {
        crackle(0.06 + Math.random() * 0.5 * (0.3 + level));
        nextCrackle += -Math.log(1 - Math.random()) / rate;
      }
    },
  };
}
