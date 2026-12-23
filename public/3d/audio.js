// Al het geluid wordt in de browser gemaakt (Web Audio), zonder geluidsbestanden.
// Het geknetter is opgebouwd zoals hout echt knettert: korte ruisstootjes die snel uitsterven, elk met een eigen
// klankkleur (gefilterd, nooit een zuivere toon), vaak in groepjes, verspreid over links en rechts, met een beetje
// galm van de stenen haard. Alles wordt op voorhand berekend en op normale snelheid afgespeeld: vertraagd
// afgespeelde ruis en zuivere tonen klinken korrelig en "digitaal", als een oud computerspelletje.
// Tegen vervorming: een begrenzer (limiter) op het einde en een plafond op het aantal gelijktijdige geluidjes.
// Er speelt geen constant geruis of gebrul mee: enkel het geknetter van het hout.

const TWO_PI = Math.PI * 2;

// filter uit het "Audio EQ Cookbook" (lp = laagdoorlaat, hp = hoogdoorlaat, bp = band), rechtstreeks op een reeks getallen
function coefs(type, f, q, sr) {
  const w = TWO_PI * Math.min(f, sr * 0.45) / sr, cs = Math.cos(w), a = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else { b0 = a; b1 = 0; b2 = -a; }
  const a0 = 1 + a;
  return [b0 / a0, b1 / a0, b2 / a0, -2 * cs / a0, (1 - a) / a0];
}
function filt(x, type, f, q, sr) {
  const [b0, b1, b2, a1, a2] = coefs(type, f, q, sr);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i], y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0; x[i] = y0;
  }
  return x;
}
// ruisstootje dat exponentieel uitsterft (tau in seconden), opgeteld in 'out' vanaf 'at'
function burst(out, at, amp, tau, sr) {
  const t = tau * sr, n = Math.min(out.length - at, Math.ceil(t * 7));
  for (let i = 0; i < n; i++) out[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / t);
}
function peakNorm(x, to = 1) {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  if (p > 0) for (let i = 0; i < x.length; i++) x[i] *= to / p;
  return x;
}

// Eén knetter. 'tick': piepklein gesis-tikje. 'crack': het gewone knetteren, een snelle reeks tikjes met wat
// houtklank. 'pop': een luidere knap (stoom die uit het hout barst) met de doffe "tok" van het hout.
// 'corn': een maïskorrel die openploft.
export function renderShot(kind, sr) {
  const R = Math.random;
  if (kind === 'tick') {
    const out = new Float32Array(Math.floor(sr * 0.012));
    burst(out, 0, 1, 0.0003 + R() * 0.001, sr);
    filt(out, 'hp', 2000 + R() * 4500, 0.7, sr);
    return peakNorm(out);
  }
  if (kind === 'crack') {
    const out = new Float32Array(Math.floor(sr * (0.05 + R() * 0.05)));
    const parts = 1 + Math.floor(R() * R() * 6);
    let at = 0, amp = 1;
    for (let p = 0; p < parts && at < out.length; p++) {
      burst(out, at, amp, 0.0003 + R() * 0.0022, sr);
      at += Math.floor(sr * (0.0015 + R() * 0.011)); amp *= 0.35 + R() * 0.6;
    }
    const wood = Float32Array.from(out);
    filt(out, 'hp', 600 + R() * 1600, 0.6, sr);
    filt(out, 'lp', 4500 + R() * 10000, 0.6, sr);
    const f = 500 + R() * 1500;
    filt(wood, 'bp', f, 4 + R() * 4, sr);
    filt(wood, 'bp', f, 2, sr);
    const mix = 1 + R() * 4;
    for (let i = 0; i < out.length; i++) out[i] += wood[i] * mix;
    return peakNorm(out);
  }
  // pop en corn: een tik met twee houtresonanties die niet harmonisch zijn (anders klinkt het als een toon)
  const corn = kind === 'corn';
  const out = new Float32Array(Math.floor(sr * (corn ? 0.07 : 0.09 + R() * 0.07)));
  const exc = new Float32Array(out.length);
  exc[0] = 1; burst(exc, 0, 0.8, 0.0005 + R() * (corn ? 0.001 : 0.0018), sr);
  const f1 = corn ? 500 + R() * 500 : 220 + R() * 520, f2 = f1 * (1.55 + R() * 0.9);
  const m1 = filt(Float32Array.from(exc), 'bp', f1, corn ? 5 : 7 + R() * 5, sr);
  const m2 = filt(Float32Array.from(exc), 'bp', f2, corn ? 4 : 5 + R() * 4, sr);
  const top = filt(Float32Array.from(exc), 'hp', corn ? 1500 : 900 + R() * 900, 0.6, sr);
  const body = corn ? 3 : 4 + R() * 4;
  for (let i = 0; i < out.length; i++) out[i] = (m1[i] + m2[i] * 0.6) * body + top[i];
  // nagloei: een paar kleine splintertjes vlak erna
  const frags = corn ? 0 : Math.floor(R() * 4);
  for (let k = 0; k < frags; k++) {
    const tmp = new Float32Array(out.length);
    burst(tmp, Math.floor(sr * (0.008 + R() * 0.05)), 0.15 + R() * 0.3, 0.0003 + R() * 0.001, sr);
    filt(tmp, 'hp', 1500 + R() * 3000, 0.7, sr);
    for (let i = 0; i < out.length; i++) out[i] += tmp[i];
  }
  filt(out, 'hp', 120, 0.7, sr);
  filt(out, 'lp', 6000 + R() * 6000, 0.6, sr);
  return peakNorm(out);
}

