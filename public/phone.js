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

  const woodSVG = (k) => (k === 'sticks' ? sticksSVG() : k === 'cone' ? coneSVG() : logSVG());

  // ---------------------------------------------------------------- opbouw
  $('#app').hidden = false;
  $('#roomCode').textContent = room;
  document.title = 'Haardvuur · ' + room;

  const KINDS = [
    { id: 'log', label: 'Blok hout' },
    { id: 'sticks', label: 'Takken' },
    { id: 'cone', label: 'Dennenappel' },
  ];
  const stage = $('#stage'), wood = $('#wood'), nav = $('#kinds');
  let kind = 'log', busy = false, count = 0, status = 'connecting';
  try { const k = localStorage.getItem('haardvuur.kind'); if (KINDS.some((x) => x.id === k)) kind = k; } catch (e) { /* geen opslag */ }

  for (const k of KINDS) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.kind = k.id;
    b.innerHTML = '<span class="ico">' + woodSVG(k.id) + '</span>' + k.label;
    b.addEventListener('click', () => selectKind(k.id));
    nav.appendChild(b);
  }

  function selectKind(id) {
    kind = id;
    try { localStorage.setItem('haardvuur.kind', id); } catch (e) { /* geen opslag */ }
    for (const b of nav.children) b.classList.toggle('on', b.dataset.kind === id);
    if (!busy) freshWood(true);
  }

  function freshWood(animate) {
    wood.className = kind === 'cone' ? 'cone' : '';
    wood.innerHTML = woodSVG(kind);
    wood.style.opacity = '1';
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

    if (isThrow && status === 'ok') {
      throwIt({
        aim: clamp(((last.x - stage.getBoundingClientRect().left - w / 2) / (w / 2)) * 0.6 + vx * 0.35, -1, 1),
        power: clamp((-vy - 0.3) / 2.2, 0.15, 1),
        spin: clamp(vx * 0.8, -1, 1),
      }, dx, vx);
      return;
    }
    if (isThrow) toast(status === 'notv' ? 'De haard is niet verbonden. Staat de haard-pagina open op de tv?' : 'Nog niet verbonden, even geduld…');
    wood.style.transition = 'transform .4s cubic-bezier(.3,1.6,.5,1)';
    wood.style.transform = '';
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  function throwIt(p, dx, vx) {
    busy = true;
    send({ t: 'throw', kind, aim: +p.aim.toFixed(3), power: +p.power.toFixed(3), spin: +p.spin.toFixed(3) });
    if (navigator.vibrate) navigator.vibrate(18);
    const h = stage.clientHeight;
    wood.style.transition = 'transform .42s cubic-bezier(.15,.6,.35,1), opacity .42s ease-in';
    wood.style.transform = 'translate(' + Math.round(dx + vx * 160) + 'px,' + Math.round(-h * 1.05) + 'px) rotate(' + Math.round(p.spin * 260) + 'deg) scale(.3)';
    wood.style.opacity = '0';
    const glow = $('#glow');
    glow.classList.remove('flash'); void glow.offsetWidth; glow.classList.add('flash');
    $('#hint').classList.add('gone');
    count++;
    $('#counter').textContent = count + (count === 1 ? ' stuk' : ' stukken') + ' hout op het vuur gegooid';
    setTimeout(() => {
      freshWood(true);
      setTimeout(() => { busy = false; }, 220);
    }, 450);
  }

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
      clearInterval(pingTimer);
      pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'status') setStatus(m.tvs > 0 ? 'ok' : 'notv');
      else if (m.t === 'fire') setLevel(m.level);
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
