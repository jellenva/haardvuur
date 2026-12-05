// Al het geluid wordt in de browser gemaakt (Web Audio), zonder geluidsbestanden.
// Om vervorming te vermijden: een begrenzer (limiter) op het einde, een plafond op het aantal
// gelijktijdige geluidjes, en het gewone geknetter als één voorgemaakte lus in plaats van losse tikjes.
export function createAudio() {
  let ac = null, master, roar, hiss, bus, noise, brown, crackBed, crackBed2, nextCrackle = 0;
  let voices = 0;
  const MAX_VOICES = 22;
  const running = () => !!ac && ac.state === 'running';

  function init() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC({ latencyHint: 'playback' });
    master = ac.createGain(); master.gain.value = 0.55;
    const glue = ac.createDynamicsCompressor();
    glue.threshold.value = -18; glue.knee.value = 8; glue.ratio.value = 3; glue.attack.value = 0.01; glue.release.value = 0.3;
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -4; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.12;
    master.connect(glue); glue.connect(limit); limit.connect(ac.destination);

    const sr = ac.sampleRate, n = sr * 2;
    noise = ac.createBuffer(1, n, sr);
    const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    brown = ac.createBuffer(1, n * 2, sr);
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

    // voorgemaakt geknetter: 7 seconden met ~150 tikjes, in een lus (twee lagen, licht verschoven)
    const cb = ac.createBuffer(1, sr * 7, sr), c = cb.getChannelData(0);
    for (let k = 0; k < 150; k++) {
      const at = Math.floor(Math.random() * (c.length - sr * 0.05)), len = Math.floor(sr * (0.002 + Math.random() * 0.025));
      const amp = Math.pow(Math.random(), 2.2) * 0.9 + 0.05;
      for (let i = 0; i < len; i++) c[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / (len * 0.25));
    }
    const mkBed = (rate, offset) => {
      const src = ac.createBufferSource(); src.buffer = cb; src.loop = true; src.playbackRate.value = rate;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(g); g.connect(bus); src.start(0, offset);
      return g;
    };
    crackBed = mkBed(1, 0); crackBed2 = mkBed(1.37, 3.1);
  }
  function unlock() { init(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); }

  // bijhouden hoeveel losse geluidjes er tegelijk spelen
  function track(src, prio) {
    if (!prio && voices >= MAX_VOICES) return false;
    voices++;
    src.onended = () => { voices--; };
    return true;
  }

  function noiseBurst({ t = 0, dur = 0.2, gain = 0.5, type = 'lowpass', f0 = 800, f1 = null, q = 0.7, rate = 1, prio = false }) {
    const s = ac.currentTime + t;
    const src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = rate;
    if (!track(src, prio)) return;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, s); if (f1) f.frequency.exponentialRampToValueAtTime(f1, s + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(s, Math.random(), dur + 0.05);
  }
  function tone({ t = 0, dur = 0.4, gain = 0.5, f0 = 90, f1 = 40, type = 'sine', prio = false }) {
    const s = ac.currentTime + t;
    const o = ac.createOscillator(); o.type = type;
    if (!track(o, prio)) return;
    o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g); g.connect(master); o.start(s); o.stop(s + dur + 0.05);
  }
  // één los tikje; 'delay' in seconden (gepland op de audioklok, niet met setTimeout)
  function crackle(strength, delay = 0) {
    if (!running()) return;
    const t = ac.currentTime + delay + Math.random() * 0.02, dur = 0.005 + Math.random() * 0.03;
    const src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.5 + Math.random() * 1.5;
    if (!track(src, false)) return;
    const g = ac.createGain();
    g.gain.setValueAtTime(Math.min(0.7, strength), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(g); g.connect(bus);
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }
  const crackles = (n, spread, from, strength) => { for (let i = 0; i < n; i++) crackle(strength * (0.5 + Math.random() * 0.5), from + Math.random() * spread); };
  let lastPop = 0;

  return {
    unlock, running, crackle,
    thud(weight) {
      if (!running()) return;
      tone({ dur: 0.4, gain: 0.75 * weight, f0: 95 * (1.3 - weight * 0.4), f1: 42, prio: true });
      noiseBurst({ dur: 0.16, gain: 0.45 * weight + 0.12, f0: 700, prio: true });
      crackles(5, 0.8, 0.06, 0.6);
    },
    whoosh(power) {
      if (!running()) return;
      const s = ac.currentTime, dur = 0.55;
      const src = ac.createBufferSource(); src.buffer = noise;
      if (!track(src, true)) return;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(350, s); bp.frequency.exponentialRampToValueAtTime(1400, s + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.1 + 0.1 * power, s + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, s + dur);
      src.connect(bp); bp.connect(g); g.connect(master); src.start(s, Math.random(), dur + 0.05);
    },
    flare() { if (running()) noiseBurst({ dur: 1.4, gain: 0.4, type: 'bandpass', f0: 300, f1: 1800, q: 0.5 }); },
    // knal in het hout; niet vaker dan ~6 keer per seconde
    pop() {
      if (!running()) return;
      const now = ac.currentTime;
      if (now - lastPop < 0.15) return;
      lastPop = now;
      crackle(0.65); crackle(0.5, 0.04); crackle(0.35, 0.11);
    },
    fizz(dur) { if (running()) noiseBurst({ dur, gain: 0.14, type: 'highpass', f0: 4000, q: 0.3, prio: true }); },
    boom(big = 1) {
      if (!running()) return;
      big = Math.min(1.3, big);
      tone({ dur: 1.6, gain: 0.8 * big, f0: 70, f1: 24, prio: true });
      tone({ dur: 0.5, gain: 0.45 * big, f0: 140, f1: 50, type: 'triangle', prio: true });
      noiseBurst({ dur: 1.8, gain: 0.75 * big, f0: 1600, f1: 120, prio: true });
      noiseBurst({ dur: 0.25, gain: 0.5, type: 'highpass', f0: 2000, prio: true });
      crackles(10, 2.2, 0.15, 0.6);
    },
    whistle() { if (running()) { tone({ dur: 0.9, gain: 0.12, f0: 900, f1: 2600 }); noiseBurst({ dur: 0.9, gain: 0.15, type: 'bandpass', f0: 2000, f1: 5000, q: 2 }); } },
    // vuurpijl die vertrekt: ontsteking, aanzwellend geraas en een fluit die omhoog gaat
    rocket() {
      if (!running()) return;
      const s = ac.currentTime;
      noiseBurst({ dur: 0.18, gain: 0.6, type: 'highpass', f0: 1200, prio: true });
      noiseBurst({ t: 0.05, dur: 1.4, gain: 0.42, type: 'bandpass', f0: 500, f1: 4200, q: 0.8, prio: true });
      noiseBurst({ t: 0.05, dur: 1.0, gain: 0.26, f0: 900, f1: 250, prio: true });
      const o = ac.createOscillator(); o.type = 'sine';
      if (track(o, true)) {
        o.frequency.setValueAtTime(700, s + 0.1); o.frequency.exponentialRampToValueAtTime(3200, s + 1.3);
        const lfo = ac.createOscillator(); lfo.frequency.value = 22;
        const lg = ac.createGain(); lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.18, s + 0.25); g.gain.linearRampToValueAtTime(0.14, s + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, s + 1.45);
        o.connect(g); g.connect(master); o.start(s + 0.1); lfo.start(s + 0.1); o.stop(s + 1.5); lfo.stop(s + 1.5);
      }
      crackles(6, 1.0, 0.08, 0.45);
    },
    bang() {
      if (!running()) return;
      tone({ dur: 0.6, gain: 0.55, f0: 120, f1: 40, prio: true });
      noiseBurst({ dur: 0.5, gain: 0.6, f0: 3000, f1: 300, prio: true });
      crackles(12, 1.5, 0.2, 0.45);
    },
    hiss(dur = 3) { if (running()) { noiseBurst({ dur, gain: 0.4, type: 'highpass', f0: 2500, q: 0.4, prio: true }); noiseBurst({ dur: 0.4, gain: 0.45, f0: 500, prio: true }); } },
    poof() { if (running()) { tone({ dur: 0.35, gain: 0.5, f0: 110, f1: 45, prio: true }); noiseBurst({ dur: 0.9, gain: 0.4, f0: 900, f1: 200, prio: true }); } },
    jet(dur) { if (running()) { noiseBurst({ dur, gain: 0.35, type: 'bandpass', f0: 1800, q: 0.6, prio: true }); noiseBurst({ dur, gain: 0.22, f0: 300, prio: true }); } },
    crack() {
      if (!running()) return;
      noiseBurst({ dur: 0.12, gain: 0.7, type: 'highpass', f0: 1500, prio: true });
      tone({ dur: 0.18, gain: 0.4, f0: 300, f1: 90, type: 'triangle', prio: true });
      crackles(4, 0.25, 0.03, 0.55);
    },
    splash() { if (running()) noiseBurst({ dur: 0.8, gain: 0.55, type: 'bandpass', f0: 1200, f1: 400, q: 0.5, prio: true }); },
    wind() { /* het geruis volgt het vuur via update() */ },
    update(dt, level) {
      if (!running()) return;
      const t = ac.currentTime;
      roar.gain.setTargetAtTime(0.04 + 0.3 * level, t, 0.5);
      hiss.gain.setTargetAtTime(0.004 + 0.018 * level, t, 0.5);
      crackBed.gain.setTargetAtTime(0.05 + 0.5 * level, t, 0.6);
      crackBed2.gain.setTargetAtTime(0.25 * Math.max(0, level - 0.3), t, 0.6);
      // af en toe nog een losse, iets luidere knal voor afwisseling
      const rate = 0.3 + 2.2 * level;
      nextCrackle -= dt;
      while (nextCrackle <= 0) {
        crackle(0.2 + Math.random() * 0.35 * (0.3 + level));
        nextCrackle += -Math.log(1 - Math.random()) / rate;
      }
    },
  };
}