// Een lus van 'sec' seconden geknetter in stereo (L, R). De geluidjes lopen over het einde heen door naar het
// begin, zodat de lus naadloos is. 'dens' bepaalt hoe druk het is; luide knallen zitten er bewust niet in
// (die komen los en willekeurig, anders herken je de lus).
export function renderBed(L, R, sr, dens) {
  const n = L.length, sec = n / sr, rnd = Math.random, vol = dens.gain || 1;
  const add = (x, at, amp, pan) => {
    const a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * amp * vol, gr = Math.sin(a) * amp * vol;
    for (let i = 0; i < x.length; i++) { const j = (at + i) % n; L[j] += x[i] * gl; R[j] += x[i] * gr; }
  };
  const poisson = (rate, fn) => { for (let t = -Math.log(1 - rnd()) / rate; t < sec; t += -Math.log(1 - rnd()) / rate) fn(t); };
  // fijn gesis van het hout: veel piepkleine tikjes
  poisson(dens.ticks, (t) => add(renderShot('tick', sr), Math.floor(t * sr), 0.025 + Math.pow(rnd(), 2) * 0.09, rnd() * 1.6 - 0.8));
  // het eigenlijke knetteren komt in groepjes: een plek in het vuur knettert even en valt dan stil
  poisson(dens.groups, (t) => {
    const pan = rnd() * 1.4 - 0.7, k = 1 + Math.floor(rnd() * rnd() * 7), spread = 0.05 + rnd() * 0.5;
    for (let j = 0; j < k; j++) {
      const at = Math.floor((t + Math.pow(rnd(), 1.5) * spread) * sr);
      add(renderShot('crack', sr), at, 0.1 + Math.pow(rnd(), 1.7) * 0.42, pan + (rnd() - 0.5) * 0.25);
    }
  });
  poisson(dens.pops, (t) => add(renderShot('pop', sr), Math.floor(t * sr), 0.2 + rnd() * 0.25, rnd() * 1.2 - 0.6));
}

// galm van een kleine stenen ruimte: een paar vroege echo's en dan ruis die snel uitsterft en daarbij doffer wordt
function renderRoom(ac, sec = 0.8) {
  const sr = ac.sampleRate, n = Math.floor(sr * sec), ir = ac.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = 0.35 + 0.6 * Math.min(1, t / sec);
      lp = lp * k + (Math.random() * 2 - 1) * (1 - k);
      d[i] = lp * Math.exp(-t * 6.9 / 0.5) * (t < 0.012 ? t / 0.012 : 1);
    }
    for (const [ms, a] of [[6, 0.6], [10.5, 0.45], [15, 0.35], [22, 0.25], [29, 0.18], [37, 0.12]]) {
      d[Math.floor(sr * (ms + ch * 1.7 + Math.random()) / 1000)] += a * (Math.random() < 0.5 ? -1 : 1);
    }
  }
  return ir;
}

