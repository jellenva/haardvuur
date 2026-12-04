// Procedurele texturen: alles wordt bij het opstarten getekend, er zijn geen afbeeldingen nodig.
import * as THREE from '../lib/three/three.module.js';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, repeat = null, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// Hoogtekaart (grijswaarden) → normal map
function normalFromHeight(hc, strength, wrap) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h), og = out.getContext('2d'), img = og.createImageData(w, h), d = img.data;
  const H = (x, y) => {
    if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1); }
    return src[(y * w + x) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      d[i] = (-dx / len * 0.5 + 0.5) * 255; d[i + 1] = (dy / len * 0.5 + 0.5) * 255; d[i + 2] = (1 / len * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  return out;
}

function speckle(g, w, h, n, alpha, light) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = (light ? 'rgba(255,240,220,' : 'rgba(0,0,0,') + (Math.random() * alpha).toFixed(3) + ')';
    g.fillRect(Math.random() * w, Math.random() * h, rand(1, 3), rand(1, 3));
  }
}

// ---------------------------------------------------------------- tegelbare ruis voor de shaders
export function noiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const channels = [[4, 8, 16, 32], [6, 12, 24, 48], [8, 16, 32, 64], [2, 4, 8, 16]];
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(size * size);
    let amp = 1, total = 0;
    for (const f of channels[ch]) {
      const grid = new Float32Array(f * f).map(() => Math.random());
      const cell = size / f;
      for (let y = 0; y < size; y++) {
        const gy = y / cell, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * (3 - 2 * ty);
        const r0 = (y0 % f) * f, r1 = ((y0 + 1) % f) * f;
        for (let x = 0; x < size; x++) {
          const gx = x / cell, x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * (3 - 2 * tx);
          const c0 = x0 % f, c1 = (x0 + 1) % f;
          const a = grid[r0 + c0] + (grid[r0 + c1] - grid[r0 + c0]) * sx;
          const b = grid[r1 + c0] + (grid[r1 + c1] - grid[r1 + c0]) * sx;
          acc[y * size + x] += (a + (b - a) * sy) * amp;
        }
      }
      total += amp; amp *= 0.5;
    }
    for (let i = 0; i < size * size; i++) data[i * 4 + ch] = clamp(((acc[i] / total) - 0.5) * 1.8 + 0.5, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function glowTexture() {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return toTexture(c, { srgb: false });
}

// ---------------------------------------------------------------- bakstenen (schoorsteen)
export function bricks({ w = 1024, h = 576, cols = 8, rows = 12, l0 = 20, l1 = 33, soot = false, mortar = '#2a1f1a' } = {}) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const hc = makeCanvas(w, h), hg = hc.getContext('2d');
  const bw = w / cols, bh = h / rows, m = Math.max(3, Math.round(bh * 0.12));
  g.fillStyle = mortar; g.fillRect(0, 0, w, h);
  hg.fillStyle = '#383838'; hg.fillRect(0, 0, w, h);
  speckle(g, w, h, w * h / 60, 0.25, false); speckle(g, w, h, w * h / 120, 0.08, true);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw / 2;
    for (let k = -1; k < cols + 1; k++) {
      const x = k * bw + off + m / 2, y = r * bh + m / 2, ww = bw - m, hh = bh - m;
      const hue = rand(6, 20), sat = rand(30, 50), lig = rand(l0, l1);
      g.fillStyle = `hsl(${hue},${sat}%,${lig}%)`; g.fillRect(x, y, ww, hh);
      // vlekken en textuur in de steen
      for (let s = 0; s < ww * hh / 30; s++) {
        g.fillStyle = `hsla(${hue + rand(-6, 6)},${sat}%,${lig + rand(-9, 7)}%,${rand(0.2, 0.6).toFixed(2)})`;
        g.fillRect(x + Math.random() * ww, y + Math.random() * hh, rand(1, 4), rand(1, 3));
      }
      const gr = g.createLinearGradient(0, y, 0, y + hh);
      gr.addColorStop(0, 'rgba(255,230,200,0.08)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      // hoogte: steen hoog, randen afgeschuind
      hg.fillStyle = '#c8c8c8'; hg.fillRect(x, y, ww, hh);
      hg.fillStyle = '#e0e0e0'; hg.fillRect(x + 2, y + 2, ww - 4, hh - 4);
      for (let s = 0; s < ww * hh / 40; s++) {
        const v = Math.round(rand(170, 235)); hg.fillStyle = `rgb(${v},${v},${v})`;
        hg.fillRect(x + 2 + Math.random() * (ww - 4), y + 2 + Math.random() * (hh - 4), rand(1, 4), rand(1, 3));
      }
    }
  }
  if (soot) {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(0,0,0,0.92)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, w * h / 80, 0.3, false);
  }
  return { map: c, normal: normalFromHeight(hc, 3.5, true) };
}

