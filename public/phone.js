/* Haardvuur – de telefoon: hout kiezen en omhoog swipen. */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = (v) => Math.round(v * 10) / 10;
  const CODE_RE = /^[A-HJ-NP-Z]{4}$/;

  const match = location.pathname.match(/^\/([A-Za-z]{4})\/?$/);
  const room = match ? match[1].toUpperCase() : '';
  if (!CODE_RE.test(room)) { showJoin(); return; }

  // ---------------------------------------------------------------- hout tekenen (SVG)
  let uid = 0;

  function logSVG() {
    const u = 'l' + uid++;
    const birch = Math.random() < 0.25;
    const body = 'M40 16H270A24 46 0 0 1 270 108H40A24 46 0 0 1 40 16Z';
    const grad = birch ? ['#efe9de', '#d4cbbb', '#7a7062'] : ['#8d5f3c', '#5f3c22', '#2c1a0d'];
    let lines = '';
    if (birch) {
      for (let i = 0; i < 34; i++) {
        const x = rand(16, 290), y = rand(20, 104), l = rand(8, 26);
        lines += '<path d="M' + r1(x) + ' ' + r1(y) + 'h' + r1(l) + '" stroke="rgba(35,28,22,.8)" stroke-width="' + r1(rand(1.5, 3.2)) + '"/>';
      }
    } else {
      for (let i = 0; i < 11; i++) {
        let y = 20 + i * 8.4 + rand(-2, 2), d = 'M8 ' + r1(y);
        for (let x = 40; x <= 300; x += 32) { y = clamp(y + rand(-2, 2), 18, 106); d += 'L' + x + ' ' + r1(y); }
        const light = Math.random() < 0.3;
        lines += '<path d="' + d + '" stroke="' + (light ? 'rgba(190,150,110,.18)' : 'rgba(25,12,4,.55)') + '" stroke-width="' + r1(rand(1.2, 2.8)) + '"/>';
      }
    }
    const kx = r1(rand(80, 210)), ky = r1(rand(42, 80));
    const knot = Math.random() < 0.75
      ? '<ellipse cx="' + kx + '" cy="' + ky + '" rx="11" ry="7" fill="' + (birch ? '#2c2520' : '#3a2312') + '"/><ellipse cx="' + kx + '" cy="' + ky + '" rx="5" ry="3" fill="none" stroke="rgba(20,10,4,.6)"/>'
      : '';
    let rings = '';
    for (let i = 1; i <= 4; i++) {
      const f = i / 5;
      rings += '<ellipse cx="270" cy="62" rx="' + r1(20 * f) + '" ry="' + r1(40 * f) + '" fill="none" stroke="rgba(120,75,35,.42)"/>';
    }
    return '<svg viewBox="0 0 320 124" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<linearGradient id="' + u + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + grad[0] + '"/><stop offset=".45" stop-color="' + grad[1] + '"/><stop offset="1" stop-color="' + grad[2] + '"/></linearGradient>' +
      '<linearGradient id="' + u + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6c8" stop-opacity=".18"/><stop offset=".3" stop-color="#ffe6c8" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>' +
      '<radialGradient id="' + u + 'g" cx=".42" cy=".42" r=".65"><stop offset="0" stop-color="#efcc96"/><stop offset="1" stop-color="#b9844c"/></radialGradient>' +
      '<clipPath id="' + u + 'c"><path d="' + body + '"/></clipPath></defs>' +
      '<ellipse cx="160" cy="116" rx="132" ry="7" fill="rgba(0,0,0,.4)"/>' +
      '<path d="' + body + '" fill="url(#' + u + 'b)"/>' +
      '<g clip-path="url(#' + u + 'c)" fill="none" stroke-linecap="round" stroke-linejoin="round">' + lines + knot +
      '<rect x="0" y="16" width="320" height="92" fill="url(#' + u + 's)"/></g>' +
      '<ellipse cx="270" cy="62" rx="24" ry="46" fill="' + grad[2] + '"/>' +
      '<ellipse cx="270" cy="62" rx="20" ry="40" fill="url(#' + u + 'g)"/>' + rings +
      '<path d="M270 62L282 38" stroke="rgba(70,40,15,.7)" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }

  function sticksSVG() {
    const u = 's' + uid++;
    let sticks = '';
    const n = 5 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const cx = r1(160 + rand(-14, 14)), cy = r1(62 + (i - (n - 1) / 2) * 9 + rand(-3, 3));
      const l = r1(rand(225, 285)), t = r1(rand(11, 16)), a = r1(rand(-7, 7));
      sticks += '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + a + ')">' +
        '<rect x="' + r1(-l / 2) + '" y="' + r1(-t / 2) + '" width="' + l + '" height="' + t + '" rx="' + r1(t / 2) + '" fill="url(#' + u + 'b)"/>' +
        '<path d="M' + r1(-l / 2 + 10) + ' ' + r1(-t * 0.1) + 'H' + r1(l / 2 - 14) + '" stroke="rgba(25,18,10,.45)" stroke-width="1.2"/>' +
        '<ellipse cx="' + r1(l / 2 - t * 0.3) + '" cy="0" rx="' + r1(t * 0.3) + '" ry="' + r1(t * 0.45) + '" fill="#d9c19a"/></g>';
    }
    return '<svg viewBox="0 0 320 124" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<linearGradient id="' + u + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a765c"/><stop offset=".5" stop-color="#5c4b37"/><stop offset="1" stop-color="#2e2419"/></linearGradient></defs>' +
      '<ellipse cx="160" cy="112" rx="130" ry="7" fill="rgba(0,0,0,.4)"/>' + sticks +
      '<rect x="116" y="30" width="7" height="66" rx="2" fill="#cfae73" transform="rotate(5 119 62)"/>' +
      '<rect x="196" y="30" width="7" height="66" rx="2" fill="#cfae73" transform="rotate(3 199 62)"/></svg>';
  }

  function coneSVG() {
    const u = 'c' + uid++;
    const cols = ['#7a4c26', '#6a4020', '#88582d'];
    let scales = '';
    for (let i = -7; i <= 7; i++) {
      for (let j = -6; j <= 6; j++) {
        const dx = i * 9.5, dy = j * 8.4 + (i % 2 ? 4.2 : 0);
        if ((dx / 70) * (dx / 70) + (dy / 46) * (dy / 46) > 1.06) continue;
        const a = r1(Math.atan2(dy, 30) * 0.9 * 180 / Math.PI);
        scales += '<g transform="translate(' + r1(100 + dx) + ' ' + r1(70 + dy) + ') rotate(' + a + ')">' +
          '<path d="M-9 -6Q12 -8 12 0Q12 8 -9 6Z" fill="' + cols[Math.floor(Math.random() * 3)] + '" stroke="#22130a" stroke-width="1.4"/>' +
          '<rect x="5" y="-1.6" width="5" height="3.2" rx="1.5" fill="rgba(215,175,125,.4)"/></g>';
      }
    }
    return '<svg viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<clipPath id="' + u + 'c"><ellipse cx="100" cy="70" rx="72" ry="48"/></clipPath></defs>' +
      '<ellipse cx="100" cy="128" rx="74" ry="7" fill="rgba(0,0,0,.4)"/>' +
      '<path d="M30 68L12 62" stroke="#4a2e16" stroke-width="7" stroke-linecap="round"/>' +
      '<ellipse cx="100" cy="70" rx="72" ry="48" fill="#2e1b0d"/>' +
      '<g clip-path="url(#' + u + 'c)">' + scales + '</g></svg>';
  }

  function tireSVG() {
    const u = 't' + uid++;
    let tread = '';
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * 360;
      tread += '<rect x="96" y="10" width="8" height="12" rx="1.5" fill="#070707" transform="rotate(' + r1(a) + ' 100 100)"/>';
    }
    return '<svg viewBox="0 0 200 206" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<radialGradient id="' + u + 'r" cx=".5" cy=".5" r=".5"><stop offset=".52" stop-color="#0b0b0b"/><stop offset=".6" stop-color="#2c2c2c"/>' +
      '<stop offset=".72" stop-color="#1c1c1c"/><stop offset=".9" stop-color="#262626"/><stop offset="1" stop-color="#0d0d0d"/></radialGradient>' +
      '<path id="' + u + 'p" d="M100 100m-66 0a66 66 0 1 1 132 0"/></defs>' +
      '<ellipse cx="100" cy="198" rx="78" ry="7" fill="rgba(0,0,0,.45)"/>' +
      '<path d="M12 100a88 88 0 1 0 176 0a88 88 0 1 0-176 0ZM54 100a46 46 0 1 0 92 0a46 46 0 1 0-92 0Z" fill-rule="evenodd" fill="url(#' + u + 'r)"/>' +
      tread +
      '<circle cx="100" cy="100" r="46" fill="none" stroke="#3a3a3a" stroke-width="3"/>' +
      '<text font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#5a5a5a" letter-spacing="2"><textPath href="#' + u + 'p" startOffset="50%" text-anchor="middle">HAARDVUUR 205/55 R16</textPath></text></svg>';
  }

  function canSVG() {
    const u = 'k' + uid++;
    return '<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<linearGradient id="' + u + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a0e09"/><stop offset=".35" stop-color="#d0261a"/><stop offset=".6" stop-color="#b81c12"/><stop offset="1" stop-color="#5e0a06"/></linearGradient></defs>' +
      '<ellipse cx="100" cy="222" rx="76" ry="7" fill="rgba(0,0,0,.45)"/>' +
      '<rect x="56" y="22" width="9" height="34" rx="3" fill="#a3170f"/><rect x="96" y="22" width="9" height="34" rx="3" fill="#a3170f"/><rect x="136" y="22" width="9" height="34" rx="3" fill="#a3170f"/>' +
      '<rect x="48" y="16" width="104" height="12" rx="6" fill="#c41f14"/>' +
      '<path d="M150 42l18-18 12 12-18 18z" fill="#222"/><rect x="164" y="18" width="20" height="12" rx="3" transform="rotate(45 174 24)" fill="#111"/>' +
      '<rect x="30" y="48" width="140" height="170" rx="18" fill="url(#' + u + 'b)"/>' +
      '<rect x="40" y="58" width="120" height="150" rx="12" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3"/>' +
      '<path d="M50 70L150 196M150 70L50 196" stroke="rgba(0,0,0,.28)" stroke-width="10" stroke-linecap="round"/>' +
      '<path d="M48 67L148 193M148 67L48 193" stroke="rgba(255,190,170,.25)" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="80" y="112" width="40" height="38" rx="5" fill="#f2d21c"/><path d="M100 118l14 26H86z" fill="none" stroke="#111" stroke-width="3"/><text x="100" y="142" font-family="Arial" font-size="13" font-weight="900" text-anchor="middle" fill="#111">!</text></svg>';
  }

  function treeSVG() {
    const balls = [[78, 150, '#c0181c'], [128, 140, '#d8a530'], [100, 112, '#2850b8'], [70, 196, '#d8a530'], [132, 190, '#c0181c'], [104, 176, '#e0e0e0'], [88, 80, '#c0181c'], [116, 88, '#d8a530']];
    return '<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<ellipse cx="100" cy="242" rx="62" ry="7" fill="rgba(0,0,0,.45)"/>' +
      '<rect x="90" y="212" width="20" height="30" rx="3" fill="#5a3a20"/>' +
      '<path d="M100 120L170 218H30Z" fill="#17442a"/><path d="M100 120L170 218H100Z" fill="#11351f"/>' +
      '<path d="M100 72L156 160H44Z" fill="#1d5433"/><path d="M100 72L156 160H100Z" fill="#163f27"/>' +
      '<path d="M100 30L140 104H60Z" fill="#23633c"/><path d="M100 30L140 104H100Z" fill="#1a4b2e"/>' +
      balls.map(([x, y, c]) => '<circle cx="' + x + '" cy="' + y + '" r="7" fill="' + c + '"/><circle cx="' + (x - 2) + '" cy="' + (y - 2) + '" r="2" fill="rgba(255,255,255,.6)"/>').join('') +
      '<path d="M100 8l6 14 15 1-11 10 4 15-14-8-14 8 4-15-11-10 15-1z" fill="#ffd34a" stroke="#c9961a" stroke-width="1.5"/></svg>';
  }

  function rocketSVG() {
    const u = 'r' + uid++;
    return '<svg viewBox="0 0 120 270" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<linearGradient id="' + u + 's" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".4" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>' +
      '<ellipse cx="60" cy="262" rx="30" ry="5" fill="rgba(0,0,0,.45)"/>' +
      '<rect x="70" y="100" width="6" height="160" rx="3" fill="#a07c4a"/>' +
      '<rect x="40" y="40" width="34" height="100" fill="#f2ede4"/>' +
      '<rect x="40" y="40" width="34" height="16" fill="#c4161c"/><rect x="40" y="72" width="34" height="16" fill="#c4161c"/><rect x="40" y="104" width="34" height="16" fill="#1d3f8f"/><rect x="40" y="124" width="34" height="16" fill="#c4161c"/>' +
      '<rect x="40" y="40" width="34" height="100" fill="url(#' + u + 's)"/>' +
      '<path d="M57 6L78 42H36Z" fill="#c4161c"/><path d="M57 6L78 42H57Z" fill="#8f0f13"/>' +
      '<path d="M57 140q-4 12 3 22" stroke="#555" stroke-width="2" fill="none"/></svg>';
  }

  const svg = (vb, inner) => '<svg viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
  const lin = (id, stops, x2 = 0, y2 = 1) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + x2 + '" y2="' + y2 + '">' +
    stops.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';

  function batSVG() {
    const u = 'b' + uid++;
    let tape = '';
    for (let x = 30; x < 92; x += 7) tape += '<path d="M' + x + ' 35l5 10" stroke="#333" stroke-width="2"/>';
    return svg('0 0 320 90', '<defs>' + lin(u, [[0, '#f3dcb6'], [0.45, '#d9b582'], [1, '#9c7444']]) + '</defs>' +
      '<ellipse cx="170" cy="78" rx="140" ry="6" fill="rgba(0,0,0,.4)"/>' +
      '<path d="M26 35L120 36C170 30 230 24 288 24Q308 24 308 40Q308 56 288 56C230 56 170 50 120 44L26 45Z" fill="url(#' + u + ')"/>' +
      '<path d="M130 38C180 33 235 29 290 29" stroke="rgba(255,255,255,.35)" stroke-width="3" fill="none"/>' +
      '<rect x="26" y="35" width="68" height="10" fill="#151515"/>' + tape +
      '<ellipse cx="22" cy="40" rx="7" ry="10" fill="#c9a26e"/><ellipse cx="22" cy="40" rx="4" ry="6" fill="#a8824f"/>');
  }

  function asbestosSVG() {
    const u = 'a' + uid++;
    let ridges = '';
    for (let i = 0; i < 12; i++) {
      const x = 30 + i * 21;
      ridges += '<path d="M' + x + ' 28L' + (x - 16) + ' 132" stroke="rgba(255,255,255,.28)" stroke-width="5"/><path d="M' + (x + 9) + ' 28L' + (x - 7) + ' 132" stroke="rgba(0,0,0,.22)" stroke-width="6"/>';
    }
    return svg('0 0 300 160', '<defs>' + lin(u, [[0, '#b9b7ae'], [1, '#85837b']]) + '</defs>' +
      '<ellipse cx="150" cy="148" rx="135" ry="7" fill="rgba(0,0,0,.4)"/>' +
      '<path d="M30 26L282 26L266 134L14 134Z" fill="url(#' + u + ')"/>' + ridges +
      '<path d="M30 26L282 26L266 134L14 134Z" fill="none" stroke="#6e6c66" stroke-width="2"/>' +
      '<ellipse cx="80" cy="100" rx="30" ry="12" fill="rgba(80,90,50,.25)"/>' +
      '<path d="M210 52l22 38h-44z" fill="#f2c81c" stroke="#222" stroke-width="3"/><text x="210" y="85" font-family="Arial" font-weight="900" font-size="20" text-anchor="middle">!</text>');
  }

  function dynamiteSVG() {
    const u = 'd' + uid++;
    const stick = (y) => '<rect x="20" y="' + y + '" width="190" height="30" rx="8" fill="url(#' + u + ')"/>' +
      '<rect x="20" y="' + y + '" width="12" height="30" rx="5" fill="#8a0f12"/><text x="120" y="' + (y + 21) + '" font-family="Arial" font-weight="900" font-size="16" fill="rgba(255,240,210,.85)" text-anchor="middle">TNT</text>';
    return svg('0 0 280 150', '<defs>' + lin(u, [[0, '#e0402e'], [0.5, '#b3161a'], [1, '#6e0a0c']]) + '</defs>' +
      '<ellipse cx="120" cy="140" rx="105" ry="6" fill="rgba(0,0,0,.4)"/>' +
      stick(34) + stick(66) + stick(98) +
      '<rect x="60" y="30" width="14" height="102" fill="#222"/><rect x="150" y="30" width="14" height="102" fill="#222"/>' +
      '<path d="M210 50C230 40 236 20 252 22S262 8 268 14" stroke="#3a3226" stroke-width="3" fill="none"/>' +
      '<path d="M268 14l4-10 2 10 10-2-8 6 8 6-10-2-2 10-4-10-10 2 8-6-8-6z" fill="#ffd34a"/><circle cx="268" cy="14" r="3" fill="#fff"/>');
  }

  function bagSVG() {
    return svg('0 0 220 230', '<ellipse cx="110" cy="220" rx="88" ry="8" fill="rgba(0,0,0,.45)"/>' +
      '<path d="M100 40C70 44 30 70 24 120C18 170 40 212 110 214C180 216 204 172 198 124C192 74 150 46 120 40Z" fill="#141414"/>' +
      '<path d="M60 90C50 110 48 140 56 170" stroke="rgba(255,255,255,.18)" stroke-width="8" fill="none" stroke-linecap="round"/>' +
      '<path d="M140 70C165 90 176 120 172 160" stroke="rgba(255,255,255,.1)" stroke-width="5" fill="none"/>' +
      '<path d="M80 120C100 130 130 128 150 112M70 170C100 180 140 176 168 160" stroke="rgba(0,0,0,.6)" stroke-width="3" fill="none"/>' +
      '<path d="M96 42L84 14L108 30L112 8L120 30L140 16L124 44Z" fill="#1c1c1c"/><path d="M100 18l10 14" stroke="rgba(255,255,255,.2)" stroke-width="3"/>');
  }

  function plasticSVG() {
    const bottle = (x, y, a, c, cap) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')">' +
      '<path d="M-24 -70Q-26 -76 -20 -80H20Q26 -76 24 -70V40Q24 50 14 52H-14Q-24 50 -24 40Z" fill="' + c + '" fill-opacity=".7" stroke="rgba(255,255,255,.5)" stroke-width="2"/>' +
      '<path d="M-14 -80Q-14 -96 -8 -100H8Q14 -96 14 -80Z" fill="' + c + '" fill-opacity=".7"/><rect x="-10" y="-112" width="20" height="14" rx="3" fill="' + cap + '"/>' +
      '<path d="M-14 -60V30" stroke="rgba(255,255,255,.55)" stroke-width="5" stroke-linecap="round"/><rect x="-24" y="-30" width="48" height="26" fill="rgba(255,255,255,.55)"/></g>';
    return svg('0 0 260 200', '<ellipse cx="130" cy="190" rx="110" ry="7" fill="rgba(0,0,0,.4)"/>' +
      bottle(80, 126, -18, '#5aa0d8', '#d02020') + bottle(176, 130, 22, '#9fd0b0', '#2050c0') + bottle(128, 150, 84, '#d8e6f0', '#f0f0f0'));
  }

  function paintSVG() {
    const u = 'p' + uid++;
    const cols = ['#d02020', '#2a7ad0', '#30b040', '#e0c020', '#b030c0'];
    const c = cols[Math.floor(Math.random() * cols.length)];
    return svg('0 0 200 220', '<defs>' + lin(u, [[0, '#7d8286'], [0.4, '#e2e6ea'], [1, '#6a6f74']], 1, 0) + '</defs>' +
      '<ellipse cx="100" cy="210" rx="78" ry="7" fill="rgba(0,0,0,.45)"/>' +
      '<path d="M40 62Q100 -10 160 62" stroke="#999" stroke-width="4" fill="none"/>' +
      '<rect x="36" y="62" width="128" height="140" rx="6" fill="url(#' + u + ')"/>' +
      '<rect x="36" y="96" width="128" height="74" fill="' + c + '"/>' +
      '<text x="100" y="142" font-family="Arial" font-weight="900" font-size="30" fill="#fff" text-anchor="middle">VERF</text>' +
      '<ellipse cx="100" cy="62" rx="64" ry="12" fill="#c8ccd0"/><ellipse cx="100" cy="62" rx="54" ry="8" fill="#a4a9ae"/>' +
      '<path d="M44 64v18q0 6 5 6t5-6V64M70 64v30q0 6 5 6t5-6V64M128 64v12q0 6 5 6t5-6V64" fill="' + c + '"/>');
  }

  function gasSVG() {
    const u = 'g' + uid++;
    return svg('0 0 170 230', '<defs>' + lin(u, [[0, '#123a80'], [0.45, '#2f66c8'], [1, '#0e2c66']], 1, 0) + '</defs>' +
      '<ellipse cx="85" cy="222" rx="62" ry="7" fill="rgba(0,0,0,.45)"/>' +
      '<rect x="78" y="10" width="14" height="26" rx="3" fill="#c8c8c8"/><rect x="72" y="30" width="26" height="12" rx="3" fill="#9a9a9a"/>' +
      '<path d="M30 80Q30 40 85 40Q140 40 140 80Z" fill="#1f4fa8"/>' +
      '<rect x="30" y="76" width="110" height="138" rx="12" fill="url(#' + u + ')"/>' +
      '<rect x="30" y="112" width="110" height="60" fill="#f2f2f2"/>' +
      '<text x="85" y="152" font-family="Arial" font-weight="900" font-size="30" fill="#1f4fa8" text-anchor="middle">GAS</text>' +
      '<path d="M120 124q8 10 0 20q-8-10 0-20z" fill="#ff7a1a"/>');
  }

  function flourSVG() {
    return svg('0 0 220 230', '<ellipse cx="110" cy="222" rx="90" ry="7" fill="rgba(0,0,0,.4)"/>' +
      '<path d="M40 50L180 50L190 208Q110 222 30 208Z" fill="#dccca8"/>' +
      '<path d="M40 50L180 50L174 30Q110 22 46 30Z" fill="#cbb98f"/><path d="M46 30Q110 40 174 30" stroke="#a89670" stroke-width="3" fill="none"/>' +
      '<path d="M60 60L56 200M160 60L166 200" stroke="rgba(120,100,70,.25)" stroke-width="3"/>' +
      '<rect x="56" y="96" width="108" height="60" fill="none" stroke="#7a2a18" stroke-width="4"/>' +
      '<text x="110" y="138" font-family="Georgia,serif" font-weight="700" font-size="34" fill="#7a2a18" text-anchor="middle">MEEL</text>' +
      '<path d="M110 170v28M110 178l-8-6M110 178l8-6M110 188l-8-6M110 188l8-6" stroke="#b08a3a" stroke-width="3" fill="none"/>');
  }

  function waterSVG() {
    const u = 'w' + uid++;
    return svg('0 0 220 230', '<defs>' + lin(u, [[0, '#6f7577'], [0.4, '#c9cfd2'], [1, '#5e6466']], 1, 0) + '</defs>' +
      '<ellipse cx="110" cy="220" rx="78" ry="7" fill="rgba(0,0,0,.45)"/>' +
      '<path d="M30 70Q110 -20 190 70" stroke="#888" stroke-width="5" fill="none"/>' +
      '<path d="M28 70L52 210H168L192 70Z" fill="url(#' + u + ')"/>' +
      '<path d="M33 100H187M40 150H180" stroke="rgba(0,0,0,.18)" stroke-width="5"/>' +
      '<ellipse cx="110" cy="70" rx="82" ry="16" fill="#9aa0a3"/><ellipse cx="110" cy="72" rx="74" ry="12" fill="#4a86b8"/>' +
      '<path d="M70 70q20-6 40 0t40 0" stroke="rgba(255,255,255,.6)" stroke-width="3" fill="none"/>');
  }

  const SVGS = { log: logSVG, sticks: sticksSVG, cone: coneSVG, tire: tireSVG, can: canSVG, tree: treeSVG, rocket: rocketSVG,
    bat: batSVG, asbestos: asbestosSVG, dynamite: dynamiteSVG, bag: bagSVG, plastic: plasticSVG, paint: paintSVG, gas: gasSVG, flour: flourSVG, water: waterSVG };
  const woodSVG = (k) => (SVGS[k] || logSVG)();

  // ---------------------------------------------------------------- opbouw
  $('#app').hidden = false;
  if ($('#roomCode')) $('#roomCode').textContent = room;
  document.title = 'Haardvuur · ' + room;

  // cool: wachttijd (ms) voor de zware dingen, zodat het niet één grote explosie wordt
  // houtsoorten: p = [brandduur, hitte, vonken] op 5
  const KINDS = [
    { id: 'oak', label: 'Eik', cat: 'hout', p: [5, 4, 1], info: 'Brandt lang en heet, met een mooie gloed.' },
    { id: 'beech', label: 'Beuk', cat: 'hout', p: [4, 5, 1], info: 'Heet en rustig: het klassieke haardhout.' },
    { id: 'birch', label: 'Berk', cat: 'hout', p: [2, 4, 2], info: 'Hoge, heldere vlammen. Steekt makkelijk aan.' },
    { id: 'pine', label: 'Den', cat: 'hout', p: [1, 3, 5], info: 'Knettert en spat: veel vonken en wat meer rook.' },
    { id: 'ash', label: 'Es', cat: 'hout', p: [3, 4, 2], info: 'Brandt gelijkmatig, zelfs als het nog wat vers is.' },
    { id: 'cherry', label: 'Kers', cat: 'hout', p: [4, 3, 2], info: 'Rustige, warme vlam. Ruikt zoet.' },
    { id: 'sticks', label: 'Takken', cat: 'aanmaak' },
    { id: 'cone', label: 'Dennenappel', cat: 'aanmaak' },
    { id: 'pallet', label: 'Europallet', cat: 'aanmaak', cool: 3000 },
    { id: 'bat', label: 'Baseballbat', cat: 'aanmaak' },
    { id: 'roll', label: 'Wc-rol', cat: 'aanmaak', info: 'Fikt in een paar seconden op, met gloeiende snippers.' },
    { id: 'flute', label: 'Blokfluit', cat: 'aanmaak', cool: 3000, info: 'De hete lucht speelt er een vals deuntje op. Blaas eens mee!' },
    { id: 'tire', label: 'Autoband', cat: 'afval', cool: 2500 },
    { id: 'bag', label: 'Vuilzak', cat: 'afval', cool: 1500 },
    { id: 'plastic', label: 'Plastiek', cat: 'afval', cool: 1500 },
    { id: 'paint', label: 'Verfkan', cat: 'afval', cool: 3000 },
    { id: 'asbestos', label: 'Asbestplaat', cat: 'afval', cool: 3000 },
    { id: 'tree', label: 'Kerstboom', cat: 'afval', cool: 3000 },
    { id: 'can', label: 'Benzinekan', cat: 'boem', cool: 4000 },
    { id: 'gas', label: 'Gasbus', cat: 'boem', cool: 5000 },
    { id: 'dynamite', label: 'Dynamiet', cat: 'boem', cool: 8000 },
    { id: 'rocket', label: 'Vuurpijl', cat: 'boem', cool: 2500 },
    { id: 'gift', label: 'Cadeau', cat: 'boem', cool: 3000, info: 'Wat zou erin zitten?' },
    { id: 'flour', label: 'Zak meel', cat: 'blus', cool: 5000 },
    { id: 'water', label: 'Emmer water', cat: 'blus', cool: 6000 },
    { id: 'ice', label: 'IJsblok', cat: 'blus', cool: 5000, info: 'Sist, stoomt en smelt langzaam weg.' },
    { id: 'mallow', label: 'Marshmallow', cat: 'lekker', roast: 16, info: 'Swipe omhoog en houd hem boven het vuur. Haal hem eruit als hij goudbruin is!' },
    { id: 'sausage', label: 'Worstje', cat: 'lekker', roast: 24, info: 'Swipe omhoog en bak het boven het vuur. Niet te lang, anders verkoolt het!' },
    { id: 'corn', label: 'Maïskolf', cat: 'lekker', cool: 2500, info: 'In het vuur ploffen de korrels open tot popcorn.' },
    { id: 'chestnut', label: 'Kastanjes', cat: 'lekker', cool: 4000, info: 'Je gooit er een handvol. Eén voor één springen ze open, met een knal!' },
  ];
  const CATS = [['hout', 'Hout'], ['aanmaak', 'Aanmaak'], ['afval', 'Afval'], ['boem', 'Boem!'], ['blus', 'Blussen'], ['lekker', 'Lekker']];
  const stage = $('#stage'), wood = $('#wood'), nav = $('#kinds'), cats = $('#cats');
  let kind = 'oak', cat = 'hout', busy = false, count = 0, status = 'connecting';
  const lastThrow = {};
  try { const k = localStorage.getItem('haardvuur.kind'); if (KINDS.some((x) => x.id === k)) kind = k; } catch (e) { /* geen opslag */ }

  // gerenderde 3D-afbeelding; lukt die niet, dan de tekening
  const img = (k, small) => '<img src="/img/items/' + k + (small ? '-s' : '') + '.webp" alt="" draggable="false" data-k="' + k + '">';
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.dataset.k) t.outerHTML = woodSVG(SVGS[t.dataset.k] ? t.dataset.k : 'log');
  }, true);
  cat = KINDS.find((x) => x.id === kind).cat;

  // ---------------------------------------------------------------- naam
  let myName = '';
  try { myName = localStorage.getItem('haardvuur.name') || ''; } catch (e) { /* geen opslag */ }
  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16);
  function showName() { $('#meName').textContent = myName || 'Naam?'; }
  function askName() {
    const sheet = $('#nameSheet'), input = $('#nameInput');
    input.value = myName; sheet.hidden = false;
    setTimeout(() => input.focus(), 150);
  }
  $('#nameForm').addEventListener('submit', (e) => {
    e.preventDefault();
    myName = cleanName($('#nameInput').value);
    try { localStorage.setItem('haardvuur.name', myName); } catch (err) { /* geen opslag */ }
    $('#nameSheet').hidden = true;
    showName();
    send({ t: 'name', name: myName });
  });
  $('#nameSkip').addEventListener('click', () => { $('#nameSheet').hidden = true; });
  $('#meChip').addEventListener('click', askName);
  showName();
  if (!myName) askName();

  for (const [id, label] of CATS) {
    const t = document.createElement('button');
    t.type = 'button'; t.dataset.cat = id; t.textContent = label;
    t.addEventListener('click', () => selectCat(id));
    cats.appendChild(t);
  }
  for (const k of KINDS) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.kind = k.id; b.dataset.cat = k.cat;
    b.innerHTML = '<span class="ico">' + img(k.id, true) + '</span>' + k.label;
    b.addEventListener('click', () => selectKind(k.id));
    nav.appendChild(b);
  }

  function selectCat(id) {
    cat = id;
    for (const t of cats.children) t.classList.toggle('on', t.dataset.cat === id);
    for (const b of nav.children) b.hidden = b.dataset.cat !== id;
  }

  function selectKind(id) {
    kind = id;
    try { localStorage.setItem('haardvuur.kind', id); } catch (e) { /* geen opslag */ }
    for (const b of nav.children) b.classList.toggle('on', b.dataset.kind === id);
    if (!busy) freshWood(true);
  }
  selectCat(cat);

  function freshWood(animate) {
    wood.className = 'photo';
    wood.innerHTML = img(kind, false);
    wood.style.opacity = '1';
    // eigenschappen van de houtsoort
    const k = KINDS.find((x) => x.id === kind), pe = $('#props');
    $('#hintText').textContent = k.roast ? 'Swipe omhoog om het boven het vuur te houden' : 'Swipe omhoog om het op het vuur te gooien';
    if (k.p) {
      const bar = (n) => '<span class="dots">' + '●'.repeat(n) + '<i>' + '●'.repeat(5 - n) + '</i></span>';
      pe.innerHTML = '<b>' + k.label + '</b><span class="pinfo">' + k.info + '</span>' +
        '<span class="prow"><span>Brandduur ' + bar(k.p[0]) + '</span><span>Hitte ' + bar(k.p[1]) + '</span><span>Vonken ' + bar(k.p[2]) + '</span></span>';
      pe.hidden = false;
    } else if (k.info) {
      pe.innerHTML = '<b>' + k.label + '</b><span class="pinfo">' + k.info + '</span>';
      pe.hidden = false;
    } else pe.hidden = true;
    if (!animate) { wood.style.transition = 'none'; wood.style.transform = ''; return; }
    wood.style.transition = 'none';
    wood.style.transform = 'translateY(60vh)';
    void wood.offsetWidth;
    wood.style.transition = 'transform .45s cubic-bezier(.2,1.25,.4,1)';
    wood.style.transform = '';
  }

  function setStatus(s) {
    status = s;
    $('#dot').className = 'dot' + (s === 'ok' ? ' ok' : s === 'offline' || s === 'notv' ? ' bad' : '');
    $('#statusText').textContent = {
      connecting: 'Verbinden…',
      ok: 'Verbonden met de haard',
      notv: 'Geen haard met deze code',
      offline: 'Verbinding kwijt, opnieuw proberen…',
    }[s];
  }

  function setLevel(l) {
    $('#meterFill').style.width = Math.round(6 + l * 94) + '%';
    $('#meterText').textContent = l < 0.1 ? 'Bijna uit!' : l < 0.35 ? 'Smeult' : l < 0.7 ? 'Knus' : 'Laaiend';
    $('#glow').style.opacity = (0.15 + 0.85 * l).toFixed(2);
  }

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------------------------------------------------------------- swipen
  let drag = null;

  stage.addEventListener('pointerdown', (e) => {
    if (busy || drag) return;
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* oud toestel */ }
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, pts: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }] };
    wood.style.transition = 'transform .08s linear';
  });

  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.pts.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    while (drag.pts.length > 2 && e.timeStamp - drag.pts[0].t > 110) drag.pts.shift();
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    wood.style.transform = 'translate(' + dx + 'px,' + Math.min(dy, 50) + 'px) rotate(' + clamp(dx / 10, -25, 25) + 'deg) scale(' + (1 - Math.max(0, -dy) / 1800).toFixed(3) + ')';
  });

  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    const first = d.pts[0], last = d.pts[d.pts.length - 1];
    const dt = Math.max(8, last.t - first.t);
    const vx = (last.x - first.x) / dt, vy = (last.y - first.y) / dt;   // px per ms
    const dx = last.x - d.x0, dy = last.y - d.y0;
    const h = stage.clientHeight, w = stage.clientWidth;
    const isThrow = (vy < -0.45 && dy < -40) || dy < -h * 0.4;

    const k = KINDS.find((x) => x.id === kind);
    const wait = k.cool ? k.cool - (Date.now() - (lastThrow[kind] || 0)) : 0;
    if (isThrow && status === 'ok' && wait > 0) {
      toast('Nog ' + Math.ceil(wait / 1000) + ' s geduld voor de volgende ' + k.label.toLowerCase() + '…');
    } else if (isThrow && status === 'ok' && k.roast && roasting) {
      toast('Haal eerst je ' + roasting.label.toLowerCase() + ' uit het vuur');
    } else if (isThrow && status === 'ok') {
      throwIt({
        aim: clamp(((last.x - stage.getBoundingClientRect().left - w / 2) / (w / 2)) * 0.6 + vx * 0.35, -1, 1),
        power: clamp((-vy - 0.3) / 2.2, 0.15, 1),
        spin: clamp(vx * 0.8, -1, 1),
      }, dx, vx);
      return;
    }
    if (isThrow && status !== 'ok') toast(status === 'notv' ? 'De haard is niet verbonden. Staat de haard-pagina open op de tv?' : 'Nog niet verbonden, even geduld…');
    wood.style.transition = 'transform .4s cubic-bezier(.3,1.6,.5,1)';
    wood.style.transform = '';
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  function throwIt(p, dx, vx) {
    busy = true;
    send({ t: 'throw', kind, aim: +p.aim.toFixed(3), power: +p.power.toFixed(3), spin: +p.spin.toFixed(3) });
    lastThrow[kind] = Date.now();
    const k = KINDS.find((x) => x.id === kind);
    if (k.roast) startRoasting(k);
    if (k.cool) {
      const b = nav.querySelector('[data-kind="' + kind + '"]');
      b.style.setProperty('--cool', k.cool + 'ms');
      b.classList.remove('cooling'); void b.offsetWidth; b.classList.add('cooling');
    }
    if (navigator.vibrate) navigator.vibrate(18);
    const h = stage.clientHeight;
    wood.style.transition = 'transform .42s cubic-bezier(.15,.6,.35,1), opacity .42s ease-in';
    wood.style.transform = 'translate(' + Math.round(dx + vx * 160) + 'px,' + Math.round(-h * 1.05) + 'px) rotate(' + Math.round(p.spin * 260) + 'deg) scale(.3)';
    wood.style.opacity = '0';
    const glow = $('#glow');
    glow.classList.remove('flash'); void glow.offsetWidth; glow.classList.add('flash');
    $('#hint').classList.add('gone');
    count++;
    $('#counter').textContent = 'Je gooide al ' + count + (count === 1 ? ' ding' : ' dingen') + ' op het vuur';
    setTimeout(() => {
      freshWood(true);
      setTimeout(() => { busy = false; }, 220);
    }, 450);
  }

  // ---------------------------------------------------------------- roosteren
  // Na het swipen hangt de stok boven het vuur op de tv. Met de knop haal je hem eruit; na de
  // maximale tijd haalt de tv hem zelf weg (dan is hij toch verkoold).
  const pullBtn = $('#pullBtn');
  let roasting = null, roastStart = 0, roastTimer = 0;
  function startRoasting(k) {
    roasting = k; roastStart = Date.now();
    pullBtn.hidden = false;
    tickRoast();
  }
  function tickRoast() {
    if (!roasting) return;
    const sec = Math.floor((Date.now() - roastStart) / 1000);
    if (sec > roasting.roast + 1) { stopRoasting(); return; }
    $('#pullTime').textContent = sec + ' s boven het vuur';
    roastTimer = setTimeout(tickRoast, 250);
  }
  function stopRoasting() { roasting = null; clearTimeout(roastTimer); pullBtn.hidden = true; }
  pullBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  pullBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    send({ t: 'pull' });
    stopRoasting();
    toast('Kijk op de tv hoe het gelukt is!');
    if (navigator.vibrate) navigator.vibrate(12);
  });

  // ---------------------------------------------------------------- verbinding
  let ws = null, retry = 0, pingTimer = 0;

  function send(msg) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  }

  function connect() {
    if (ws && ws.readyState <= 1) return;
    setStatus('connecting');
    try {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/' + room + '?role=phone');
    } catch (e) { setTimeout(connect, 2000); return; }
    ws.onopen = () => {
      retry = 0;
      if (myName) send({ t: 'name', name: myName });
      clearInterval(pingTimer);
      pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'status') setStatus(m.tvs > 0 ? 'ok' : 'notv');
      else if (m.t === 'fire') { setLevel(m.level); if (Date.now() - zoomAt > 1200) showZoom(m.zoom); }
    };
    ws.onclose = () => {
      clearInterval(pingTimer);
      setStatus('offline');
      setTimeout(connect, Math.min(10000, 700 * Math.pow(2, retry++)));
    };
  }

  // Telefoon was even vergrendeld? Meteen opnieuw verbinden.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (!ws || ws.readyState > 1)) { retry = 0; connect(); }
  });

  // ---------------------------------------------------------------- in- en uitzoomen op het vuur
  // De tv is de baas: ze stuurt mee of er ingezoomd is, zodat de knop op elke telefoon klopt.
  let zoomed = false, zoomAt = 0;
  const zoomBtn = $('#zoomBtn');
  function showZoom(on) {
    zoomed = !!on;
    zoomBtn.classList.toggle('on', zoomed);
    zoomBtn.setAttribute('aria-pressed', String(zoomed));
    $('#zoomText').textContent = zoomed ? 'Uitzoomen' : 'Inzoomen';
  }
  zoomBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  zoomBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (status !== 'ok') { toast('Nog niet verbonden met de haard.'); return; }
    if (Date.now() - zoomAt < 300) return;
    zoomAt = Date.now();
    showZoom(!zoomed);
    send({ t: 'zoom', on: zoomed });
    if (navigator.vibrate) navigator.vibrate(12);
  });

  // ---------------------------------------------------------------- blazen in de microfoon
  let mic = null;
  const blowBtn = $('#blowBtn'), blowSheet = $('#blowSheet'), blowFill = $('#blowFill');
  async function startBlow() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('Blazen werkt enkel via de beveiligde (https) link.');
      return;
    }
    if (status !== 'ok') { toast('Nog niet verbonden met de haard.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      // blazen geeft vooral laag geruis: daar luisteren we naar
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      src.connect(lp); lp.connect(an);
      mic = { stream, ctx, an, buf: new Float32Array(an.fftSize), base: 0, t0: performance.now(), last: 0 };
      blowSheet.hidden = false;
      if (navigator.vibrate) navigator.vibrate(10);
      requestAnimationFrame(blowLoop);
    } catch (e) {
      toast('Geen toegang tot de microfoon. Sta het toe in je browser en probeer opnieuw.');
    }
  }
  function blowLoop(now) {
    if (!mic) return;
    mic.an.getFloatTimeDomainData(mic.buf);
    let sum = 0;
    for (let i = 0; i < mic.buf.length; i++) sum += mic.buf[i] * mic.buf[i];
    const rms = Math.sqrt(sum / mic.buf.length);
    // de eerste halve seconde: achtergrondgeluid meten
    if (now - mic.t0 < 500) { mic.base = Math.max(mic.base, rms); blowFill.style.width = '0%'; }
    else {
      const s = clamp((rms - mic.base * 1.3 - 0.01) / 0.12, 0, 1);
      blowFill.style.width = Math.round(s * 100) + '%';
      if (s > 0.06 && now - mic.last > 100) { mic.last = now; send({ t: 'blow', s: +s.toFixed(2) }); }
    }
    if (now - mic.t0 > 45000) { stopBlow(); return; }
    requestAnimationFrame(blowLoop);
  }
  function stopBlow() {
    if (!mic) return;
    mic.stream.getTracks().forEach((t) => t.stop());
    mic.ctx.close().catch(() => {});
    mic = null;
    blowSheet.hidden = true;
  }
  blowBtn.addEventListener('click', (e) => { e.stopPropagation(); mic ? stopBlow() : startBlow(); });
  blowBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  $('#blowStop').addEventListener('click', stopBlow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') stopBlow(); });

  selectKind(kind);
  connect();

  // ---------------------------------------------------------------- code invoeren
  function showJoin() {
    $('#join').hidden = false;
    const input = $('#codeInput'), err = $('#joinErr');
    input.addEventListener('input', () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      err.textContent = '';
    });
    $('#joinForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const c = input.value.toUpperCase();
      if (CODE_RE.test(c)) { location.href = '/' + c; return; }
      err.textContent = /[IO]/.test(c) ? 'Er zit nooit een I of O in de code. Kijk nog eens op de tv.' : 'De code bestaat uit 4 letters.';
    });
    setTimeout(() => input.focus(), 300);
  }
})();