export function createAudio() {
  let ac = null, master, bus, fx, noise, brown, rocketBuf, crackBed, crackBed2, blowGain, fluteWave = null, nextCrackle = 0;
  const bank = { crack: [], pop: [], corn: [] };
  let voices = 0;
  const MAX_VOICES = 24;
  const running = () => !!ac && ac.state === 'running';

  function toBuffer(x) { const b = ac.createBuffer(1, x.length, ac.sampleRate); b.getChannelData(0).set(x); return b; }

  function init() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC({ latencyHint: 'playback' });
    const sr = ac.sampleRate;
    master = ac.createGain(); master.gain.value = 0.6;
    const glue = ac.createDynamicsCompressor();
    glue.threshold.value = -20; glue.knee.value = 10; glue.ratio.value = 2.5; glue.attack.value = 0.005; glue.release.value = 0.3;
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -3; limit.knee.value = 2; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.15;
    master.connect(glue); glue.connect(limit); limit.connect(ac.destination);

    // galm: het geknetter krijgt er wat meer van dan de andere geluiden
    const room = ac.createConvolver(); room.buffer = renderRoom(ac);
    const roomIn = ac.createGain(); roomIn.gain.value = 1; roomIn.connect(room); room.connect(master);
    bus = ac.createBiquadFilter(); bus.type = 'highpass'; bus.frequency.value = 110; bus.connect(master);
    const busSend = ac.createGain(); busSend.gain.value = 0.45; bus.connect(busSend); busSend.connect(roomIn);
    fx = ac.createGain(); fx.connect(master);
    const fxSend = ac.createGain(); fxSend.gain.value = 0.2; fx.connect(fxSend); fxSend.connect(roomIn);

    const n = sr * 2;
    noise = ac.createBuffer(1, n, sr);
    const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    brown = ac.createBuffer(1, n * 2, sr);
    const b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n * 2; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }

    // losse knetters, op voorhand berekend (telkens een willekeurige uit de reeks)
    for (let i = 0; i < 28; i++) bank.crack.push(toBuffer(renderShot('crack', sr)));
    for (let i = 0; i < 12; i++) bank.pop.push(toBuffer(renderShot('pop', sr)));
    for (let i = 0; i < 8; i++) bank.corn.push(toBuffer(renderShot('corn', sr)));

    // blazen: een fladderend vlammengeluid dat enkel klinkt zolang iemand blaast
    const s1 = ac.createBufferSource(); s1.buffer = brown; s1.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const flutter = ac.createGain(); flutter.gain.value = 0.6;
    const lfo = ac.createOscillator(); lfo.frequency.value = 7.5;
    const lfoAmt = ac.createGain(); lfoAmt.gain.value = 0.4; lfo.connect(lfoAmt); lfoAmt.connect(flutter.gain);
    blowGain = ac.createGain(); blowGain.gain.value = 0;
    s1.connect(lp); lp.connect(flutter); flutter.connect(blowGain); blowGain.connect(master); s1.start(); lfo.start();

    // vuurpijl: ruw, sputterend gesis van de brandende stuwlading (1,4 s)
    rocketBuf = ac.createBuffer(1, Math.floor(sr * 1.4), sr);
    const r = rocketBuf.getChannelData(0);
    let grain = 0, grainT = 0;
    for (let i = 0; i < r.length; i++) {
      if (--grainT <= 0) { grainT = Math.floor(sr * (0.004 + Math.random() * 0.02)); grain = 0.45 + Math.random() * 0.55; }
      r[i] = (Math.random() * 2 - 1) * grain * (Math.random() < 0.0008 ? 3 : 1);
    }

    // twee lussen geknetter van verschillende lengte, zodat ze nooit samen herbeginnen;
    // de tweede (drukker) komt erbij als het vuur hoog oplaait
    const mkBed = (sec, dens) => {
      const buf = ac.createBuffer(2, Math.floor(sr * sec), sr);
      renderBed(buf.getChannelData(0), buf.getChannelData(1), sr, dens);
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(g); g.connect(bus); src.start(0, Math.random() * sec);
      return g;
    };
    crackBed = mkBed(9.3, { ticks: 16, groups: 1.3, pops: 0.25, gain: 2.2 });
    crackBed2 = mkBed(6.7, { ticks: 8, groups: 2.2, pops: 0.4, gain: 2.2 });
  }
  function unlock() { init(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); }

  // bijhouden hoeveel losse geluidjes er tegelijk spelen
  function track(src, prio) {
    if (!prio && voices >= MAX_VOICES) return false;
    voices++;
    src.onended = () => { voices--; };
    return true;
  }
  // een voorgemaakt geluidje afspelen, op normale snelheid, ergens tussen links en rechts
  function play(buf, t, gain, pan = 0, dest = bus, prio = false) {
    const src = ac.createBufferSource(); src.buffer = buf;
    if (!track(src, prio)) return;
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); }
    else g.connect(dest);
    src.start(t);
  }
  const pick = (list) => list[(Math.random() * list.length) | 0];

  function noiseBurst({ t = 0, dur = 0.2, gain = 0.5, type = 'lowpass', f0 = 800, f1 = null, q = 0.7, prio = false }) {
    const s = ac.currentTime + t;
    const src = ac.createBufferSource(); src.buffer = noise;
    if (!track(src, prio)) return;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, s); if (f1) f.frequency.exponentialRampToValueAtTime(f1, s + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(f); f.connect(g); g.connect(fx); src.start(s, Math.random(), dur + 0.05);
  }
  // lage, gedempte dreun (enkel zuivere sinus, zo laag dat het als een plof klinkt en niet als een toon)
  function tone({ t = 0, dur = 0.4, gain = 0.5, f0 = 90, f1 = 40, prio = false }) {
    const s = ac.currentTime + t;
    const o = ac.createOscillator(); o.type = 'sine';
    if (!track(o, prio)) return;
    o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(gain, s + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g); g.connect(fx); o.start(s); o.stop(s + dur + 0.05);
  }
  // fluittoon zoals bij een fluitpijl of ontsnappend gas: ruis door een heel smal filter (klinkt echter dan een zuivere toon)
  function whistleNoise({ t = 0, dur = 1, gain = 0.5, f0 = 2000, f1 = 2600, f2 = null, q = 30, prio = false }) {
    const s = ac.currentTime + t;
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    if (!track(src, prio)) return;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, s); bp.frequency.exponentialRampToValueAtTime(f1, s + dur * 0.3);
    if (f2) bp.frequency.exponentialRampToValueAtTime(f2, s + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(gain, s + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(bp); bp.connect(g); g.connect(fx); src.start(s, Math.random()); src.stop(s + dur + 0.05);
  }
  // één losse knetter; 'delay' in seconden (gepland op de audioklok, niet met setTimeout)
  function crackle(strength, delay = 0, kind = null) {
    if (!running()) return;
    kind = kind || (Math.random() < 0.08 + 0.25 * Math.min(1, strength) ? 'pop' : 'crack');
    play(pick(bank[kind]), ac.currentTime + delay + Math.random() * 0.02, Math.min(1, strength * 1.7), Math.random() * 1.4 - 0.7);
  }
  const crackles = (n, spread, from, strength) => { for (let i = 0; i < n; i++) crackle(strength * (0.5 + Math.random() * 0.5), from + Math.random() * spread); };
  let lastPop = 0;

  return {
    unlock, running, crackle,
    thud(weight) {
      if (!running()) return;
      tone({ dur: 0.3, gain: 0.7 * weight, f0: 85 * (1.3 - weight * 0.4), f1: 45, prio: true });
      noiseBurst({ dur: 0.14, gain: 0.4 * weight + 0.12, f0: 650, prio: true });
      crackle(0.35 + 0.25 * weight, 0.01, 'pop');
      crackles(5, 0.8, 0.06, 0.55);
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
      src.connect(bp); bp.connect(g); g.connect(fx); src.start(s, Math.random(), dur + 0.05);
    },
    flare() { if (running()) { noiseBurst({ dur: 1.4, gain: 0.4, type: 'bandpass', f0: 300, f1: 1800, q: 0.5 }); crackles(6, 1.2, 0.2, 0.5); } },
    // knal in het hout; niet vaker dan ~6 keer per seconde
    pop() {
      if (!running()) return;
      const now = ac.currentTime;
      if (now - lastPop < 0.15) return;
      lastPop = now;
      crackle(0.6, 0, 'pop'); crackle(0.4, 0.02 + Math.random() * 0.05, 'crack');
      if (Math.random() < 0.5) crackle(0.25, 0.1 + Math.random() * 0.1, 'crack');
    },
    fizz(dur) { if (running()) noiseBurst({ dur, gain: 0.14, type: 'highpass', f0: 4000, q: 0.3, prio: true }); },
    boom(big = 1) {
      if (!running()) return;
      big = Math.min(1.3, big);
      tone({ dur: 1.6, gain: 0.8 * big, f0: 70, f1: 24, prio: true });
      tone({ dur: 0.35, gain: 0.35 * big, f0: 120, f1: 50, prio: true });
      noiseBurst({ dur: 1.8, gain: 0.75 * big, f0: 1600, f1: 120, prio: true });
      noiseBurst({ dur: 0.25, gain: 0.5, type: 'highpass', f0: 2000, prio: true });
      crackles(10, 2.2, 0.15, 0.6);
    },
    whistle() { if (running()) whistleNoise({ dur: 0.9, gain: 0.5, f0: 900, f1: 2600, q: 18 }); },
    // vuurpijl die vertrekt: doffe plof, dan een ruw gesis dat steeds doffer en stiller wordt terwijl hij
    // de schouw in schiet; soms met een fluit. De knal komt apart (rocketBurst), als hij boven ontploft.
    rocket() {
      if (!running()) return;
      const s = ac.currentTime + 0.01, dur = 1.35;
      tone({ dur: 0.14, gain: 0.5, f0: 150, f1: 55, prio: true });
      noiseBurst({ dur: 0.07, gain: 0.5, type: 'highpass', f0: 1800, prio: true });
      const src = ac.createBufferSource(); src.buffer = rocketBuf;
      if (track(src, true)) {
        const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
        lp.frequency.setValueAtTime(9000, s); lp.frequency.exponentialRampToValueAtTime(5000, s + 0.25); lp.frequency.exponentialRampToValueAtTime(700, s + dur);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.7, s + 0.03);
        g.gain.setValueAtTime(0.7, s + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
        src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(fx); src.start(s); src.stop(s + dur + 0.05);
      }
      if (Math.random() < 0.5) {   // fluitpijl: schrille fluit die even stijgt en dan zakt (wegvliegen)
        const f0 = 1900 + Math.random() * 500;
        whistleNoise({ t: 0.05, dur: dur - 0.05, gain: 0.55, f0, f1: f0 * 1.3, f2: f0 * 0.95, q: 28, prio: true });
      }
    },
    // de vuurpijl ontploft boven in de schouw: gedempte knal, galm in de schouw, knetterende sterren
    rocketBurst() {
      if (!running()) return;
      tone({ dur: 1.1, gain: 0.75, f0: 95, f1: 32, prio: true });
      noiseBurst({ dur: 0.9, gain: 0.65, f0: 1300, f1: 140, prio: true });
      noiseBurst({ dur: 0.06, gain: 0.3, type: 'highpass', f0: 1500, prio: true });
      noiseBurst({ t: 0.11, dur: 0.6, gain: 0.25, f0: 700, f1: 120, prio: true });
      for (let i = 0; i < 26; i++) crackle(0.25 + Math.random() * 0.35, 0.15 + Math.pow(Math.random(), 0.8) * 1.6, 'crack');
    },
    // natte dingen op het vuur: sissen in korte, onregelmatige stootjes
    sizzle(strength = 1) {
      if (!running()) return;
      noiseBurst({ dur: 0.12 + Math.random() * 0.35, gain: (0.04 + Math.random() * 0.1) * strength, type: 'highpass', f0: 3000 + Math.random() * 2500, q: 0.5 });
    },
    // maïskorrel die openploft
    popcorn() {
      if (!running()) return;
      play(pick(bank.corn), ac.currentTime + Math.random() * 0.01, 0.55 + Math.random() * 0.3, Math.random() * 1.2 - 0.6);
    },
    // kastanje die openspringt: een droge, doffe knal met wat stoom erachter
    chestnut() {
      if (!running()) return;
      play(pick(bank.pop), ac.currentTime, 1.5, Math.random() * 0.8 - 0.4, bus, true);
      noiseBurst({ dur: 0.1, gain: 0.8, f0: 1100, f1: 260, prio: true });
      tone({ dur: 0.13, gain: 0.55, f0: 140, f1: 62, prio: true });
      noiseBurst({ t: 0.03, dur: 0.5, gain: 0.07, type: 'highpass', f0: 3200, q: 0.5 });
      crackle(0.3, 0.06, 'crack'); crackle(0.22, 0.13, 'crack');
    },
    // één noot op de blokfluit. Een echte blokfluit is geen zuivere toon: een paar zachte boventonen, hoorbare adem,
    // een aanzet die van onder komt en een toonhoogte die wat zweeft. 'drop' laat de noot op het einde wegzakken.
    flute({ f, dur, delay = 0, gain = 0.045, drop = 1 }) {
      if (!running()) return;
      const s = ac.currentTime + Math.max(0, delay), e = s + dur;
      if (!fluteWave) fluteWave = ac.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, 0.1, 0.2, 0.03, 0.05, 0.012, 0.015]));
      const o = ac.createOscillator(); o.setPeriodicWave(fluteWave);
      if (!track(o, true)) return;
      o.frequency.setValueAtTime(f * 0.955, s); o.frequency.exponentialRampToValueAtTime(f, s + 0.045);
      for (let t = 0.13; t < dur - 0.08; t += 0.09) o.frequency.linearRampToValueAtTime(f * (1 + (Math.random() - 0.5) * 0.011), s + t);
      o.frequency.linearRampToValueAtTime(f * (drop < 1 ? drop : 0.988), e);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(gain, s + 0.04); g.gain.linearRampToValueAtTime(gain * 0.8, e - 0.06); g.gain.linearRampToValueAtTime(0.0001, e);
      o.connect(g); g.connect(fx); o.start(s); o.stop(e + 0.03);
      // adem rond de toon
      const b = ac.createBufferSource(); b.buffer = noise; b.loop = true;
      if (!track(b, true)) return;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 1.9; bp.Q.value = 0.9;
      const bg = ac.createGain();
      bg.gain.setValueAtTime(0.0001, s); bg.gain.linearRampToValueAtTime(gain * 0.75, s + 0.02); bg.gain.linearRampToValueAtTime(gain * 0.2, s + 0.08); bg.gain.linearRampToValueAtTime(0.0001, e);
      b.connect(bp); bp.connect(bg); bg.connect(fx); b.start(s, Math.random()); b.stop(e + 0.03);
    },
    // knalconfetti uit een cadeau
    popper() {
      if (!running()) return;
      noiseBurst({ dur: 0.08, gain: 0.6, type: 'highpass', f0: 1800, prio: true });
      noiseBurst({ dur: 0.12, gain: 0.4, type: 'bandpass', f0: 450, q: 1.5, prio: true });
      noiseBurst({ t: 0.05, dur: 0.6, gain: 0.12, type: 'bandpass', f0: 4000, f1: 2500, q: 0.7 });
    },
    // kleine steekvlam (marshmallow die vuur vat, vet dat in het vuur druipt)
    flick() { if (running()) noiseBurst({ dur: 0.5, gain: 0.18, type: 'bandpass', f0: 280, f1: 1100, q: 0.6 }); },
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
      noiseBurst({ dur: 0.16, gain: 0.45, type: 'bandpass', f0: 380, q: 2, prio: true });
      crackle(0.6, 0, 'pop');
      crackles(4, 0.25, 0.03, 0.55);
    },
    splash() { if (running()) noiseBurst({ dur: 0.8, gain: 0.55, type: 'bandpass', f0: 1200, f1: 400, q: 0.5, prio: true }); },
    wind() { /* het geruis volgt het vuur via update() */ },
    update(dt, level, wind = 0) {
      if (!running()) return;
      const t = ac.currentTime;
      blowGain.gain.setTargetAtTime(0.45 * Math.min(1, wind), t, 0.08);
      crackBed.gain.setTargetAtTime(0.08 + 0.8 * level, t, 0.6);
      crackBed2.gain.setTargetAtTime(0.5 * Math.max(0, level - 0.3), t, 0.6);
      // af en toe een losse, iets luidere knetter of knal, op een willekeurige plek: zo herken je de lussen niet
      const rate = 0.3 + 2.2 * level;
      nextCrackle -= dt;
      while (nextCrackle <= 0) {
        crackle(0.2 + Math.random() * 0.4 * (0.3 + level));
        nextCrackle += -Math.log(1 - Math.random()) / rate;
      }
    },
  };
}