// ---------------------------------------------------------------- natuursteen (haardplaat)
export function stone(w = 1024, h = 256) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#5d564f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 25; i++) {
    const v = rand(-22, 22);
    g.fillStyle = `rgba(${v > 0 ? '255,245,230' : '0,0,0'},${(Math.abs(v) / 120).toFixed(3)})`;
    g.fillRect(Math.random() * w, Math.random() * h, rand(1, 5), rand(1, 4));
  }
  g.strokeStyle = 'rgba(20,16,14,0.7)'; g.lineWidth = 3;
  for (let x = w / 3; x < w; x += w / 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  return toTexture(c);
}

// ---------------------------------------------------------------- planken (vloer) en balk
export function planks(size = 1024, cols = 14) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const hc = makeCanvas(size, size), hg = hc.getContext('2d');
  hg.fillStyle = '#d0d0d0'; hg.fillRect(0, 0, size, size);
  const pw = size / cols;
  for (let i = 0; i < cols; i++) {
    let y = -Math.random() * size;
    while (y < size) {
      const len = rand(size * 0.35, size * 0.9);
      const lig = rand(14, 22), hue = rand(20, 30);
      g.fillStyle = `hsl(${hue},45%,${lig}%)`; g.fillRect(i * pw, y, pw, len);
      for (let s = 0; s < 26; s++) {
        g.strokeStyle = `hsla(${hue},50%,${lig + rand(-7, 6)}%,0.5)`; g.lineWidth = rand(0.6, 2);
        const x = i * pw + rand(2, pw - 2); g.beginPath(); g.moveTo(x, y);
        g.bezierCurveTo(x + rand(-4, 4), y + len * 0.3, x + rand(-4, 4), y + len * 0.7, x + rand(-3, 3), y + len); g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(i * pw, y, pw, 2);
      hg.fillStyle = '#404040'; hg.fillRect(i * pw, y, pw, 2);
      y += len;
    }
    g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(i * pw, 0, 2, size);
    hg.fillStyle = '#303030'; hg.fillRect(i * pw, 0, 2, size);
  }
  return { map: c, normal: normalFromHeight(hc, 2, true) };
}

export function woodBeam(w = 1024, h = 128, base = [24, 42, 20]) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = `hsl(${base[0]},${base[1]}%,${base[2]}%)`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    let y = Math.random() * h;
    g.strokeStyle = `hsla(${base[0]},${base[1]}%,${base[2] + rand(-8, 7)}%,0.55)`; g.lineWidth = rand(0.6, 2.4);
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) { y += rand(-1.2, 1.2); g.lineTo(x, y); }
    g.stroke();
  }
  speckle(g, w, h, 900, 0.18, false);
  return toTexture(c);
}

export function plaster(size = 512) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  g.fillStyle = '#3a2b22'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size / 6; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5 ? `rgba(255,235,210,${(Math.random() * 0.05).toFixed(3)})` : `rgba(0,0,0,${(Math.random() * 0.08).toFixed(3)})`;
    g.fillRect(Math.random() * size, Math.random() * size, rand(1, 4), rand(1, 4));
  }
  return toTexture(c, { repeat: [6, 3] });
}

