/* Haardvuur – het tv-scherm: open haard, vuur, hout dat binnenvliegt. */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const params = new URLSearchParams(location.search);

  // Iemand opent de tv-pagina op een telefoon? Dan naar het code-invoerscherm.
  // Enkel op basis van de user agent: smart-tv's melden soms een klein scherm of een "grove" aanwijzer.
  const ua = navigator.userAgent || '';
  const isTV = /SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|AFT|CrKey|GoogleTV|Android TV|AppleTV|\bTV\b/i.test(ua);
  const isPhone = /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(ua);
  if (!params.has('tv') && isPhone && !isTV) {
    location.replace('/join');
    return;
  }

  // ---------------------------------------------------------------- scène
  const SW = 1280, SH = 720;          // ontwerpmaten ("stage")
  const FLOOR = 628, GRATE_Y = 551;
  const FIRE_X = 640, FIRE_Y = 480;
  const CANDLES = [{ x: 296, h: 46, w: 14 }, { x: 318, h: 32, w: 15 }, { x: 340, h: 22, w: 16 }];
  const MARGIN = 10;                  // rand rond de achtergrond voor de OLED-verschuiving
  const HD = params.get('q') === 'hd';

  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d', { alpha: false });
  let W = SW, H = SH, S = 1, OX = 0, OY = 0, bg = null;

  function resize() {
    H = HD ? 1080 : 720;
    W = Math.round(H * clamp(innerWidth / Math.max(1, innerHeight), 0.5, 3));
    canvas.width = W; canvas.height = H;
    S = Math.min(H / SH, W / SW);
    OX = (W - SW * S) / 2; OY = (H - SH * S) / 2;
    const zoom = parseFloat(params.get('zoom')) || 1;   // ?zoom=2: inzoomen op het vuur (handig bij testen)
    if (zoom > 1) { S *= zoom; OX = W / 2 - FIRE_X * S; OY = H / 2 - (FIRE_Y - 10) * S; }
    bg = buildStatic();
  }

  function openingPath(g, fresh) {
    if (fresh !== false) g.beginPath();
    g.moveTo(410, 600); g.lineTo(410, 310); g.quadraticCurveTo(640, 226, 870, 310); g.lineTo(870, 600); g.closePath();
  }

  function brickColor(l0, l1) {
    return 'hsl(' + rand(8, 20).toFixed(0) + ',' + rand(32, 50).toFixed(0) + '%,' + rand(l0, l1).toFixed(0) + '%)';
  }

  function grainCircle(g, x, y, r) {
    g.fillStyle = '#3a2414'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    const eg = g.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    eg.addColorStop(0, '#e2bd86'); eg.addColorStop(1, '#a8763f');
    g.fillStyle = eg; g.beginPath(); g.arc(x, y, r * 0.84, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(110,70,30,0.45)'; g.lineWidth = 1;
    for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(x, y, r * 0.84 * k / 4, 0, TAU); g.stroke(); }
  }

  // Alles wat niet beweegt, één keer tekenen.
  function buildStatic() {
    const c = document.createElement('canvas');
    c.width = W + MARGIN * 2; c.height = H + MARGIN * 2;
    const g = c.getContext('2d');
    g.setTransform(S, 0, 0, S, OX + MARGIN, OY + MARGIN);
    const L = (-MARGIN - OX) / S - 2, R = (W + MARGIN - OX) / S + 2;
    const T = (-MARGIN - OY) / S - 2, B = (H + MARGIN - OY) / S + 2;
    let gr;

    // muur
    gr = g.createLinearGradient(0, T, 0, FLOOR);
    gr.addColorStop(0, '#2c1c14'); gr.addColorStop(1, '#1f130c');
    g.fillStyle = gr; g.fillRect(L, T, R - L, FLOOR - T);
    g.fillStyle = 'rgba(255,214,170,0.025)';
    for (let x = Math.floor(L / 34) * 34; x < R; x += 34) g.fillRect(x, T, 13, FLOOR - T);

    // spiegel boven de schouw
    g.fillStyle = '#6e5228'; g.fillRect(528, -40, 224, 132);
    gr = g.createLinearGradient(528, 0, 752, 0);
    gr.addColorStop(0, '#9c7a3c'); gr.addColorStop(0.5, '#c9a35a'); gr.addColorStop(1, '#7a5c2a');
    g.fillStyle = gr; g.fillRect(532, -36, 216, 124);
    gr = g.createLinearGradient(0, -30, 0, 80);
    gr.addColorStop(0, '#191311'); gr.addColorStop(1, '#2a201b');
    g.fillStyle = gr; g.fillRect(544, -24, 192, 100);
    g.fillStyle = 'rgba(255,235,210,0.05)';
    g.beginPath(); g.moveTo(600, -24); g.lineTo(650, -24); g.lineTo(590, 76); g.lineTo(540, 76); g.closePath(); g.fill();

    // plint
    g.fillStyle = '#26170f'; g.fillRect(L, FLOOR - 16, R - L, 16);
    g.fillStyle = 'rgba(255,200,150,0.07)'; g.fillRect(L, FLOOR - 16, R - L, 2);

    // houten vloer in perspectief
    gr = g.createLinearGradient(0, FLOOR, 0, B);
    gr.addColorStop(0, '#2a190e'); gr.addColorStop(1, '#3c2615');
    g.fillStyle = gr; g.fillRect(L, FLOOR, R - L, B - FLOOR);
    const VPY = 300, xAt = (i, y) => 640 + i * 42 * (y - VPY) / (FLOOR - VPY);
    for (let i = -40; i < 40; i++) {
      g.fillStyle = 'rgba(255,200,150,' + (Math.random() * 0.035).toFixed(3) + ')';
      g.beginPath(); g.moveTo(xAt(i, FLOOR), FLOOR); g.lineTo(xAt(i + 1, FLOOR), FLOOR);
      g.lineTo(xAt(i + 1, B), B); g.lineTo(xAt(i, B), B); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1.2;
    for (let i = -40; i <= 40; i++) {
      g.beginPath(); g.moveTo(xAt(i, FLOOR), FLOOR); g.lineTo(xAt(i, B), B); g.stroke();
      for (let k = 0; k < 2; k++) {
        const y = FLOOR + Math.random() * (B - FLOOR);
        g.beginPath(); g.moveTo(xAt(i, y), y); g.lineTo(xAt(i + 1, y), y); g.stroke();
      }
    }

    // tapijt
    g.fillStyle = '#4c1612'; g.beginPath(); g.ellipse(640, 708, 390, 48, 0, 0, TAU); g.fill();
    g.strokeStyle = '#7c4b22'; g.lineWidth = 5; g.beginPath(); g.ellipse(640, 708, 370, 40, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#2c0b09'; g.lineWidth = 3; g.beginPath(); g.ellipse(640, 708, 340, 33, 0, 0, TAU); g.stroke();

    // bakstenen schoorsteen
    const SX0 = 300, SX1 = 980, SY0 = 150, SY1 = 600;
    g.save();
    g.beginPath(); g.rect(SX0, SY0, SX1 - SX0, SY1 - SY0); openingPath(g, false); g.clip('evenodd');
    g.fillStyle = '#1c1310'; g.fillRect(SX0, SY0, SX1 - SX0, SY1 - SY0);
    const bw = 44, bh = 16, mo = 3;
    for (let row = 0, y = SY0 + 1; y < SY1; row++, y += bh + mo) {
      for (let x = SX0 - (row % 2) * (bw + mo) / 2; x < SX1; x += bw + mo) {
        g.fillStyle = brickColor(19, 30); g.fillRect(x, y, bw, bh);
        g.fillStyle = 'rgba(255,220,190,0.07)'; g.fillRect(x, y, bw, 2);
        g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, y + bh - 3, bw, 3);
        for (let k = 0; k < 4; k++) {
          g.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.18).toFixed(2) + ')';
          g.fillRect(x + Math.random() * (bw - 2), y + Math.random() * (bh - 2), 2, 2);
        }
      }
    }
    // roet boven de opening
    g.save(); g.translate(640, 290); g.scale(1.7, 1);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 170);
    gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(-200, -200, 400, 400); g.restore();
    g.restore();

    // stenen boog + zijkanten van de opening
    g.strokeStyle = '#1c1310'; g.lineWidth = 38;
    g.beginPath(); g.moveTo(410, 293); g.quadraticCurveTo(640, 209, 870, 293); g.stroke();
    for (let i = 0; i <= 30; i++) {
      const s = i / 30, u = 1 - s;
      const bx = u * u * 410 + 2 * u * s * 640 + s * s * 870;
      const by = u * u * 310 + 2 * u * s * 226 + s * s * 310;
      const ang = Math.atan2(2 * u * (226 - 310) + 2 * s * (310 - 226), 2 * u * (640 - 410) + 2 * s * (870 - 640));
      g.save(); g.translate(bx, by); g.rotate(ang);
      g.fillStyle = brickColor(24, 34); g.fillRect(-7, -35, 14, 33);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-7, -14, 14, 12);
      g.restore();
    }
    for (let y = 312, k = 0; y < 598; y += 19, k++) {
      const w = k % 2 ? 26 : 38;
      g.fillStyle = brickColor(23, 33); g.fillRect(410 - w, y, w, 16); g.fillRect(870, y, w, 16);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(400, y, 10, 16); g.fillRect(870, y, 10, 16);
    }

    // schaduw onder de schouw + houten balk
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(SX0, 150, SX1 - SX0, 16);
    gr = g.createLinearGradient(0, 114, 0, 152);
    gr.addColorStop(0, '#6c4529'); gr.addColorStop(0.5, '#4b2e19'); gr.addColorStop(1, '#2f1d0e');
    g.fillStyle = gr; g.fillRect(262, 114, 756, 38);
    g.strokeStyle = 'rgba(20,10,4,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      let y = 118 + Math.random() * 30;
      g.beginPath(); g.moveTo(262, y);
      for (let x = 262; x <= 1018; x += 30) { y += (Math.random() - 0.5) * 2; g.lineTo(x, clamp(y, 116, 150)); }
      g.stroke();
    }
    gr = g.createLinearGradient(0, 104, 0, 116);
    gr.addColorStop(0, '#946440'); gr.addColorStop(1, '#5c3a20');
    g.fillStyle = gr; g.fillRect(252, 104, 776, 12);

    // haardplaat
    g.fillStyle = '#5b534b'; g.fillRect(268, 600, 744, 10);
    gr = g.createLinearGradient(0, 610, 0, 628);
    gr.addColorStop(0, '#47403a'); gr.addColorStop(1, '#2b2723');
    g.fillStyle = gr; g.fillRect(268, 610, 744, 18);
    g.fillStyle = 'rgba(255,230,200,0.09)'; g.fillRect(268, 600, 744, 1.5);
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    for (let x = 392; x < 1012; x += 124) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x, 628); g.stroke(); }

    // binnenkant van de haard
    g.save(); openingPath(g); g.clip();
    g.fillStyle = '#0a0503'; g.fillRect(400, 220, 480, 390);
    g.beginPath(); g.moveTo(478, 560); g.lineTo(478, 338); g.quadraticCurveTo(640, 282, 802, 338); g.lineTo(802, 560); g.closePath();
    g.fillStyle = '#26120c'; g.fill();
    g.save(); g.clip();
    for (let row = 0, y = 282; y < 562; row++, y += 14) {
      for (let x = 470 - (row % 2) * 16; x < 810; x += 32) { g.fillStyle = brickColor(9, 16); g.fillRect(x, y, 30, 12); }
    }
    gr = g.createLinearGradient(0, 282, 0, 560);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = gr; g.fillRect(470, 280, 340, 282);
    g.restore();
    for (const side of [-1, 1]) {
      const xo = side < 0 ? 410 : 870, xi = side < 0 ? 478 : 802;
      gr = g.createLinearGradient(xo, 0, xi, 0);
      gr.addColorStop(0, '#140a06'); gr.addColorStop(1, '#22100a');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(xo, 600); g.lineTo(xo, 310); g.lineTo(xi, 338); g.lineTo(xi, 560); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1;
      for (let k = 0; k < 13; k++) {
        const yo = 330 + k * 21, yi = 350 + k * 16;
        g.beginPath(); g.moveTo(xo, yo); g.lineTo(xi, yi); g.stroke();
      }
    }
    g.fillStyle = '#211915';
    g.beginPath(); g.moveTo(410, 600); g.lineTo(478, 560); g.lineTo(802, 560); g.lineTo(870, 600); g.closePath(); g.fill();
    for (let i = 0; i < 260; i++) {
      const y = rand(561, 600), half = lerp(162, 230, (y - 560) / 40);
      g.fillStyle = 'rgba(150,140,130,' + rand(0.05, 0.2).toFixed(2) + ')';
      g.fillRect(640 + rand(-half, half), y, rand(1, 3), 1.5);
    }
    g.restore();

    // kaarsen links op de schouw
    for (const cd of CANDLES) {
      gr = g.createLinearGradient(cd.x - cd.w / 2, 0, cd.x + cd.w / 2, 0);
      gr.addColorStop(0, '#bcae8e'); gr.addColorStop(0.45, '#efe5cf'); gr.addColorStop(1, '#a89978');
      g.fillStyle = gr; g.fillRect(cd.x - cd.w / 2, 104 - cd.h, cd.w, cd.h);
      g.fillStyle = '#f6eedc'; g.beginPath(); g.ellipse(cd.x, 104 - cd.h, cd.w / 2, 2.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#1b120c'; g.fillRect(cd.x - 0.6, 100 - cd.h, 1.2, 4);
    }
    // boeken + vaasje rechts
    g.fillStyle = '#5a2626'; g.fillRect(900, 94, 82, 10);
    g.fillStyle = '#283c48'; g.fillRect(906, 85, 72, 9);
    g.fillStyle = '#6a5a2c'; g.fillRect(902, 77, 76, 8);
    g.fillStyle = 'rgba(220,180,90,0.5)';
    g.fillRect(910, 98, 60, 1); g.fillRect(914, 89, 54, 1); g.fillRect(910, 80, 58, 1);
    g.fillStyle = '#35554a'; g.beginPath(); g.ellipse(866, 90, 11, 15, 0, 0, TAU); g.fill();
    g.fillRect(862, 70, 8, 8);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(859, 82, 3, 14);
    g.strokeStyle = '#4a3a28'; g.lineWidth = 1.5;
    const twigs = [[848, 30], [868, 18], [890, 34]];
    for (const [tx, ty] of twigs) {
      g.beginPath(); g.moveTo(866, 72); g.quadraticCurveTo((866 + tx) / 2 + 3, (72 + ty) / 2, tx, ty); g.stroke();
      g.fillStyle = '#3d5b34';
      for (let k = 1; k < 5; k++) {
        const f = k / 5;
        g.beginPath(); g.ellipse(lerp(866, tx, f) + 3, lerp(72, ty, f), 3, 1.6, 0.6, 0, TAU); g.fill();
      }
    }

    // haardgerei links
    g.fillStyle = '#141010'; g.beginPath(); g.ellipse(226, 626, 26, 6, 0, 0, TAU); g.fill();
    g.strokeStyle = '#1d1716'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(226, 624); g.lineTo(226, 470); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(226, 461, 8, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(210, 488); g.lineTo(242, 488); g.stroke();
    g.beginPath(); g.moveTo(212, 488); g.lineTo(207, 602); g.lineTo(214, 610); g.stroke();
    g.beginPath(); g.moveTo(240, 488); g.lineTo(244, 588); g.stroke();
    g.fillStyle = '#33251a'; g.fillRect(236, 588, 16, 26);
    g.strokeStyle = 'rgba(255,220,180,0.1)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(227.5, 620); g.lineTo(227.5, 472); g.stroke();

    // houtmand rechts
    g.save(); g.translate(1110, 0);
    for (const [x, y, r] of [[-36, 596, 17], [0, 588, 19], [34, 597, 16], [-14, 606, 15], [19, 608, 14]]) grainCircle(g, x, y, r);
    g.beginPath(); g.moveTo(-70, 612); g.lineTo(70, 612); g.lineTo(60, 688); g.lineTo(-60, 688); g.closePath();
    g.fillStyle = '#4a3018'; g.fill();
    g.save(); g.clip();
    for (let y = 612, r = 0; y < 690; y += 8, r++) {
      for (let x = -74 + (r % 2) * 10; x < 74; x += 20) {
        g.fillStyle = 'rgba(255,210,150,0.11)'; g.fillRect(x, y + 1, 12, 5);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 12, y + 1, 8, 5);
      }
    }
    gr = g.createLinearGradient(-70, 0, 70, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.4)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = gr; g.fillRect(-72, 610, 144, 80);
    g.restore();
    g.fillStyle = '#5c3b1f'; g.fillRect(-73, 606, 146, 8);
    g.fillStyle = 'rgba(255,220,170,0.12)'; g.fillRect(-73, 606, 146, 1.5);
    g.restore();

    return c;
  }

  // ---------------------------------------------------------------- sprites
  function makeGlow(r, g, b, size) {
    size = size || 64;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
    gr.addColorStop(0.35, 'rgba(' + r + ',' + g + ',' + b + ',0.55)');
    gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, size, size);
    return c;
  }
  const FLAME = [[255, 238, 175], [255, 196, 84], [255, 134, 36], [232, 72, 12], [150, 30, 6]].map((c) => makeGlow(c[0], c[1], c[2]));
  const SMOKE = makeGlow(46, 40, 36);

  // ---------------------------------------------------------------- hout
  const PAL = {
    oak:   { top: '#87593a', mid: '#5c3a21', bot: '#2b190c', dark: 'rgba(28,14,5,0.55)', light: 'rgba(180,140,100,0.16)', knot: '#3a2312', gIn: '#e9c58e', gOut: '#b9864e', ring: 'rgba(120,75,35,0.4)' },
    birch: { top: '#ebe5d9', mid: '#cfc6b5', bot: '#776e60', dark: 'rgba(30,25,20,0.75)', light: 'rgba(255,255,255,0.25)', knot: '#2a2420', gIn: '#f1ddb2', gOut: '#cfae78', ring: 'rgba(140,100,50,0.35)' },
    stick: { top: '#7f6c54', mid: '#5b4a36', bot: '#2e2419', dark: 'rgba(25,18,10,0.5)', light: 'rgba(200,180,150,0.15)', knot: '#3a2c1c', gIn: '#dcc49e', gOut: '#a88a5e', ring: 'rgba(110,80,40,0.3)' },
  };

  function cylData(len, th, birch) {
    const lines = [], knots = [], ash = [], cracks = [];
    if (birch) {
      for (let i = 0; i < len / 7; i++) {
        const x = rand(-0.5, 0.5) * len, y = rand(-0.45, 0.45) * th, l = rand(4, 16);
        lines.push({ pts: [[x, y], [x + l, y + rand(-1, 1)]], w: rand(1.2, 2.4), light: false });
      }
    } else {
      for (let i = 0; i < len / 13; i++) {
        let y = rand(-0.46, 0.46) * th; const pts = [];
        for (let x = -len / 2 - 4; x <= len / 2 + 16; x += 16) { y = clamp(y + rand(-1.3, 1.3), -th * 0.48, th * 0.48); pts.push([x, y]); }
        lines.push({ pts, w: rand(0.8, 2.3), light: Math.random() < 0.3 });
      }
    }
    const nk = Math.random() < 0.7 ? 1 + (Math.random() < 0.4 ? 1 : 0) : 0;
    for (let i = 0; i < nk; i++) knots.push({ x: rand(-0.35, 0.3) * len, y: rand(-0.22, 0.22) * th, r: rand(0.1, 0.17) * th });
    for (let i = 0; i < len / 8; i++) ash.push({ x: rand(-0.5, 0.5) * len, y: rand(-0.5, 0.5) * th, rx: rand(3, 10), ry: rand(1.5, 4.5), a: rand(0.08, 0.32) });
    // "krokodillenhuid": korte dwarse scheuren per band, verspringend, met onderbroken lengtescheuren
    const bands = th > 20 ? 3 : 1;
    for (let b = 0; b < bands; b++) {
      const y0 = -th / 2 + b * th / bands, y1 = y0 + th / bands;
      for (let x = -len / 2 + rand(0, 16); x < len / 2; x += rand(11, 24)) {
        if (Math.random() < 0.25) continue;
        cracks.push([[x + rand(-2, 2), y0 + rand(0, 2)], [x + rand(-3, 3), (y0 + y1) / 2], [x + rand(-3, 3), y1 - rand(0, 2)]]);
      }
      if (b > 0) {
        for (let x = -len / 2; x < len / 2;) {
          const l = rand(18, 60), pts = [];
          for (let k = 0; k <= 3; k++) pts.push([Math.min(len / 2, x + l * k / 3), y0 + rand(-1.5, 1.5)]);
          cracks.push(pts);
          x += l + rand(5, 16);
        }
      }
    }
    return { lines, knots, ash, cracks, rings: 3 + Math.floor(Math.random() * 4) };
  }

  function polyline(g, pts) {
    g.beginPath();
    for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]);
    g.stroke();
  }

  function cylPath(g, len, th) {
    const r = th / 2, cr = th * 0.26;
    g.beginPath();
    g.moveTo(-len / 2, -r); g.lineTo(len / 2, -r);
    g.ellipse(len / 2, 0, cr, r, 0, -Math.PI / 2, Math.PI / 2);
    g.lineTo(-len / 2, r);
    g.ellipse(-len / 2, 0, cr, r, 0, Math.PI / 2, Math.PI * 1.5);
    g.closePath();
  }

  // mode: bark (vers hout) | char (verkoold) | glow (gloeiende scheuren) | shade (silhouet)
  function drawCyl(g, len, th, mode, d, pal) {
    const r = th / 2, cr = th * 0.26, x1 = len / 2;
    g.save();
    cylPath(g, len, th);
    if (mode === 'shade') { g.fillStyle = '#000'; g.fill(); g.restore(); return; }
    if (mode === 'bark') {
      let gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, pal.top); gr.addColorStop(0.45, pal.mid); gr.addColorStop(1, pal.bot);
      g.fillStyle = gr; g.fill(); g.clip();
      g.lineCap = 'round';
      for (const l of d.lines) { g.strokeStyle = l.light ? pal.light : pal.dark; g.lineWidth = l.w; polyline(g, l.pts); }
      for (const k of d.knots) {
        g.fillStyle = pal.knot; g.beginPath(); g.ellipse(k.x, k.y, k.r * 1.5, k.r, 0, 0, TAU); g.fill();
        g.strokeStyle = pal.dark; g.lineWidth = 1.2; g.beginPath(); g.ellipse(k.x, k.y, k.r * 0.8, k.r * 0.5, 0, 0, TAU); g.stroke();
      }
      gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, 'rgba(255,225,190,0.16)'); gr.addColorStop(0.3, 'rgba(255,225,190,0)');
      gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = gr; g.fillRect(-len / 2 - cr, -r, len + cr * 2, th);
      // kopse kant met jaarringen
      g.fillStyle = pal.bot; g.beginPath(); g.ellipse(x1, 0, cr, r, 0, 0, TAU); g.fill();
      gr = g.createRadialGradient(x1 - cr * 0.2, -r * 0.15, 0, x1, 0, r);
      gr.addColorStop(0, pal.gIn); gr.addColorStop(1, pal.gOut);
      g.fillStyle = gr; g.beginPath(); g.ellipse(x1, 0, cr * 0.84, r * 0.86, 0, 0, TAU); g.fill();
      g.strokeStyle = pal.ring; g.lineWidth = 1;
      for (let i = 1; i <= d.rings; i++) {
        const f = i / (d.rings + 1);
        g.beginPath(); g.ellipse(x1, 0, cr * 0.84 * f, r * 0.86 * f, 0, 0, TAU); g.stroke();
      }
      g.strokeStyle = 'rgba(60,35,15,0.6)'; g.beginPath(); g.moveTo(x1, 0); g.lineTo(x1 + cr * 0.55, -r * 0.55); g.stroke();
    } else if (mode === 'char') {
      g.fillStyle = '#130b07'; g.fill(); g.clip();
      for (const a of d.ash) {
        g.fillStyle = 'rgba(165,155,145,' + a.a.toFixed(2) + ')';
        g.beginPath(); g.ellipse(a.x, a.y, a.rx, a.ry, 0, 0, TAU); g.fill();
      }
      g.strokeStyle = '#040201'; g.lineWidth = 1.6;
      for (const c of d.cracks) polyline(g, c);
      g.fillStyle = '#1b110c'; g.beginPath(); g.ellipse(x1, 0, cr * 0.86, r * 0.88, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(150,140,130,0.3)'; g.beginPath(); g.ellipse(x1, 0, cr * 0.5, r * 0.5, 0, 0, TAU); g.stroke();
    } else {
      g.clip();
      let gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, 'rgba(255,90,20,0)'); gr.addColorStop(0.55, 'rgba(255,90,20,0.06)'); gr.addColorStop(1, 'rgba(255,125,35,0.9)');
      g.fillStyle = gr; g.fillRect(-len / 2 - cr, -r, len + cr * 2, th);
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,80,10,0.35)'; g.lineWidth = 3.5;
      for (const c of d.cracks) polyline(g, c);
      g.strokeStyle = 'rgba(255,175,70,0.9)'; g.lineWidth = 1.2;
      for (const c of d.cracks) polyline(g, c);
      g.strokeStyle = 'rgba(255,120,30,0.85)'; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(x1, 0, cr * 0.86, r * 0.9, 0, 0, TAU); g.stroke();
    }
    g.restore();
  }

  function coneData() {
    const scales = [];
    for (let i = -6; i <= 6; i++) {
      for (let j = -5; j <= 5; j++) {
        const x = i * 5, y = j * 4.4 + (i % 2 ? 2.2 : 0);
        if ((x / 27) * (x / 27) + (y / 18) * (y / 18) < 1.08) {
          scales.push({ x, y, a: Math.atan2(y, 16) * 0.9, col: ['#7a4c26', '#6a4020', '#86562c'][Math.floor(Math.random() * 3)] });
        }
      }
    }
    return { scales };
  }

  function drawCone(g, mode, d) {
    g.save();
    if (mode === 'bark') {
      g.strokeStyle = '#4a2e16'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-26, 0); g.lineTo(-33, -3); g.stroke();
    }
    g.beginPath(); g.ellipse(0, 0, 27, 18, 0, 0, TAU);
    if (mode === 'shade') { g.fillStyle = '#000'; g.fill(); g.restore(); return; }
    if (mode === 'bark') { g.fillStyle = '#2e1b0d'; g.fill(); }
    if (mode === 'char') { g.fillStyle = '#0f0805'; g.fill(); }
    g.clip();
    for (const s of d.scales) {
      g.save(); g.translate(s.x, s.y); g.rotate(s.a);
      g.beginPath(); g.moveTo(-5, -3.6); g.quadraticCurveTo(6.5, -4.6, 6.5, 0); g.quadraticCurveTo(6.5, 4.6, -5, 3.6); g.closePath();
      if (mode === 'bark') {
        g.fillStyle = s.col; g.fill(); g.strokeStyle = '#22130a'; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(210,170,120,0.35)'; g.fillRect(3, -1, 3, 2);
      } else if (mode === 'char') {
        g.fillStyle = '#1a110c'; g.fill(); g.strokeStyle = '#050302'; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(175,165,155,0.4)'; g.fillRect(3, -1, 3, 2);
      } else {
        g.strokeStyle = 'rgba(255,140,40,0.9)'; g.lineWidth = 1.3; g.stroke();
      }
      g.restore();
    }
    g.restore();
  }

  const RES = 2; // sprites op dubbele resolutie: scherp tijdens het vliegen
  function buildWood(kind) {
    let len, th, w, h, draw;
    if (kind === 'log') {
      const birch = Math.random() < 0.25;
      len = rand(195, 235); th = rand(38, 48);
      const d = cylData(len, th, birch), pal = birch ? PAL.birch : PAL.oak;
      w = Math.ceil(len + th * 0.6 + 12); h = Math.ceil(th + 12);
      draw = (g, mode) => drawCyl(g, len, th, mode, d, pal);
    } else if (kind === 'sticks') {
      const sticks = [];
      const n = 5 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const sl = rand(150, 195), st = rand(7, 12);
        sticks.push({ l: sl, t: st, x: rand(-12, 12), y: rand(-12, 12), a: rand(-0.14, 0.14), d: cylData(sl, st, false) });
      }
      len = 190; th = 30; w = 232; h = 70;
      draw = (g, mode) => {
        for (const s of sticks) {
          g.save(); g.translate(s.x, s.y); g.rotate(s.a);
          drawCyl(g, s.l, s.t, mode, s.d, PAL.stick);
          g.restore();
        }
        if (mode === 'bark') {
          g.strokeStyle = '#c9a66b'; g.lineWidth = 3;
          for (const tx of [-22, 26]) { g.beginPath(); g.moveTo(tx - 2, -17); g.lineTo(tx + 2, 17); g.stroke(); }
        }
      };
    } else {
      const d = coneData();
      len = 62; th = 38; w = 84; h = 52;
      draw = (g, mode) => drawCone(g, mode, d);
    }
    const mk = (mode) => {
      const c = document.createElement('canvas'); c.width = w * RES; c.height = h * RES;
      const g = c.getContext('2d'); g.scale(RES, RES); g.translate(w / 2, h / 2);
      draw(g, mode); return c;
    };
    return { len, th, w, h, sBark: mk('bark'), sChar: mk('char'), sGlow: mk('glow'), sShade: mk('shade') };
  }

  const DEFS = {
    log:    { burn: 1 / 240, ignite: 4,   power: 1.0, flames: 80,  size: 1.0,  life: 1.0, sparks: 1.2, pops: 0,   ember: 0.25, burst: 40, spread: 85,  angle: 0.08, thud: 1.0 },
    sticks: { burn: 1 / 30, ignite: 0.8, power: 1.5, flames: 120, size: 0.85, life: 1.1, sparks: 3,   pops: 0.4, ember: 0.08, burst: 28, spread: 100, angle: 0.15, thud: 0.45 },
    cone:   { burn: 1 / 22, ignite: 1.2, power: 0.7, flames: 50,  size: 0.8,  life: 0.9, sparks: 4,   pops: 1.6, ember: 0.06, burst: 50, spread: 120, angle: 0.4,  thud: 0.35 },
  };

  let bornCounter = 0;
  function makeWood(kind) {
    const lg = Object.assign({
      kind, def: DEFS[kind], x: FIRE_X, y: 500, vy: 0, angle: 0,
      fuel: 1, heat: 0, flame: 0, char: 0, acc: 0, boost: 0, sx: 1, sy: 1,
      born: bornCounter++, rush: false, phase: Math.random() * TAU,
    }, buildWood(kind));
    lg.angle = rand(-lg.def.angle, lg.def.angle);
    return lg;
  }

  // ---------------------------------------------------------------- toestand
  const logs = [], flying = [], flames = [], sparks = [], smoke = [];
  let time = 0, intensity = 0.6, embers = 0.6, flash = 0, lightSmooth = 0.6, Lf = 0.6, fireLevel = 0.6;
  let shakeT = 0, Q = 1, emberAcc = 0, smokeAcc = 0;

  const restY = (lg) => GRATE_Y - (lg.th * lg.sy) / 2;

  function supportY(lg, x, others) {
    let y = restY(lg);
    const myLen = lg.len * lg.sx;
    for (const o of others) {
      if (o === lg) continue;
      const oLen = o.len * o.sx;
      const ov = Math.min(x + myLen / 2, o.x + oLen / 2) - Math.max(x - myLen / 2, o.x - oLen / 2);
      if (ov > Math.min(myLen, oLen) * 0.25) y = Math.min(y, o.y - o.th * o.sy * 0.42 - lg.th * lg.sy * 0.42);
    }
    return y;
  }

  // Zwaartekracht: als een onderste blok opbrandt, zakt de stapel.
  function settle(dt, snap) {
    const order = logs.slice().sort((a, b) => b.y - a.y);
    const done = [];
    for (const lg of order) {
      const target = supportY(lg, lg.x, done);
      if (snap || lg.y > target) { lg.y = target; lg.vy = 0; }
      else if (lg.y < target - 0.3) {
        lg.vy += 1300 * dt; lg.y += lg.vy * dt;
        if (lg.y >= target) {
          lg.y = target;
          if (lg.vy > 140) { burst(lg.x, lg.y + lg.th * 0.3, Math.round(lg.vy / 25), 0.6); audio.crackle(0.5); }
          lg.vy = 0;
        }
      }
      done.push(lg);
    }
  }

  function choosePlacement(lg, aim) {
    const others = logs.concat(flying.map((f) => f.lg));
    const aimX = FIRE_X + aim * lg.def.spread;
    let best = null;
    for (let k = 0; k <= 8; k++) {
      const x = FIRE_X + (k / 4 - 1) * lg.def.spread + rand(-8, 8);
      const y = supportY(lg, x, others);
      const score = Math.abs(x - aimX) * 0.6 + (restY(lg) - y) * 1.3 + Math.random() * 20;
      if (!best || score < best.score) best = { x, y, score };
    }
    return best;
  }

  // De getekende versie kent de nieuwe 3D-objecten niet: dichtstbijzijnde soort gebruiken.
  const FALLBACK = { tire: 'log', can: 'sticks', tree: 'sticks', rocket: 'cone', bat: 'log', bag: 'sticks', plastic: 'sticks',
    paint: 'cone', asbestos: 'log', dynamite: 'sticks', gas: 'cone',
    oak: 'log', beech: 'log', birch: 'log', pine: 'log', ash: 'log', cherry: 'log', pallet: 'log',
    roll: 'sticks', corn: 'cone', gift: 'log', flute: 'sticks', chestnut: 'cone' };   // ijsblok, marshmallow en worstje: niets
  function throwWood(kind, aim, power, spin) {
    if (!DEFS[kind]) kind = FALLBACK[kind];
    if (!DEFS[kind]) return;
    aim = clamp(+aim || 0, -1, 1); power = clamp(+power || 0.5, 0, 1); spin = clamp(+spin || 0, -1, 1);
    if (flying.length > 6) return;
    const lg = makeWood(kind);
    const pl = choosePlacement(lg, aim);
    lg.x = pl.x; lg.y = pl.y;
    flying.push({
      lg, t: 0, dur: 0.95 - power * 0.3,
      sx: FIRE_X + aim * 420, sy: 830, ex: pl.x, ey: pl.y,
      arc: 150 + power * 230, s0: 2.6,
      spin: spin * 2.5 + (spin >= 0 ? 0.6 : -0.6),
    });
    audio.whoosh(power);
  }

  function land(f) {
    const lg = f.lg;
    lg.y = f.ey; lg.vy = 0; lg.heat = Math.max(lg.heat, 0.12); lg.boost = 0.7;
    logs.push(lg);
    burst(lg.x, lg.y, lg.def.burst, 1);
    for (let i = 0; i < 18; i++) spawnFlame(lg, 1.3);
    flash += 0.22 + 0.12 * lg.def.power;
    shakeT = 0.28;
    audio.thud(lg.def.thud);
    // te veel hout? Het oudste blok brandt sneller op.
    if (logs.length > 9) {
      let oldest = null;
      for (const o of logs) if (!o.rush && (!oldest || o.born < oldest.born)) oldest = o;
      if (oldest) oldest.rush = true;
    }
  }

  // ---------------------------------------------------------------- deeltjes
  function spawnFlame(lg, boost) {
    if (flames.length > 520 * Q) return;
    const u = rand(-0.42, 0.42) * lg.len * lg.sx, v = rand(-0.55, 0.1) * lg.th * lg.sy;
    const ca = Math.cos(lg.angle), sa = Math.sin(lg.angle);
    const big = (0.7 + 0.45 * Math.min(1.2, intensity)) * (boost || 1);
    flames.push({
      x: lg.x + ca * u - sa * v, y: lg.y + sa * u + ca * v,
      vx: rand(-12, 12), vy: -rand(60, 130) * big,
      life: rand(0.5, 1.05) * big * lg.def.life, age: 0,
      size: rand(24, 50) * big * lg.def.size, seed: Math.random() * 100, back: Math.random() < 0.6,
    });
  }

  function spawnEmberFlame() {
    if (flames.length > 520 * Q) return;
    flames.push({
      x: FIRE_X + rand(-120, 120), y: GRATE_Y + rand(-2, 4), vx: rand(-6, 6), vy: -rand(20, 45),
      life: rand(0.3, 0.6), age: 0, size: rand(10, 20), seed: Math.random() * 100, back: true,
    });
  }

  function burst(x, y, n, power) {
    const count = Math.round(n * Q);
    for (let i = 0; i < count && sparks.length < 400; i++) {
      const heavy = Math.random() < 0.45;
      sparks.push({
        x: x + rand(-30, 30), y: y + rand(-10, 5),
        vx: rand(-170, 170) * power, vy: -rand(120, 470) * power,
        g: heavy ? 520 : -40, life: rand(0.6, 1.9), age: 0,
      });
    }
  }

  function spawnSpark(lg) {
    if (sparks.length > 400) return;
    sparks.push({
      x: lg.x + rand(-0.4, 0.4) * lg.len * lg.sx, y: lg.y - lg.th * 0.4,
      vx: rand(-30, 30), vy: -rand(100, 260), g: -30, life: rand(1, 2.3), age: 0,
    });
  }

  function spawnSmoke(x, y) {
    if (smoke.length > 60) return;
    smoke.push({ x: x + rand(-40, 40), y, vx: rand(-8, 8), vy: -rand(25, 50), life: rand(3, 5), age: 0, size: rand(30, 50) });
  }

  // ---------------------------------------------------------------- update
  let nextPop = 0;
  function update(dt) {
    time += dt;

    // hout opbranden
    const kindle = clamp(intensity + embers * 0.5, 0.25, 1);
    let power = 0, smokers = 0;
    for (let i = logs.length - 1; i >= 0; i--) {
      const lg = logs[i];
      if (lg.heat < 1 && lg.fuel > 0.02) lg.heat = Math.min(1, lg.heat + dt / lg.def.ignite * kindle);
      lg.fuel -= dt * lg.def.burn * (0.25 + 0.75 * lg.heat) * (lg.rush ? 4 : 1);
      if (lg.fuel <= 0) {
        embers = Math.min(1, embers + lg.def.ember);
        burst(lg.x, lg.y, 12, 0.5);
        logs.splice(i, 1);
        continue;
      }
      lg.flame = lg.heat * clamp(lg.fuel / 0.25, 0, 1);
      lg.char = clamp((1 - lg.fuel) * 1.3 + lg.heat * 0.3, 0, 1);
      lg.sx = 0.82 + 0.18 * lg.fuel; lg.sy = 0.55 + 0.45 * lg.fuel;
      if (lg.boost > 0) lg.boost -= dt;
      if (lg.heat < 0.6) smokers++;
      power += lg.flame * lg.def.power;
    }
    intensity = clamp(power / 2.6, 0, 1.25);
    embers = clamp(embers - dt * 0.0035 + intensity * dt * 0.004, 0, 1);
    flash *= Math.exp(-dt * 4);
    const light = intensity * 0.85 + embers * 0.18 + flash;
    lightSmooth += (light - lightSmooth) * Math.min(1, dt * 2.5);
    Lf = lightSmooth * (0.9 + 0.06 * Math.sin(time * 8.3) + 0.04 * Math.sin(time * 19.7 + 1.3) + rand(-0.025, 0.025));
    fireLevel = clamp(intensity * 0.9 + embers * 0.12, 0, 1);

    settle(dt, false);

    // vlammen, vonken, rook
    const sizeMul = 0.6 + 0.5 * Math.min(1.2, intensity);
    for (const lg of logs) {
      if (lg.flame <= 0.02) continue;
      lg.acc += lg.def.flames * lg.flame * sizeMul * Q * (lg.boost > 0 ? 3 : 1) * dt;
      while (lg.acc >= 1) { lg.acc -= 1; spawnFlame(lg); }
      if (Math.random() < lg.def.sparks * lg.flame * dt) spawnSpark(lg);
      if (lg.def.pops && Math.random() < lg.def.pops * lg.flame * dt) {
        burst(lg.x, lg.y - 6, 10, 0.55);
        audio.pop();
      }
    }
    emberAcc += embers * 10 * Q * dt * (logs.length ? 0.3 : 1);
    while (emberAcc >= 1) { emberAcc -= 1; spawnEmberFlame(); }
    smokeAcc += (0.6 + intensity * 2 + smokers * 3) * dt;
    while (smokeAcc >= 1) { smokeAcc -= 1; spawnSmoke(FIRE_X, 420 - intensity * 40); }
    if (time > nextPop) { nextPop = time + rand(0.4, 3) / (0.3 + intensity); if (logs.length) burst(FIRE_X + rand(-80, 80), GRATE_Y - 20, 4 * intensity, 0.5); }

    for (let i = flames.length - 1; i >= 0; i--) {
      const p = flames[i]; p.age += dt;
      if (p.age >= p.life) { flames[i] = flames[flames.length - 1]; flames.pop(); continue; }
      p.vy -= 110 * dt;
      p.vx += Math.sin(time * 6 + p.seed) * 60 * dt - (p.x - FIRE_X) * 0.15 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.age += dt;
      if (p.age >= p.life || p.y > 600) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
      p.vy += p.g * dt; p.vx += rand(-70, 70) * dt; p.vx *= 1 - 0.6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i]; p.age += dt;
      if (p.age >= p.life) { smoke[i] = smoke[smoke.length - 1]; smoke.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.size += 18 * dt;
    }

    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt;
      if (f.t >= f.dur) { flying.splice(i, 1); land(f); }
    }
    shakeT = Math.max(0, shakeT - dt);
    audio.update(dt, clamp(intensity, 0, 1));
  }

  // ---------------------------------------------------------------- tekenen
  function drawWood(lg, x, y, a, sx, sy, shadeA, charA, glowA) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a); ctx.scale(sx, sy);
    const hw = lg.w / 2, hh = lg.h / 2;
    ctx.drawImage(lg.sBark, -hw, -hh, lg.w, lg.h);
    if (charA > 0.01) { ctx.globalAlpha = Math.min(1, charA); ctx.drawImage(lg.sChar, -hw, -hh, lg.w, lg.h); }
    if (shadeA > 0.01) { ctx.globalAlpha = Math.min(1, shadeA); ctx.drawImage(lg.sShade, -hw, -hh, lg.w, lg.h); }
    if (glowA > 0.01) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, glowA);
      ctx.drawImage(lg.sGlow, -hw, -hh, lg.w, lg.h);
    }
    ctx.restore();
  }

  function drawFlames(back) {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of flames) {
      if (p.back !== back) continue;
      const f = p.age / p.life;
      const s = p.size * (1 - f * 0.65), h = s * (1.4 + f * 0.9);
      ctx.globalAlpha = Math.min(1, f * 10) * (1 - f) * 0.55;
      ctx.drawImage(FLAME[Math.min(4, (f * 5.2) | 0)], p.x - s / 2, p.y - h / 2, s, h);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  const SPARK_COLORS = ['#fff1c0', '#ffb347', '#ff5a12'];
  function drawSparks() {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 1.7; ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      ctx.strokeStyle = SPARK_COLORS[b]; ctx.globalAlpha = 1 - b * 0.25;
      ctx.beginPath();
      for (const p of sparks) {
        const f = p.age / p.life;
        if (Math.min(2, (f * 3) | 0) !== b) continue;
        ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawSmoke() {
    for (const p of smoke) {
      const f = p.age / p.life;
      ctx.globalAlpha = 0.11 * Math.sin(Math.PI * f);
      ctx.drawImage(SMOKE, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  const EMBER_PTS = Array.from({ length: 70 }, () => {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random());
    return { x: FIRE_X + Math.cos(a) * r * 150, y: 553 + Math.sin(a) * r * 8, ph: Math.random() * TAU, sp: rand(0.8, 2.5), s: rand(8, 18) };
  });
  function drawEmbers() {
    const e = clamp(embers + intensity * 0.5, 0, 1.2);
    ctx.fillStyle = '#1a100b';
    ctx.beginPath(); ctx.ellipse(FIRE_X, 556, 168, 11, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of EMBER_PTS) {
      const a = e * (0.35 + 0.35 * Math.sin(time * p.sp + p.ph));
      if (a <= 0.02) continue;
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(FLAME[3], p.x - p.s / 2, p.y - p.s * 0.35, p.s, p.s * 0.7);
    }
    ctx.globalAlpha = Math.min(1, 0.5 * e);
    ctx.drawImage(FLAME[2], 470, 532, 340, 46);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawGrate(front) {
    ctx.fillStyle = '#17100d';
    if (!front) {
      ctx.fillRect(486, 538, 308, 5);
      for (let x = 500; x <= 780; x += 28) ctx.fillRect(x, 538, 4, 20);
      return;
    }
    ctx.fillRect(476, 556, 328, 6);
    for (const x of [488, 792]) {
      ctx.fillRect(x - 3, 522, 6, 40);
      ctx.beginPath(); ctx.arc(x, 520, 6, 0, TAU); ctx.fill();
      ctx.fillRect(x - 11, 560, 22, 5);
    }
    ctx.fillStyle = 'rgba(255,140,60,' + (0.3 * clamp(Lf, 0, 1)).toFixed(3) + ')';
    ctx.fillRect(476, 556, 328, 1.5);
    ctx.fillRect(485, 522, 1.5, 38); ctx.fillRect(789, 522, 1.5, 38);
  }

  function drawCandles() {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < CANDLES.length; i++) {
      const c = CANDLES[i];
      const fl = 0.85 + 0.12 * Math.sin(time * (9 + i) + i * 2) + 0.05 * Math.sin(time * 23 + i);
      const x = c.x + Math.sin(time * 2.3 + i) * 0.8, y = 102 - c.h;
      ctx.globalAlpha = 0.2 * fl; ctx.drawImage(FLAME[2], x - 42, y - 48, 84, 84);
      ctx.globalAlpha = 0.95; ctx.drawImage(FLAME[1], x - 4.5, y - 15 * fl, 9, 17 * fl);
      ctx.drawImage(FLAME[0], x - 2.5, y - 9 * fl, 5, 10 * fl);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function render() {
    const L1 = clamp(Lf, 0, 1);
    const shake = shakeT > 0 ? shakeT * 12 : 0;
    const dX = Math.sin(time / 97) * 5 + rand(-shake, shake);
    const dY = Math.sin(time / 131) * 4 + rand(-shake, shake);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(bg, -MARGIN + dX, -MARGIN + dY);

    // donker in de kamer, behalve waar het vuur licht geeft
    const fx = OX + FIRE_X * S + dX, fy = OY + FIRE_Y * S + dY;
    ctx.fillStyle = 'rgba(5,2,1,' + (0.55 * (1 - L1)).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
    let gr = ctx.createRadialGradient(fx, fy, 30 * S, fx, fy, (380 + 520 * L1) * S);
    gr.addColorStop(0, 'rgba(5,2,1,0)');
    gr.addColorStop(1, 'rgba(5,2,1,' + (0.82 - 0.4 * L1).toFixed(3) + ')');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);

    // het vuur zelf, binnen de opening
    ctx.setTransform(S, 0, 0, S, OX + dX, OY + dY);
    ctx.save();
    openingPath(ctx); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    gr = ctx.createRadialGradient(FIRE_X, 520, 10, FIRE_X, 500, 330);
    gr.addColorStop(0, 'rgba(255,140,50,' + (0.45 * Lf).toFixed(3) + ')');
    gr.addColorStop(0.5, 'rgba(220,80,20,' + (0.18 * Lf).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(400, 220, 480, 390);
    ctx.globalCompositeOperation = 'source-over';
    drawGrate(false);
    drawEmbers();
    drawFlames(true);
    const order = logs.slice().sort((a, b) => b.y - a.y);
    const shadeA = 0.55 * (1 - clamp(Lf * 1.15, 0.15, 1));
    for (const lg of order) {
      const glow = lg.heat * (0.15 + 0.85 * lg.char) * (0.6 + 0.25 * Math.sin(time * 3 + lg.phase)) * (0.5 + 0.5 * L1) + (lg.fuel < 0.3 ? 0.3 - lg.fuel : 0);
      drawWood(lg, lg.x, lg.y, lg.angle, lg.sx, lg.sy, shadeA, lg.char, glow);
    }
    drawFlames(false);
    drawSmoke();
    drawSparks();
    drawGrate(true);
    ctx.restore();

    // warme gloed op muur en vloer
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    gr = ctx.createRadialGradient(fx, fy, 0, fx, fy, (360 + 300 * L1) * S);
    gr.addColorStop(0, 'rgba(255,120,40,' + (0.16 * Lf).toFixed(3) + ')');
    gr.addColorStop(0.5, 'rgba(255,80,20,' + (0.06 * Lf).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(S, 0, 0, S * 0.22, OX + FIRE_X * S + dX, OY + 612 * S + dY);
    gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 430);
    gr.addColorStop(0, 'rgba(255,120,40,' + (0.24 * Lf).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(-430, -430, 860, 860);
    ctx.globalCompositeOperation = 'source-over';

    ctx.setTransform(S, 0, 0, S, OX + dX, OY + dY);
    drawCandles();

    // hout in de lucht (vliegt van de kijker naar het vuur)
    for (const f of flying) {
      const p = Math.min(1, f.t / f.dur);
      const x = lerp(f.sx, f.ex, 1 - (1 - p) * (1 - p));
      const y = lerp(f.sy, f.ey, p) - f.arc * 4 * p * (1 - p);
      const s = lerp(f.s0, 1, 1 - Math.pow(1 - p, 1.6));
      drawWood(f.lg, x, y, f.lg.angle + f.spin * (1 - p) * Math.PI, s, s, 0.45 * (1 - L1), 0, 0);
    }
  }

  // ---------------------------------------------------------------- geluid (alles gegenereerd, geen bestanden)
  const audio = (function () {
    let ac = null, master, roar, hiss, bus, noise, brown, nextCrackle = 0;
    function init() {
      if (ac) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.85; master.connect(ac.destination);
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
    const running = () => !!ac && ac.state === 'running';
    function unlock() { init(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); }
    function crackle(strength) {
      if (!running()) return;
      const t = ac.currentTime + Math.random() * 0.02, dur = 0.005 + Math.random() * 0.03;
      const src = ac.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.5 + Math.random() * 1.5;
      const g = ac.createGain();
      g.gain.setValueAtTime(strength, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(g); g.connect(bus);
      src.start(t, Math.random() * 1.5, dur + 0.02);
    }
    function thud(weight) {
      if (!running()) return;
      const t = ac.currentTime;
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(95 * (1.3 - weight * 0.4), t); o.frequency.exponentialRampToValueAtTime(42, t + 0.3);
      const g = ac.createGain(); g.gain.setValueAtTime(0.9 * weight, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.45);
      const nz = ac.createBufferSource(); nz.buffer = noise;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const g2 = ac.createGain(); g2.gain.setValueAtTime(0.6 * weight + 0.15, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      nz.connect(lp); lp.connect(g2); g2.connect(master); nz.start(t, Math.random(), 0.2);
      for (let i = 0; i < 9; i++) setTimeout(() => crackle(0.3 + Math.random() * 0.5), 60 + Math.random() * 800);
    }
    function whoosh(power) {
      if (!running()) return;
      const t = ac.currentTime, dur = 0.55;
      const nz = ac.createBufferSource(); nz.buffer = noise;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(350, t); bp.frequency.exponentialRampToValueAtTime(1400, t + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12 + 0.12 * power, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      nz.connect(bp); bp.connect(g); g.connect(master); nz.start(t, Math.random(), dur + 0.05);
    }
    function pop() { crackle(0.9); setTimeout(() => crackle(0.7), 40); setTimeout(() => crackle(0.5), 110); }
    function update(dt, level) {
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
    }
    return { unlock, running, crackle, thud, whoosh, pop, update };
  })();

  // ---------------------------------------------------------------- kamercode, QR, verbinding
  const $ = (id) => document.getElementById(id);
  const card = $('card'), playersEl = $('players'), dotEl = $('dot'), lowEl = $('low'), soundEl = $('sound');
  const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ', CODE_RE = /^[A-HJ-NP-Z]{4}$/;

  function pickRoom() {
    const q = (params.get('room') || '').toUpperCase();
    if (CODE_RE.test(q)) return q;
    let c = null;
    try { c = localStorage.getItem('haardvuur.room'); } catch (e) { /* privévenster */ }
    if (!c || !CODE_RE.test(c)) {
      c = '';
      for (let i = 0; i < 4; i++) c += ALPH[Math.floor(Math.random() * ALPH.length)];
      try { localStorage.setItem('haardvuur.room', c); } catch (e) { /* geen opslag */ }
    }
    return c;
  }
  const room = pickRoom();
  const phoneUrl = location.origin + '/' + room;
  $('code').textContent = room;
  $('url').textContent = location.host + '/' + room;

  (function drawQR() {
    if (typeof qrcode !== 'function') return;
    const qr = qrcode(0, 'M'); qr.addData(phoneUrl); qr.make();
    const n = qr.getModuleCount(), q = 3, cell = 8, size = (n + q * 2) * cell;
    const c = $('qr'); c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    g.fillStyle = '#1a0e07';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + q) * cell, (r + q) * cell, cell, cell);
  })();

  let ws = null, retry = 0, pingTimer = 0, sentLevel = -1, netOk = false, phones = 0, received = 0;
  let lastPhoneChange = 0, showUntil = performance.now() + 30000;
  function connect() {
    if (ws && ws.readyState <= 1) return;
    try {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/' + room + '?role=tv');
    } catch (e) { setTimeout(connect, 3000); return; }
    ws.onopen = () => {
      netOk = true; retry = 0; sentLevel = -1;
      clearInterval(pingTimer);
      pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'throw') { received++; throwWood(m.kind, m.aim, m.power, m.spin); }
      else if (m.t === 'status') { if (m.phones !== phones) lastPhoneChange = performance.now(); phones = m.phones; }
    };
    ws.onclose = () => {
      netOk = false; clearInterval(pingTimer);
      setTimeout(connect, Math.min(15000, 1000 * Math.pow(2, retry++)));
    };
  }

  setInterval(() => {
    const lvl = Math.round(fireLevel * 20) / 20;
    if (ws && ws.readyState === 1 && lvl !== sentLevel) { sentLevel = lvl; ws.send(JSON.stringify({ t: 'fire', level: lvl })); }
  }, 1000);

  setInterval(() => {
    const now = performance.now();
    card.classList.toggle('dim', phones > 0 && now > showUntil && now - lastPhoneChange > 15000);
    playersEl.textContent = !netOk ? 'Verbinden met de server…'
      : phones === 0 ? 'Nog niemand verbonden'
      : phones === 1 ? '1 telefoon verbonden' : phones + ' telefoons verbonden';
    dotEl.classList.toggle('on', netOk && phones > 0);
    soundEl.classList.toggle('gone', audio.running() && now > showUntil);
    lowEl.classList.toggle('show', fireLevel < 0.1 && time > 5);
  }, 500);

  // OLED-zorg: de kaart schuift af en toe een paar pixels op
  setInterval(() => { card.style.transform = ''; card.style.marginTop = rand(-1.5, 1.5).toFixed(2) + 'vh'; card.style.marginRight = rand(-1, 1).toFixed(2) + 'vw'; }, 180000);

  // ---------------------------------------------------------------- bediening
  function wake() {
    audio.unlock();
    showUntil = performance.now() + 15000;
    const el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      try {
        const p = (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* geen fullscreen */ }
    }
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key, c = e.keyCode;
    if (k === 'Enter' || c === 13 || k === ' ') { wake(); e.preventDefault(); }
    else if (k === 'ArrowUp' || c === 38) { audio.unlock(); throwWood('log', rand(-0.6, 0.6), rand(0.4, 0.9), rand(-0.5, 0.5)); e.preventDefault(); }
    else if (k === 'ArrowLeft' || c === 37) { audio.unlock(); throwWood('sticks', rand(-0.6, 0.2), rand(0.4, 0.9), rand(-0.5, 0.5)); e.preventDefault(); }
    else if (k === 'ArrowRight' || c === 39) { audio.unlock(); throwWood('cone', rand(-0.2, 0.6), rand(0.4, 0.9), rand(-0.5, 0.5)); e.preventDefault(); }
  });
  window.addEventListener('pointerdown', wake);

  function keepAwake() {
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) { /* niet ondersteund */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

  // ---------------------------------------------------------------- start
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });
  resize();

  for (const [x, a, fuel] of [[595, 0.04, 0.8], [690, -0.05, 0.7], [640, 0.1, 0.9]]) {
    const lg = makeWood('log');
    lg.x = x; lg.angle = a; lg.fuel = fuel; lg.heat = 1; lg.y = 300;
    lg.sx = 0.82 + 0.18 * fuel; lg.sy = 0.55 + 0.45 * fuel;
    logs.push(lg);
  }
  settle(0, true);
  // bovenste blok netjes bovenop leggen
  logs.sort((a, b) => a.born - b.born);

  // Voor testen: ?throw=log|sticks|cone gooit meteen iets op het vuur
  if (params.get('throw')) setTimeout(() => throwWood(params.get('throw'), 0, 0.7, 0.3), 800);

  connect();
  keepAwake();

  // Kwaliteit bijsturen op basis van hoe lang één beeldje rekenwerk kost (trage tv → minder deeltjes)
  let last = performance.now(), workAvg = 6, qTimer = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t0 = performance.now();
    update(dt);
    render();
    workAvg = workAvg * 0.95 + (performance.now() - t0) * 0.05;
    qTimer += dt;
    if (qTimer > 2) {
      qTimer = 0;
      if (workAvg > 14 && Q > 0.4) Q *= 0.85;
      else if (workAvg < 9 && Q < 1) Q = Math.min(1, Q * 1.05);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // klein venster voor testen in de console
  window.haardvuur = { throwWood, get state() { return { logs: logs.length, flying: flying.length, received, intensity, embers, fireLevel, Q, phones, netOk, room }; } };
})();