export function rug(size = 512) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), m = size / 2;
  const rings = [[1, '#5a1712'], [0.94, '#8a5a24'], [0.9, '#3a0d0b'], [0.86, '#6a1a14'], [0.62, '#8a5a24'], [0.59, '#4a1210'], [0.3, '#7a4a20'], [0.27, '#5a1712']];
  for (const [r, col] of rings) { g.fillStyle = col; g.beginPath(); g.arc(m, m, r * m, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(200,150,80,0.35)'; g.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    g.beginPath(); g.arc(m + Math.cos(a) * m * 0.74, m + Math.sin(a) * m * 0.74, m * 0.06, 0, Math.PI * 2); g.stroke();
  }
  speckle(g, size, size, 9000, 0.2, false); speckle(g, size, size, 4000, 0.06, true);
  return toTexture(c);
}

// ---------------------------------------------------------------- hout: schors, kopse kant, gloeiende scheuren
export function bark(birch = false) {
  const w = 256, h = 512;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const hc = makeCanvas(w, h), hg = hc.getContext('2d');
  if (birch) {
    g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, w, h);
    hg.fillStyle = '#c0c0c0'; hg.fillRect(0, 0, w, h);
    speckle(g, w, h, 6000, 0.08, false);
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * w, y = Math.random() * h, l = rand(6, 40), t = rand(1.5, 4);
      g.fillStyle = `rgba(30,25,20,${rand(0.5, 0.9).toFixed(2)})`; g.fillRect(x, y, l, t);
      hg.fillStyle = '#606060'; hg.fillRect(x, y, l, t);
      if (x + l > w) { g.fillRect(x - w, y, l, t); hg.fillRect(x - w, y, l, t); }
    }
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      g.fillStyle = 'rgba(40,32,26,0.85)'; g.beginPath(); g.ellipse(x, y, rand(8, 18), rand(4, 8), 0, 0, Math.PI * 2); g.fill();
    }
  } else {
    g.fillStyle = '#4a3020'; g.fillRect(0, 0, w, h);
    hg.fillStyle = '#909090'; hg.fillRect(0, 0, w, h);
    // schorsplaten met diepe groeven in de lengte
    for (let i = 0; i < 26; i++) {
      let x = Math.random() * w;
      const lw = rand(2, 6);
      for (const [ctx, col] of [[g, `rgba(18,10,5,${rand(0.6, 0.9).toFixed(2)})`], [hg, '#202020']]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); let xx = x; ctx.moveTo(xx, 0);
        for (let y = 0; y <= h; y += 24) { xx += rand(-5, 5); ctx.lineTo(xx, y); }
        ctx.stroke();
      }
    }
    for (let i = 0; i < 400; i++) {
      const x = Math.random() * w, y = Math.random() * h, l = rand(8, 40);
      g.fillStyle = `hsla(${rand(18, 30)},${rand(25, 45)}%,${rand(18, 34)}%,0.55)`; g.fillRect(x, y, rand(3, 9), l);
    }
    for (let i = 0; i < 300; i++) {
      const v = Math.round(rand(140, 240)); hg.fillStyle = `rgb(${v},${v},${v})`;
      hg.fillRect(Math.random() * w, Math.random() * h, rand(3, 9), rand(8, 40));
    }
    speckle(g, w, h, 5000, 0.2, false);
  }
  return { map: toTexture(c), normal: toTexture(normalFromHeight(hc, birch ? 2 : 5, true), { srgb: false }) };
}

// kopse kant met jaarringen; kleuren per houtsoort
export function endGrain(birch = false, inner, outer, barkCol) {
  const s = 512, c = makeCanvas(s, s), g = c.getContext('2d'), m = s / 2;
  inner = inner || (birch ? '#f0dcb4' : '#e6c08a'); outer = outer || (birch ? '#cfaa74' : '#a8743c');
  g.fillStyle = barkCol || (birch ? '#5a4c40' : '#3a2414'); g.fillRect(0, 0, s, s);
  const gr = g.createRadialGradient(m - 20, m - 20, 0, m, m, m * 0.9);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.beginPath(); g.arc(m, m, m * 0.9, 0, Math.PI * 2); g.fill();
  // jaarringen: onregelmatig, dichter naar buiten, met zaagsporen
  let r = 4;
  while (r < m * 0.88) {
    g.strokeStyle = `rgba(90,55,25,${rand(0.2, 0.5).toFixed(2)})`; g.lineWidth = rand(0.8, 2.6);
    g.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.08) {
      const rr = r * (1 + Math.sin(a * 3 + r * 0.1) * 0.025 + Math.sin(a * 7) * 0.012);
      const x = m + Math.cos(a) * rr, y = m + Math.sin(a) * rr;
      a === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
    r += rand(4, 12) * (1 - r / m * 0.5);
  }
  g.globalAlpha = 0.12;
  for (let i = 0; i < 120; i++) { g.strokeStyle = Math.random() < 0.5 ? '#fff' : '#000'; g.lineWidth = rand(0.5, 2); const y = Math.random() * s; g.beginPath(); g.moveTo(0, y); g.lineTo(s, y + rand(-8, 8)); g.stroke(); }
  g.globalAlpha = 1;
  speckle(g, s, s, 6000, 0.12, false);
  g.strokeStyle = 'rgba(40,22,8,0.75)'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = Math.random() * Math.PI * 2; g.beginPath(); g.moveTo(m, m);
    let x = m, y = m;
    for (let k = 1; k <= 6; k++) { const rr = m * rand(0.4, 0.85) * k / 6; x = m + Math.cos(a + rand(-0.05, 0.05)) * rr; y = m + Math.sin(a + rand(-0.05, 0.05)) * rr; g.lineTo(x, y); }
    g.stroke();
  }
  return toTexture(c);
}

// Gloeiende scheuren in verkoold hout: randen van Voronoi-cellen ("krokodillenhuid"), horizontaal tegelbaar.
export function cracks(w = 256, h = 512, density = 1) {
  const cell = Math.round(40 / density), cx = Math.ceil(w / cell), cy = Math.ceil(h / cell);
  const pts = [];
  for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    // cellen langer in de lengte van het blok (v-richting)
    pts.push([(i + 0.15 + Math.random() * 0.7) * cell, (j + 0.15 + Math.random() * 0.7) * cell, 0.6 + Math.random() * 0.8]);
  }
  const c = makeCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    const gy = Math.floor(y / cell);
    for (let x = 0; x < w; x++) {
      const gx = Math.floor(x / cell);
      let d1 = 1e9, d2 = 1e9, s1 = 1;
      for (let oy = -1; oy <= 1; oy++) {
        const jy = gy + oy; if (jy < 0 || jy >= cy) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const ix = ((gx + ox) % cx + cx) % cx, wrapX = (gx + ox < 0) ? -w : (gx + ox >= cx ? w : 0);
          const p = pts[jy * cx + ix];
          const dx = (p[0] + wrapX - x), dy = (p[1] - y) * 0.55;
          const dd = Math.sqrt(dx * dx + dy * dy);
          if (dd < d1) { d2 = d1; d1 = dd; s1 = p[2]; } else if (dd < d2) d2 = dd;
        }
      }
      const edge = d2 - d1;
      const core = Math.max(0, 1 - edge / 1.6), halo = Math.max(0, 1 - edge / 6);
      const inner = 0.08 * s1 * Math.max(0, 1 - d1 / (cell * 0.6));   // zwak gloeiend binnenin
      const i4 = (y * w + x) * 4;
      d[i4] = Math.min(255, (core * 1.0 + halo * 0.55 + inner) * 255);
      d[i4 + 1] = Math.min(255, (core * 0.72 + halo * 0.16 + inner * 0.3) * 255);
      d[i4 + 2] = Math.min(255, (core * 0.32 + halo * 0.02) * 255);
      d[i4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = toTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- overige objecten
export function tread() {
  const w = 1024, h = 128;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const hc = makeCanvas(w, h), hg = hc.getContext('2d');
  g.fillStyle = '#151414'; g.fillRect(0, 0, w, h);
  hg.fillStyle = '#d0d0d0'; hg.fillRect(0, 0, w, h);
  // zijwanden glad, loopvlak in het midden met groeven
  hg.fillStyle = '#909090'; hg.fillRect(0, 0, w, h * 0.28); hg.fillRect(0, h * 0.72, w, h * 0.28);
  for (let x = 0; x < w; x += 32) {
    hg.fillStyle = '#202020';
    hg.save(); hg.translate(x, h / 2); hg.rotate(0.5);
    hg.fillRect(-4, -h * 0.24, 8, h * 0.2); hg.restore();
    hg.save(); hg.translate(x + 16, h / 2); hg.rotate(-0.5);
    hg.fillRect(-4, h * 0.04, 8, h * 0.2); hg.restore();
  }
  hg.fillStyle = '#303030'; hg.fillRect(0, h * 0.47, w, h * 0.06);
  speckle(g, w, h, 6000, 0.15, true);
  return { map: toTexture(c), normal: toTexture(normalFromHeight(hc, 6, true), { srgb: false }) };
}

export function paint(color = '#a3170f') {
  const s = 256, c = makeCanvas(s, s), g = c.getContext('2d');
  const hc = makeCanvas(s, s), hg = hc.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, s, s);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, s, s);
  // klassieke X-ribbels van een jerrycan
  hg.strokeStyle = '#f0f0f0'; hg.lineWidth = 14; hg.lineCap = 'round';
  hg.beginPath(); hg.moveTo(30, 30); hg.lineTo(s - 30, s - 30); hg.moveTo(s - 30, 30); hg.lineTo(30, s - 30); hg.stroke();
  hg.strokeStyle = '#c0c0c0'; hg.lineWidth = 10; hg.strokeRect(14, 14, s - 28, s - 28);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(40,20,15,${rand(0.2, 0.6).toFixed(2)})`; g.lineWidth = rand(0.5, 1.5);
    const x = Math.random() * s, y = Math.random() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-14, 14), y + rand(-6, 6)); g.stroke();
  }
  speckle(g, s, s, 1500, 0.12, false);
  return { map: toTexture(c), normal: toTexture(normalFromHeight(hc, 4, false), { srgb: false }) };
}

export function needles() {
  const s = 256, c = makeCanvas(s, s), g = c.getContext('2d');
  g.fillStyle = '#16301c'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * s, y = Math.random() * s, a = rand(-0.9, 0.9) + Math.PI / 2, l = rand(6, 14);
    g.strokeStyle = `hsl(${rand(110, 150)},${rand(30, 55)}%,${rand(12, 30)}%)`; g.lineWidth = rand(0.8, 1.6);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return toTexture(c, { repeat: [3, 2] });
}

export function stripes() {
  const c = makeCanvas(64, 256), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2ede4' : '#c4161c'; g.fillRect(0, i * 32, 64, 32); }
  g.fillStyle = '#1d3f8f'; g.fillRect(0, 112, 64, 32);
  return toTexture(c);
}

export function pineScales() {
  const s = 256, c = makeCanvas(s, s), g = c.getContext('2d');
  g.fillStyle = '#2e1b0d'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s + 16; y += 16) {
    for (let x = (y / 16) % 2 ? 0 : 12; x < s + 24; x += 24) {
      g.fillStyle = `hsl(${rand(20, 30)},${rand(40, 55)}%,${rand(20, 32)}%)`;
      g.beginPath(); g.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1a0e06'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(220,180,130,0.35)'; g.fillRect(x - 3, y + 3, 6, 2);
    }
  }
  return toTexture(c);
}

export function emberBed() {
  const w = 512, h = 128, c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = rand(2, 9);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,${Math.round(rand(80, 170))},30,${rand(0.4, 1).toFixed(2)})`); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // randen vervagen
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.7, 'rgba(0,0,0,0.8)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, w, h);
  return toTexture(c);
}

// gekloofd hout: licht, met nerven in de lengte (v)
export function splitWood() {
  const w = 256, h = 512, c = makeCanvas(w, h), g = c.getContext('2d');
  const hc = makeCanvas(w, h), hg = hc.getContext('2d');
  g.fillStyle = '#b48a5a'; g.fillRect(0, 0, w, h);
  hg.fillStyle = '#909090'; hg.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    let x = Math.random() * w; const lw = rand(0.6, 3), dark = Math.random() < 0.5;
    g.strokeStyle = dark ? `rgba(90,55,25,${rand(0.2, 0.55).toFixed(2)})` : `rgba(230,200,150,${rand(0.15, 0.4).toFixed(2)})`;
    hg.strokeStyle = dark ? '#606060' : '#b8b8b8';
    g.lineWidth = hg.lineWidth = lw;
    g.beginPath(); hg.beginPath(); g.moveTo(x, 0); hg.moveTo(x, 0);
    for (let y = 0; y <= h; y += 16) { x += rand(-1.5, 1.5); g.lineTo(x, y); hg.lineTo(x, y); }
    g.stroke(); hg.stroke();
  }
  // splinters en scheuren
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * w, y = Math.random() * h, l = rand(20, 90);
    g.strokeStyle = 'rgba(40,22,8,0.7)'; g.lineWidth = rand(1, 2.5); hg.strokeStyle = '#202020'; hg.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-4, 4), y + l); g.stroke();
    hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x + rand(-4, 4), y + l); hg.stroke();
  }
  speckle(g, w, h, 3000, 0.1, false);
  return { map: toTexture(c), normal: toTexture(normalFromHeight(hc, 4, true), { srgb: false }) };
}

export function ashTexture() {
  const s = 512, c = makeCanvas(s, s / 2), g = c.getContext('2d');
  g.fillStyle = '#3a3633'; g.fillRect(0, 0, s, s / 2);
  for (let i = 0; i < 20000; i++) {
    const v = Math.round(rand(30, 140));
    g.fillStyle = `rgba(${v},${v - 3},${v - 6},${rand(0.2, 0.7).toFixed(2)})`;
    g.fillRect(Math.random() * s, Math.random() * s / 2, rand(1, 3), rand(1, 3));
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(10,8,6,${rand(0.4, 0.8).toFixed(2)})`;
    g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s / 2, rand(3, 12), rand(2, 6), rand(0, 3), 0, Math.PI * 2); g.fill();
  }
  return toTexture(c);
}

export function paper(text) {
  const w = 256, h = 256, c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#d9c9a6'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 4000, 0.08, false);
  for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(120,100,70,${rand(0.05, 0.2).toFixed(2)})`; g.beginPath(); g.moveTo(0, Math.random() * h); g.lineTo(w, Math.random() * h); g.stroke(); }
  if (text) {
    g.fillStyle = '#7a2a18'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center';
    g.fillText(text, w / 2, h / 2 + 18);
    g.strokeStyle = '#7a2a18'; g.lineWidth = 4; g.strokeRect(24, 70, w - 48, 116);
  }
  return toTexture(c);
}

export function corrugated() {
  const w = 512, h = 256, c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#9a9890'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const v = Math.round(rand(110, 190)); g.fillStyle = `rgba(${v},${v},${v - 8},${rand(0.1, 0.4).toFixed(2)})`;
    g.fillRect(Math.random() * w, Math.random() * h, rand(1, 3), rand(1, 2));
  }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(70,80,50,${rand(0.08, 0.25).toFixed(2)})`;
    g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rand(10, 50), rand(6, 30), 0, 0, Math.PI * 2); g.fill();
  }
  return toTexture(c);
}

export function label(bg, fg, text, sub) {
  const w = 512, h = 256, c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = 'bold 76px Arial, sans-serif'; g.textAlign = 'center';
  g.fillText(text, w / 2, h / 2 + 20);
  if (sub) { g.font = 'bold 28px Arial, sans-serif'; g.fillText(sub, w / 2, h / 2 + 66); }
  speckle(g, w, h, 1500, 0.15, false);
  return toTexture(c);
}

export function zinc() {
  const s = 256, c = makeCanvas(s, s), g = c.getContext('2d');
  g.fillStyle = '#8f9496'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,45,48'},${rand(0.03, 0.12).toFixed(2)})`;
    g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, rand(4, 20), rand(3, 12), rand(0, 3), 0, Math.PI * 2); g.fill();
  }
  return toTexture(c);
}

export { toTexture, normalFromHeight, rand, clamp };
