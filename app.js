(() => {
  'use strict';

  /* ============================================================
     Content — edit these sentences freely.
     Every phrase renders as one centered line at the same cap size.
     accent: [start, end) character ranges in pure white.
     ============================================================ */
  const PHRASES = [
    { text: 'Hi there!', accent: [[0, 9]] },
    { text: 'I’m Andre Kurnia — call me Dre.', accent: [[4, 16]], lines: ['I’m Andre Kurnia', '— call me Dre.'] },
    { text: 'Architecting secure cloud foundations.', accent: [[20, 37]], lines: ['Architecting secure', 'cloud foundations.'] },
    { text: 'Designing and building useful AI experiences.', accent: [[30, 44]], lines: ['Designing and building', 'useful AI experiences.'] },
    { text: '6+ years shaping systems from idea to impact.', accent: [[30, 44]], lines: ['6+ years shaping systems', 'from idea to impact.'] },
    { text: 'Step into my world ↓', accent: [[10, 20]] },
  ];

  /* opening greeting cycles through these via the glitch overlay (first one is the default) */
  const GREETINGS = [
    'HI THERE!',        // English
    'HALO SEMUA!',      // Bahasa Indonesia
    '¡HOLA!',           // Spanish
    'BONJOUR!',         // French
    'OLÁ!',             // Portuguese
    'ПРИВЕТ!',          // Russian
    'مرحباً',            // Arabic
    '你好!',             // Mandarin
    'नमस्ते!',            // Hindi
    'こんにちは!',        // Japanese
  ];
  const GREET_COMPACT = new Set([6, 7, 8, 9]);   // scripts that need tighter tracking

  const N = PHRASES.length;   // phrases rest at p = 0 .. N-1
  const LAST = N - 1;
  const END = N;              // p = N -> dashboard

  const INK = [0.839, 0.839, 0.831];      // #d6d6d4 soft white
  const ACCENT = [1.0, 1.0, 1.0];         // pure white

  /* ---------------- helpers ---------------- */
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- DOM ---------------- */
  const canvas = $('#stage');
  const dash = $('#dashboard');
  const hud = $('.hud');
  const btnBack = $('#btnBack');
  const flatEl = $('#flat');
  const glitchEl = $('#glitch');
  const gMain = $('#gMain');
  const gGhost = $('#gGhost');
  const locCity = $('#locCity');
  const locTime = $('#locTime');
  const ambCanvas = document.getElementById('ambField');

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) root.classList.add('motion');

  /* ---------------- location + time (top-left) — always Jakarta ---------------- */
  function initLocaleClock() {
    if (locCity) locCity.textContent = 'Jakarta, Indonesia';
    let fmt = null;
    try { fmt = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Jakarta' }); } catch (e) {}
    const tick = () => {
      let h = '12', m = '00', p = 'AM';
      if (fmt) {
        try {
          for (const pt of fmt.formatToParts(new Date())) {
            if (pt.type === 'hour') h = pt.value;
            else if (pt.type === 'minute') m = pt.value;
            else if (pt.type === 'dayPeriod') p = pt.value;
          }
        } catch (e) { fmt = null; }
      }
      if (!fmt) {
        const d = new Date(Date.now() + 7 * 3600000);
        const hh = d.getUTCHours();
        h = String(hh % 12 || 12).padStart(2, '0');
        m = String(d.getUTCMinutes()).padStart(2, '0');
        p = hh >= 12 ? 'PM' : 'AM';
      }
      if (locTime) {
        locTime.textContent = h + ':' + m + ' ' + p;
        locTime.setAttribute('datetime', new Date().toISOString());
      }
    };
    tick();
    setInterval(tick, 1000);
  }
  initLocaleClock();

  /* ---------------- terminal caret cursor ---------------- */
  const cursorEl = $('#cursor');
  const cursorRing = $('#cursorRing');
  function initCursor() {
    if (!cursorEl) return;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    root.classList.add('has-cursor');
    let shown = false, hot = false, rafC = 0, cx = -100, cy = -100, tagNow = '';
    let rx = -100, ry = -100, rafR = 0;
    const useRing = !!cursorRing && !reduceMotion;
    const cursorTag = $('#cursorTag');
    const paint = () => { rafC = 0; cursorEl.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)'; };
    const paintRing = () => {
      rafR = 0;
      rx += (cx - rx) * 0.16; ry += (cy - ry) * 0.16;
      cursorRing.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0) translate(-50%,-50%)';
      if (Math.abs(cx - rx) > 0.2 || Math.abs(cy - ry) > 0.2) rafR = requestAnimationFrame(paintRing);
    };
    const kickRing = () => { if (useRing && !rafR) rafR = requestAnimationFrame(paintRing); };
    const isHot = (t) => !!(t && t.closest && t.closest('a, button, [data-hot]'));
    const setHot = (h) => {
      if (h === hot) return;
      hot = h;
      cursorEl.classList.toggle('hot', h);
      if (useRing) cursorRing.classList.toggle('hot', h);
    };
    const setTag = (v) => {
      const s = v || '';
      if (s === tagNow) return;
      tagNow = s;
      if (cursorTag) cursorTag.textContent = s;
      cursorEl.classList.toggle('tag-on', !!s);
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      cx = e.clientX; cy = e.clientY;
      if (!shown) {
        shown = true;
        rx = cx; ry = cy;
        cursorEl.classList.add('on');
        if (useRing) { cursorRing.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0) translate(-50%,-50%)'; cursorRing.classList.add('on'); }
      }
      setHot(isHot(e.target));
      const tg = e.target && e.target.closest ? e.target.closest('[data-cursor]') : null;
      setTag(tg ? tg.getAttribute('data-cursor') : '');
      if (!rafC) rafC = requestAnimationFrame(paint);
      kickRing();
    }, { passive: true });
    addEventListener('pointerdown', (e) => {
      if (!e.pointerType || e.pointerType === 'mouse') {
        cursorEl.classList.add('down');
        if (useRing) cursorRing.classList.add('down');
      }
    }, { passive: true });
    addEventListener('pointerup', () => {
      cursorEl.classList.remove('down');
      if (useRing) cursorRing.classList.remove('down');
    }, { passive: true });
    const hide = () => {
      shown = false; setTag('');
      cursorEl.classList.remove('on', 'down');
      if (useRing) cursorRing.classList.remove('on', 'down');
    };
    document.documentElement.addEventListener('mouseleave', hide);
    addEventListener('blur', hide);
  }
  initCursor();

  /* ---------------- dashboard motion ---------------- */
  const fieldCanvas = $('#heroField');
  const roleSlot = $('.d-role-slot');
  const roleWord = $('#roleWord');
  const bootEl = $('#boot');
  const bootWord = $('#bootWord');
  const bootPct = $('#bootPct');
  const bootLine = $('#bootLine');
  const eggEl = $('#egg');
  const eggBtn = $('#eggBtn');
  const dashProg = $('#dashProg');
  const ROLE_WORDS = ['AI applications', 'cloud platforms', 'GPU infrastructure', 'DevSecOps pipelines', 'enterprise AI platforms'];
  const CAP_ROMAN = ['i', 'ii', 'iii', 'iv'];
  const BOOT_WORDS = ['HALLO', 'HELLO', 'BONJOUR', 'HOLA', '你好', 'こんにちは', '안녕하세요', 'HALO', 'SALAM', 'HELLO'];
  let dyna = false;   // JS motion engine active (motion allowed + WebGL path)

  /* split a line of text into per-character spans (hero title) */
  function splitChars(el) {
    const nodes = Array.from(el.childNodes);
    el.textContent = '';
    let i = 0;
    for (const n of nodes) {
      if (n.nodeType === 3) {
        for (const ch of Array.from(n.textContent)) {
          if (/\s/.test(ch)) { el.appendChild(document.createTextNode(ch)); continue; }
          const s = document.createElement('span'); s.className = 'ch';
          const c = document.createElement('span'); c.className = 'chi'; c.style.setProperty('--i', i++);
          c.textContent = ch; s.appendChild(c); el.appendChild(s);
        }
      } else if (n.nodeType === 1) {
        const s = document.createElement('span'); s.className = 'ch';
        const c = document.createElement('span'); c.className = 'chi'; c.style.setProperty('--i', i++);
        c.appendChild(n); s.appendChild(c); el.appendChild(s);
      }
    }
  }

  /* split copy into masked word spans (staggered rise on reveal) */
  function splitWords(el) {
    const nodes = Array.from(el.childNodes);
    el.textContent = '';
    let i = 0;
    for (const n of nodes) {
      if (n.nodeType === 3) {
        const parts = n.textContent.split(/(\s+)/);
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(' ')); continue; }
          const w = document.createElement('span'); w.className = 'wd';
          const wi = document.createElement('span'); wi.className = 'wi'; wi.style.setProperty('--i', i++);
          wi.textContent = part; w.appendChild(wi); el.appendChild(w);
        }
      } else if (n.nodeType === 1) {
        el.appendChild(n);
      }
    }
    el.classList.add('split-el');
  }

  /* split display headings into per-character spans for the typed reveal */
  function splitType(el) {
    if (reduceMotion || root.classList.contains('flat') || !('IntersectionObserver' in window)) return;
    el._orig = el.innerHTML;
    const nodes = Array.from(el.childNodes);
    const chars = [];
    el.textContent = '';
    for (const n of nodes) {
      if (n.nodeType === 3) {
        for (const ch of Array.from(n.textContent)) {
          const s = document.createElement('span'); s.className = 'tch'; s.textContent = ch;
          el.appendChild(s); chars.push(s);
        }
      } else {
        el.appendChild(n);
      }
    }
    if (!chars.length) return;
    el._tch = chars;
    el.classList.add('tw');
  }
  function typeHeading(el) {
    if (!dyna || !el._tch || el._typed) return;
    el._typed = true;
    const chars = el._tch, n = chars.length;
    const caret = document.createElement('i');
    caret.className = 'tcaret'; caret.setAttribute('aria-hidden', 'true');
    el.classList.add('typing');
    el.appendChild(caret);
    const place = (c) => {
      const cr = c.getBoundingClientRect(), er = el.getBoundingClientRect();
      caret.style.transform = 'translate(' + (cr.right - er.left) + 'px,' + (cr.top - er.top) + 'px)';
      caret.style.height = cr.height + 'px';
    };
    place(chars[0]);
    const step = clamp(1000 / n, 11, 30);
    const t0 = performance.now() + 160;
    let shown = 0;
    const tick = (now) => {
      const k = now < t0 ? 0 : Math.min(n, Math.floor((now - t0) / step) + 1);
      if (k > shown) {
        for (let i = shown; i < k; i++) chars[i].classList.add('on');
        shown = k;
        place(chars[k - 1]);
      }
      if (k < n) { requestAnimationFrame(tick); return; }
      caret.classList.add('off');
      setTimeout(() => {
        if (caret.parentNode) caret.parentNode.removeChild(caret);
        el.classList.remove('typing');
        if (el._orig != null) el.innerHTML = el._orig;
        el.classList.add('t-done');
      }, 860);
    };
    requestAnimationFrame(tick);
  }

  /* hero ASCII flow field (replaces the old orb canvas) */
  let fCtx = null, fRaf = 0, fW = 0, fH = 0, fDpr = 1, fVis = true, fRunning = false;
  let fPx = -999, fPy = -999, fT0 = 0;
  let fKickT = 0, fKick = 0;          // scroll-velocity energy (0..1)
  const fRips = [];                   // click ripples
  function fieldResize() {
    if (!fieldCanvas) return false;
    const r = fieldCanvas.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w < 4 || h < 4) return false;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (w === fW && h === fH && dpr === fDpr) return true;
    fW = w; fH = h; fDpr = dpr;
    fieldCanvas.width = Math.round(w * dpr); fieldCanvas.height = Math.round(h * dpr);
    fCtx = fieldCanvas.getContext('2d');
    if (fCtx) fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  function drawField(t, absNow) {
    if (!fCtx || fW < 4) return;
    const fInk = root.dataset.theme === 'dark' ? '242,242,240' : '17,18,20';
    fCtx.clearRect(0, 0, fW, fH);
    const step = 22;
    const cols = Math.ceil(fW / step) + 1, rows = Math.ceil(fH / step) + 1;
    fCtx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
    fCtx.textAlign = 'center'; fCtx.textBaseline = 'middle';
    const tt = t * 0.00045;
    const kick = fKick;
    const rips = fRips.length;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * step, y = j * step;
        let px = x + Math.sin(y * 0.045 + tt * 3.1) * 7 + Math.sin(y * 0.03 + tt * 5.2) * 9 * kick;
        let py = y + Math.cos(x * 0.05 - tt * 2.6) * 6 + Math.sin(x * 0.028 + tt * 6) * 11 * kick;
        let a = 0.10 + 0.08 * Math.sin(i * 0.55 + j * 0.4 + tt * 5) + 0.05 * kick;
        let ch = '·';
        const r = Math.sin(i * 0.38 + j * 0.52 + Math.sin(tt * 2 + j * 0.21) * 1.4);
        if (r > 0.55) ch = '×'; else if (r > 0.1) ch = '+'; else if (r < -0.65) ch = ':';
        if (fPx > -500) {
          const dx = x - fPx, dy = y - fPy, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 130) {
            const k = 1 - d / 130;
            a += k * 0.34;
            px += (dx / (d + 0.001)) * k * 10;
            py += (dy / (d + 0.001)) * k * 10;
            if (k > 0.5) ch = '×';
          }
        }
        for (let q = 0; q < rips; q++) {
          const rip = fRips[q];
          const age = (absNow - rip.t0) / 780;
          if (age < 0 || age >= 1) continue;
          const ex = x - rip.x, ey = y - rip.y, ed = Math.sqrt(ex * ex + ey * ey);
          const band = Math.abs(ed - (16 + age * 430));
          if (band < 30) {
            const kk = (1 - band / 30) * (1 - age);
            a += kk * 0.42;
            px += (ex / (ed + 1)) * kk * 10;
            py += (ey / (ed + 1)) * kk * 10;
            if (kk > 0.42) ch = '×';
          }
        }
        if (a < 0.015) continue;
        fCtx.fillStyle = 'rgba(' + fInk + ',' + Math.min(1, a).toFixed(3) + ')';
        fCtx.fillText(ch, px, py);
      }
    }
  }
  function pruneRips(now) {
    for (let q = fRips.length - 1; q >= 0; q--) if (now - fRips[q].t0 > 820) fRips.splice(q, 1);
  }
  function fieldFrame(now) {
    if (!fRunning) return;
    fRaf = requestAnimationFrame(fieldFrame);
    if (!fVis || document.visibilityState !== 'visible') return;
    if (!fT0) fT0 = now;
    fKick += (fKickT - fKick) * 0.09;
    pruneRips(now);
    if (fieldResize()) drawField(now - fT0, now);
  }
  addEventListener('pointermove', (e) => {
    if (!fieldCanvas || !fRunning) return;
    const r = fieldCanvas.getBoundingClientRect();
    if (r.width < 2) return;
    fPx = e.clientX - r.left; fPy = e.clientY - r.top;
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (!dashOpen || !fieldCanvas || !fRunning || reduceMotion) return;
    const r = fieldCanvas.getBoundingClientRect();
    if (r.width < 2 || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    fRips.push({ x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now() });
    if (fRips.length > 3) fRips.shift();
  }, { passive: true });
  if ('IntersectionObserver' in window && fieldCanvas) {
    new IntersectionObserver((en) => { fVis = en[0].isIntersecting; }, { root: dash, threshold: 0.01 }).observe(fieldCanvas);
  }

  /* rotating role line */
  let roleT = 0, roleI = 0, roleBusy = false;
  function nextRole() {
    if (!roleWord || !roleSlot || roleBusy || !fVis) return;
    roleBusy = true;
    const oldW = roleSlot.offsetWidth;
    roleWord.classList.remove('in');
    roleWord.classList.add('out');
    roleSlot.style.width = oldW + 'px';
    setTimeout(() => {
      roleI = (roleI + 1) % ROLE_WORDS.length;
      roleWord.textContent = ROLE_WORDS[roleI];
      roleWord.classList.remove('out');
      const newW = roleWord.offsetWidth;
      void roleWord.offsetWidth;
      roleSlot.style.width = newW + 'px';
      roleWord.classList.add('in');
      setTimeout(() => { roleSlot.style.width = ''; roleBusy = false; }, 480);
    }, 370);
  }
  function startRole() {
    if (!roleWord || reduceMotion || root.classList.contains('flat')) return;
    clearInterval(roleT);
    roleT = setInterval(nextRole, 2600);
  }
  function stopRole() { clearInterval(roleT); roleT = 0; }

  function startField() {
    if (!fieldCanvas) return;
    fRunning = true; fT0 = 0;
    if (root.classList.contains('flat') || reduceMotion) {
      fRunning = false;
      if (fieldResize()) drawField(0, performance.now());
      return;
    }
    if (!fRaf) { fieldResize(); fRaf = requestAnimationFrame(fieldFrame); }
    startRole();
  }
  function stopField() {
    fRunning = false; fT0 = 0; fPx = -999; fPy = -999;
    fKick = 0; fKickT = 0; fRips.length = 0;
    if (fRaf) { cancelAnimationFrame(fRaf); fRaf = 0; }
    stopRole();
  }
  function repaintField() {
    if (!fCtx || fW < 4) return;
    if (fRunning && fT0) drawField(performance.now() - fT0, performance.now());
    else if (!fRunning) drawField(0, performance.now());
  }

  /* ---------------- ambient drafting field (dashboard background) ---------------- */
  let ambCtx = null, ambW = 0, ambH = 0, ambDpr = 1, ambT0 = 0, ambSeeded = false;
  let ambPx = -9999, ambPy = -9999, ambIn = false;
  const AMB_CELL = 108, AMB_DOT = 27;
  const ambGlyphs = [], ambPulses = [];
  function ambSeed() {
    const rnd = mulberry32(0x5eed26);
    ambGlyphs.length = 0; ambPulses.length = 0;
    for (let i = 0; i < 16; i++) {
      ambGlyphs.push({
        x: rnd(), y: rnd(), s: 7 + rnd() * 12, t: i % 5,
        vx: (rnd() - 0.5) * 14, vy: (rnd() - 0.5) * 12,
        vr: (rnd() - 0.5) * 0.5, r: rnd() * Math.PI * 2,
        a: 0.11 + rnd() * 0.13, dep: 0.35 + rnd() * 0.9, green: i % 5 === 0,
      });
    }
    for (let i = 0; i < 14; i++) {
      ambPulses.push({
        lane: 1 + Math.floor(rnd() * 9), horiz: i % 2 === 0,
        pos: rnd(), spd: 34 + rnd() * 62, dir: rnd() < 0.5 ? -1 : 1,
        len: 26 + rnd() * 54, green: i % 3 === 0,
      });
    }
    ambSeeded = true;
  }
  function ambInit() {
    if (!ambCanvas) return false;
    const w = Math.round(innerWidth), h = Math.round(innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 1.25);
    if (w === ambW && h === ambH && dpr === ambDpr && ambCtx) return true;
    ambW = w; ambH = h; ambDpr = dpr;
    ambCanvas.width = Math.round(w * dpr); ambCanvas.height = Math.round(h * dpr);
    ambCtx = ambCanvas.getContext('2d');
    if (ambCtx) ambCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  function ambDraw(now, vel) {
    if (!ambCtx || ambW < 4) return;
    if (!ambSeeded) ambSeed();
    const ctx = ambCtx, W = ambW, H = ambH;
    const dark = root.dataset.theme === 'dark';
    const ink = dark ? '242,242,240' : '17,18,20';
    const grn = dark ? '0,230,118' : '0,150,66';
    const t = Math.max(0, (now - ambT0) / 1000);
    const sy = dash.scrollTop || 0;
    const mod = (v, m) => ((v % m) + m) % m;
    const offY = -mod(sy * 0.22, AMB_CELL);
    const offX = -mod(sy * 0.05, AMB_CELL);
    ctx.clearRect(0, 0, W, H);

    /* dot lattice — slides with scroll */
    ctx.fillStyle = 'rgba(' + ink + ',' + (dark ? 0.13 : 0.12) + ')';
    const dx0 = mod(offX, AMB_DOT) - AMB_DOT, dy0 = mod(offY, AMB_DOT) - AMB_DOT;
    for (let y = dy0; y < H + 2; y += AMB_DOT) {
      for (let x = dx0; x < W + 2; x += AMB_DOT) ctx.fillRect(x, y, 1, 1);
    }
    /* registration crosses on the coarse grid */
    ctx.strokeStyle = 'rgba(' + ink + ',' + (dark ? 0.22 : 0.17) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const cx0 = mod(offX, AMB_CELL) - AMB_CELL, cy0 = mod(offY, AMB_CELL) - AMB_CELL;
    for (let y = cy0; y < H + AMB_CELL; y += AMB_CELL) {
      for (let x = cx0; x < W + AMB_CELL; x += AMB_CELL) {
        if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
        ctx.moveTo(x - 4, y + 0.5); ctx.lineTo(x + 5, y + 0.5);
        ctx.moveTo(x + 0.5, y - 4); ctx.lineTo(x + 0.5, y + 5);
      }
    }
    ctx.stroke();

    /* signal pulses riding the grid lines */
    ctx.lineWidth = 1.5;
    for (const p of ambPulses) {
      const span = (p.horiz ? W : H) + p.len * 2;
      const along = mod(p.pos * span + p.dir * p.spd * t, span) - p.len;
      const fixed = p.horiz
        ? mod(p.lane * AMB_CELL + offY, H + AMB_CELL) - AMB_CELL * 0.5
        : mod(p.lane * AMB_CELL + offX, W + AMB_CELL) - AMB_CELL * 0.5;
      ctx.strokeStyle = 'rgba(' + (p.green ? grn : ink) + ',' + (p.green ? (dark ? 0.55 : 0.42) : (dark ? 0.3 : 0.22)) + ')';
      ctx.beginPath();
      if (p.horiz) { ctx.moveTo(along, fixed); ctx.lineTo(along + p.len, fixed); }
      else { ctx.moveTo(fixed, along); ctx.lineTo(fixed, along + p.len); }
      ctx.stroke();
    }

    /* scan beam sweeping down */
    const by = mod(t * 34, H + 220) - 110;
    const tg = ctx.createLinearGradient(0, by - 70, 0, by);
    tg.addColorStop(0, 'rgba(' + grn + ',0)');
    tg.addColorStop(1, 'rgba(' + grn + ',0.035)');
    ctx.fillStyle = tg; ctx.fillRect(0, by - 70, W, 70);
    const lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(' + grn + ',0)');
    lg.addColorStop(0.18, 'rgba(' + grn + ',0.15)');
    lg.addColorStop(0.82, 'rgba(' + grn + ',0.15)');
    lg.addColorStop(1, 'rgba(' + grn + ',0)');
    ctx.fillStyle = lg; ctx.fillRect(0, by, W, 1);

    /* cursor spotlight */
    if (ambIn && ambPx > -2000) {
      const sg = ctx.createRadialGradient(ambPx, ambPy, 0, ambPx, ambPy, 240);
      sg.addColorStop(0, 'rgba(' + grn + ',0.09)');
      sg.addColorStop(1, 'rgba(' + grn + ',0)');
      ctx.fillStyle = sg; ctx.fillRect(ambPx - 240, ambPy - 240, 480, 480);
    }

    /* drifting drafting glyphs */
    for (const g of ambGlyphs) {
      const gx = mod(g.x * (W + 80) + g.vx * t, W + 80) - 40;
      const gy = mod(g.y * (H + 80) + g.vy * t + sy * 0.12 * g.dep - (vel || 0) * 0.016 * g.dep, H + 80) - 40;
      let a = g.a, mx = 0, my = 0;
      if (ambIn && ambPx > -2000) {
        const ddx = gx - ambPx, ddy = gy - ambPy, d = Math.sqrt(ddx * ddx + ddy * ddy);
        if (d < 200) {
          const k = 1 - d / 200;
          a = Math.min(0.6, a + k * 0.36);
          mx = (ddx / (d + 1)) * k * 14; my = (ddy / (d + 1)) * k * 14;
        }
      }
      const s = g.s + (mx || my ? Math.min(6, (Math.abs(mx) + Math.abs(my)) * 0.4) : 0);
      ctx.save();
      ctx.translate(gx + mx, gy + my);
      ctx.rotate(g.r + g.vr * t);
      ctx.strokeStyle = 'rgba(' + (g.green ? grn : ink) + ',' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (g.t === 0) { ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, 0); ctx.closePath(); }
      else if (g.t === 1) { ctx.moveTo(-s * 0.7, 0); ctx.lineTo(s * 0.7, 0); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.7); }
      else if (g.t === 2) { ctx.rect(-s * 0.62, -s * 0.62, s * 1.24, s * 1.24); }
      else if (g.t === 3) { ctx.moveTo(0, -s * 0.8); ctx.lineTo(s * 0.72, s * 0.52); ctx.lineTo(-s * 0.72, s * 0.52); ctx.closePath(); }
      else { for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3; const px2 = Math.cos(an) * s * 0.78, py2 = Math.sin(an) * s * 0.78; if (k) ctx.lineTo(px2, py2); else ctx.moveTo(px2, py2); } ctx.closePath(); }
      ctx.stroke();
      ctx.restore();
    }
  }
  function ambTick(now, vel) {
    if (!ambCanvas) return;
    if (reduceMotion) { ambFlat(); return; }
    if (!ambT0) ambT0 = now;
    if (ambInit()) ambDraw(now, vel);
  }
  function ambFlat() {
    if (!ambCanvas) return;
    if (!ambSeeded) ambSeed();
    if (!ambInit()) return;
    const key = (root.dataset.theme === 'dark' ? 'd' : 'l') + ambW + 'x' + ambH;
    if (ambCanvas._flatKey === key) return;
    ambCanvas._flatKey = key;
    if (!ambT0) ambT0 = performance.now();
    ambDraw(ambT0, 0);
  }
  addEventListener('pointermove', (e) => {
    if (!ambCanvas) return;
    ambPx = e.clientX; ambPy = e.clientY; ambIn = true;
  }, { passive: true });
  document.addEventListener('mouseleave', () => { ambIn = false; ambPx = -9999; ambPy = -9999; });

  /* ---------------- light / dark theme ---------------- */
  const themeTog = $('#themeTog');
  const THEME_KEY = 'ak-theme';
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  function storedTheme() {
    try { const v = localStorage.getItem(THEME_KEY); return v === 'dark' || v === 'light' ? v : ''; } catch (e) { return ''; }
  }
  function applyTheme(t, animate) {
    if (animate) {
      root.classList.add('theme-swap');
      clearTimeout(applyTheme._t);
      applyTheme._t = setTimeout(() => root.classList.remove('theme-swap'), 680);
    }
    root.dataset.theme = t;
    if (themeTog) {
      const dark = t === 'dark';
      themeTog.setAttribute('aria-pressed', dark ? 'true' : 'false');
      themeTog.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      themeTog.setAttribute('data-cursor', dark ? 'Light mode' : 'Dark mode');
    }
    repaintField();
  }
  function initTheme() {
    applyTheme(storedTheme() || (darkMQ.matches ? 'dark' : 'light'), false);
    if (!themeTog) return;
    themeTog.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      applyTheme(next, true);
    });
    const onScheme = (e) => { if (!storedTheme()) applyTheme(e.matches ? 'dark' : 'light', true); };
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', onScheme);
    else if (darkMQ.addListener) darkMQ.addListener(onScheme);
  }
  initTheme();

  /* animated counters for stats */
  function countStats(el) {
    if (reduceMotion || root.classList.contains('flat')) return;
    el.querySelectorAll('.stat b').forEach((b) => {
      const plus = b.querySelector('.plus');
      const raw = b.textContent.trim();
      const num = parseInt(raw.replace(/[^0-9]/g, ''), 10);
      if (!isFinite(num)) return;
      const pad = raw.replace(/[^0-9]/g, '').length;
      const t0 = performance.now(), dur = 950;
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        b.textContent = String(Math.round(num * e)).padStart(pad, '0');
        if (plus) b.appendChild(plus);
        if (k < 1) requestAnimationFrame(tick);
        else { b.textContent = String(num).padStart(pad, '0'); if (plus) b.appendChild(plus); }
      };
      requestAnimationFrame(tick);
    });
  }
  /* magnetic buttons */
  function initMagnets() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion) return;
    document.querySelectorAll('[data-magnet]').forEach((el) => {
      let rafM = 0, tx = 0, ty = 0, cx = 0, cy = 0;
      const paint = () => {
        rafM = 0;
        cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
        el.style.translate = cx.toFixed(2) + 'px ' + cy.toFixed(2) + 'px';
        if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) rafM = requestAnimationFrame(paint);
      };
      const kickM = () => { if (!rafM) rafM = requestAnimationFrame(paint); };
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        tx = clamp((e.clientX - (r.left + r.width / 2)) * 0.22, -10, 10);
        ty = clamp((e.clientY - (r.top + r.height / 2)) * 0.3, -8, 8);
        kickM();
      });
      el.addEventListener('pointerleave', () => { tx = 0; ty = 0; kickM(); });
    });
  }

  /* text decode (scramble) — runs on reveal, hover, and never in flat/reduced mode */
  const SCRAMBLE_CHARS = '█▓▒░<>/\\_+=*#01';
  function scrambleText(el, dur) {
    if (!dyna || reduceMotion || !el) return;
    const target = el.dataset.scText || (el.dataset.scText = el.textContent);
    if (!target) return;
    const trimmed = target.trim();
    cancelAnimationFrame(el._scRaf || 0);
    const len = trimmed.length;
    if (!len) return;
    const ms = dur || 560;
    const t0 = performance.now();
    let lastFlick = 0;
    const tick = (now) => {
      const k = (now - t0) / ms;
      if (k >= 1) { el.textContent = target; el._scRaf = 0; return; }
      if (now - lastFlick > 42) {
        lastFlick = now;
        let out = '';
        for (let i = 0; i < len; i++) {
          const c = trimmed[i];
          const settle = 0.16 + 0.78 * (i / Math.max(1, len - 1));
          if (c === ' ' || k >= settle) out += c;
          else out += SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
        }
        el.textContent = out;
      }
      el._scRaf = requestAnimationFrame(tick);
    };
    el._scRaf = requestAnimationFrame(tick);
  }

  /* pointer tilt + spotlight (fine pointers only) */
  function initTilt() {
    if (reduceMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    dash.querySelectorAll('[data-tilt]').forEach((el) => {
      const max = parseFloat(el.getAttribute('data-tilt')) || 3;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        el.style.setProperty('--mx', ((nx + 1) * 50).toFixed(1) + '%');
        el.style.setProperty('--my', ((ny + 1) * 50).toFixed(1) + '%');
        const rx = -ny * max, ry = nx * max;
        const len = Math.sqrt(rx * rx + ry * ry) || 1;
        el.style.rotate = (rx / len).toFixed(3) + ' ' + (ry / len).toFixed(3) + ' 0 ' + len.toFixed(2) + 'deg';
      });
      el.addEventListener('pointerleave', () => { el.style.rotate = ''; });
    });
    dash.querySelectorAll('[data-spot]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
      });
    });
  }

  /* ============================================================
     Motion engine (no dependencies):
     inertial wheel scroll, velocity-reactive tickers, scroll
     parallax, pinned horizontal capabilities, timeline draw.
     ============================================================ */
  const eng = {
    ready: false, raf: 0, lastT: 0,
    sCur: 0, sTgt: 0, sActive: false, prevY: 0, vel: 0,
    tracks: [], pars: [], pin: null, xp: null, hudI: -1, rz: 0, rec: null, recHold: false,
  };

  function layoutPin() {
    const P = eng.pin;
    if (!P) return;
    const on = dyna && innerWidth > 1000 && !root.classList.contains('flat');
    if (on !== P.on) { P.on = on; P.sec.classList.toggle('hpin', on); }
    if (!on) { P.pinEl.style.height = ''; P.track.style.transform = ''; P.D = 0; return; }
    P.track.style.transform = '';
    P.pinEl.style.height = '';
    const dr = dash.getBoundingClientRect();
    const pr = P.pinEl.getBoundingClientRect();
    P.pinEl.style.setProperty('--bleedL', Math.max(0, pr.left - dr.left).toFixed(1) + 'px');
    P.pinEl.style.setProperty('--bleedR', Math.max(0, dr.right - pr.right).toFixed(1) + 'px');
    const sh = P.sticky.clientHeight || dash.clientHeight;
    const D = Math.max(0, P.track.scrollWidth - P.sticky.clientWidth);
    P.D = D;
    P.pinEl.style.height = Math.round(sh + D) + 'px';
  }

  function refreshEngine() {
    if (!eng.ready) return;
    for (const tr of eng.tracks) {
      tr.unit = tr.unitEl ? tr.unitEl.getBoundingClientRect().width : 0;
      if (tr.unit > 1) { tr.x = tr.x % tr.unit; if (tr.x > 0) tr.x -= tr.unit; }
    }
    layoutPin();
  }

  function engineFrame(now) {
    eng.raf = requestAnimationFrame(engineFrame);
    if (document.visibilityState !== 'visible') { eng.lastT = now; return; }
    const isFlat = root.classList.contains('flat');
    if (!dashOpen && !isFlat) { eng.lastT = now; eng.vel = 0; fKickT = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - eng.lastT) / 1000));
    eng.lastT = now;

    /* inertial scroll: wheel moves a target, the sheet eases toward it */
    if (!isFlat && dashOpen) {
      const max = Math.max(0, dash.scrollHeight - dash.clientHeight);
      if (eng.sTgt > max) eng.sTgt = max;
      if (eng.sCur > max) eng.sCur = max;
      if (eng.sActive) {
        const d = eng.sTgt - eng.sCur;
        const k = Math.min(1, dt * (Math.abs(d) > 1400 ? 5.4 : 11));
        eng.sCur += d * k;
        if (Math.abs(eng.sTgt - eng.sCur) < 0.35) { eng.sCur = eng.sTgt; eng.sActive = false; }
        dash.scrollTop = eng.sCur;
      }
    }
    const y = isFlat ? scrollY : dash.scrollTop;
    const rawV = (y - eng.prevY) / dt;
    eng.prevY = y;
    eng.vel += (clamp(rawV, -6000, 6000) - eng.vel) * Math.min(1, dt * 9);
    if (Math.abs(eng.vel) < 2) eng.vel = 0;
    const vel = eng.vel;
    fKickT = clamp(Math.abs(vel) / 2200, 0, 1);

    /* tickers: base drift + scroll-velocity boost + shear (pausable) */
    for (const tr of eng.tracks) {
      const tgt = (tr.hold || eng.recHold) ? 0 : 1;
      tr.spd += (tgt - tr.spd) * Math.min(1, dt * 4.5);
      if (!tgt && tr.spd < 0.015) tr.spd = 0;
      if (tr.unit > 1) {
        tr.x += (tr.base - vel * tr.vk) * tr.spd * dt;
        if (tr.x <= -tr.unit) tr.x += tr.unit;
        else if (tr.x > 0) tr.x -= tr.unit;
      }
      const sk = clamp(vel * tr.sk * tr.spd, -4.5, 4.5);
      tr.el.style.transform = 'translate3d(' + tr.x.toFixed(2) + 'px,0,0)' + (Math.abs(sk) > 0.02 ? ' skewX(' + sk.toFixed(2) + 'deg)' : '');
    }
    if (isFlat) { ambFlat(); return; }
    ambTick(now, vel);

    /* scroll parallax */
    const vh = innerHeight;
    for (const p of eng.pars) {
      const r = p.el.getBoundingClientRect();
      if (r.bottom < -280 || r.top > vh + 280) continue;
      const rel = (r.top + r.height * 0.5) - vh * 0.5;
      p.el.style.translate = '0 ' + (-rel * p.k).toFixed(1) + 'px';
    }

    /* pinned horizontal capabilities */
    const P = eng.pin;
    if (P && P.on && P.D > 0) {
      const dr = dash.getBoundingClientRect();
      const pinTop = P.pinEl.getBoundingClientRect().top - dr.top;
      const prog = clamp(-pinTop / P.D, 0, 1);
      P.track.style.transform = 'translate3d(' + (-prog * P.D).toFixed(2) + 'px,0,0)';
      const i = Math.min(3, Math.floor(prog * 3.999));
      if (i !== eng.hudI) { eng.hudI = i; if (P.hudCur) P.hudCur.textContent = CAP_ROMAN[i] || String(i + 1); }
      if (P.line) P.line.style.transform = 'scaleX(' + prog.toFixed(4) + ')';
    }

    /* experience timeline draw */
    if (eng.xp) {
      const r = eng.xp.parentElement.getBoundingClientRect();
      const k = clamp((vh * 0.7 - r.top) / Math.max(1, r.height), 0, 1);
      eng.xp.style.transform = 'scaleY(' + k.toFixed(4) + ')';
    }
  }

  function initEngine() {
    if (!dyna || eng.ready) return;
    eng.ready = true;

    const mkTrack = (sel, base, vk, sk) => {
      const el = $(sel);
      if (el) eng.tracks.push({ el, base, vk, sk, x: base > 0 ? -1 : 0, unit: 0, unitEl: el.firstElementChild, hold: false, spd: 1 });
    };
    mkTrack('.mq-dark .mq-track', -52, 0.16, 0.0035);
    mkTrack('.mq-light .mq-track', 40, 0.10, 0.002);
    mkTrack('.giant-track', -58, 0.2, 0.0022);
    mkTrack('.rec-track', -34, 0.12, 0);

    /* recommendations marquee: pause while hovered, focused or while a note is open */
    const recWrap = dash.querySelector('.d-rec-marquee');
    if (recWrap) {
      eng.rec = eng.tracks.find((t) => t.el === recWrap.querySelector('.rec-track')) || null;
      if (eng.rec) {
        const hold = (v) => { eng.rec.hold = v; };
        recWrap.addEventListener('pointerenter', () => hold(true));
        recWrap.addEventListener('pointerleave', () => hold(false));
        recWrap.addEventListener('focusin', () => hold(true));
        recWrap.addEventListener('focusout', (e) => { if (!recWrap.contains(e.relatedTarget)) hold(false); });
      }
    }

    eng.pars = Array.from(dash.querySelectorAll('[data-parallax]')).map((el) => ({
      el, k: parseFloat(el.getAttribute('data-parallax')) || 0.1,
    }));

    const sec = $('#d-expertise');
    const pinEl = sec ? sec.querySelector('.d-cap-pin') : null;
    if (sec && pinEl) {
      eng.pin = {
        sec, pinEl,
        sticky: pinEl.querySelector('.d-cap-sticky'),
        track: pinEl.querySelector('.d-cap-track'),
        hudCur: sec.querySelector('.d-cap-cur'),
        line: sec.querySelector('.d-cap-line b'),
        D: 0, on: false,
      };
    }
    eng.xp = dash.querySelector('.d-xp-line');

    /* smooth wheel — target accumulates, engineFrame eases scrollTop */
    dash.addEventListener('wheel', (e) => {
      if (!dashOpen || !dyna || e.ctrlKey) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? dash.clientHeight : 1;
      const max = Math.max(0, dash.scrollHeight - dash.clientHeight);
      const top = eng.sTgt <= 0.5 && dash.scrollTop <= 0.5;
      if (e.deltaY < 0 && top) { eng.sTgt = 0; eng.sCur = 0; eng.sActive = false; return; }   // let pull-to-close handle it
      eng.sTgt = clamp(eng.sTgt + e.deltaY * unit, 0, max);
      eng.sActive = true;
    }, { passive: false });

    /* external scrolls (anchors, touch, keyboard, programmatic) re-sync the target */
    dash.addEventListener('scroll', () => {
      if (!dyna) return;
      const sy = dash.scrollTop;
      if (Math.abs(sy - eng.sCur) > 2) { eng.sCur = eng.sTgt = sy; eng.sActive = false; }
    }, { passive: true });

    /* in-sheet and rail anchors glide, and leave a shareable #section in the URL */
    const glide = (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const id = a.getAttribute('href').slice(1);
      const t = id ? document.getElementById(id) : null;
      if (!t || !dash.contains(t)) return;
      e.preventDefault();
      const y = t.getBoundingClientRect().top - dash.getBoundingClientRect().top + dash.scrollTop - 44;
      dash.scrollTo({ top: Math.max(0, Math.round(y)), behavior: 'smooth' });
      setUrlHash('#' + id);
    };
    dash.addEventListener('click', glide);
    const railEl = $('.d-rail');
    if (railEl) railEl.addEventListener('click', glide);

    /* hover decode on top nav */
    dash.querySelectorAll('.dash-nav a').forEach((a) => {
      a.dataset.scText = a.textContent;
      a.addEventListener('pointerenter', () => scrambleText(a, 360));
    });

    addEventListener('resize', () => {
      clearTimeout(eng.rz);
      eng.rz = setTimeout(refreshEngine, 120);
    }, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshEngine).catch(() => {});

    refreshEngine();
    eng.lastT = performance.now();
    eng.raf = requestAnimationFrame(engineFrame);
  }

  /* confidential easter egg */
  function initEgg() {
    if (!eggEl || !eggBtn) return;
    let open = false, lastFocus = null;
    const setOpen = (v) => {
      if (v === open) return;
      open = v;
      eggBtn.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (v) {
        lastFocus = document.activeElement;
        eggEl.hidden = false;
        requestAnimationFrame(() => eggEl.classList.add('on'));
        const c = $('#eggClose'); if (c) c.focus({ preventScroll: true });
      } else {
        eggEl.classList.remove('on');
        setTimeout(() => { if (!open) eggEl.hidden = true; }, 280);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      }
    };
    eggBtn.addEventListener('click', () => setOpen(!open));
    const x = $('#eggX'), c = $('#eggClose');
    if (x) x.addEventListener('click', () => setOpen(false));
    if (c) c.addEventListener('click', () => setOpen(false));
    eggEl.addEventListener('click', (e) => { if (e.target === eggEl) setOpen(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setOpen(false); });
  }

  /* scroll progress + section rail */
  function initDashProgress() {
    let rafS = 0;
    const update = () => {
      rafS = 0;
      const max = dash.scrollHeight - dash.clientHeight;
      const k = max > 0 ? clamp(dash.scrollTop / max, 0, 1) : 0;
      if (dashProg) dashProg.style.transform = 'scaleX(' + k.toFixed(4) + ')';
    };
    dash.addEventListener('scroll', () => { if (!rafS) rafS = requestAnimationFrame(update); }, { passive: true });
    addEventListener('resize', update, { passive: true });
    update();
  }
  function initRail() {
    const links = Array.from(document.querySelectorAll('.d-rail a'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    const secs = links.map((a) => document.getElementById(a.getAttribute('data-rail'))).filter(Boolean);
    if (!secs.length) return;
    const setOn = (id) => links.forEach((a) => a.classList.toggle('on', a.getAttribute('data-rail') === id));
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) setOn(en.target.id);
    }, { root: dash, rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    secs.forEach((sec) => io.observe(sec));
    links.forEach((a) => a.addEventListener('click', () => setOn(a.getAttribute('data-rail'))));
  }

  /* section menu on phones and tablets */
  let closeMenu = () => {};
  function initMenu() {
    const btn = $('#menuBtn'), nav = $('#dashNav');
    if (!btn || !nav) return;
    const setOpen = (v) => {
      nav.classList.toggle('open', v);
      btn.setAttribute('aria-expanded', v ? 'true' : 'false');
    };
    const isOpen = () => nav.classList.contains('open');
    closeMenu = () => setOpen(false);
    btn.addEventListener('click', () => setOpen(!isOpen()));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    addEventListener('pointerdown', (e) => {
      if (isOpen() && !nav.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    }, { passive: true });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) { setOpen(false); btn.focus({ preventScroll: true }); }
    });
  }

  /* boot curtain shown when the dashboard opens */
  let bootT = 0, bootR = 0;
  function runBoot() {
    if (!bootEl || !bootWord || !bootPct || reduceMotion || !root.classList.contains('motion')) return false;
    cancelAnimationFrame(bootR); clearTimeout(bootT);
    bootEl.classList.remove('out');
    bootEl.classList.add('on');
    if (bootLine) bootLine.style.transform = 'scaleX(0)';
    const dur = 820, t0 = performance.now();
    let wi = 0;
    const showWord = (i) => {
      bootWord.classList.remove('in');
      bootWord.textContent = BOOT_WORDS[i % BOOT_WORDS.length];
      void bootWord.offsetWidth;
      bootWord.classList.add('in');
    };
    showWord(0);
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      bootPct.textContent = String(Math.round(100 * k)).padStart(3, '0');
      if (bootLine) bootLine.style.transform = 'scaleX(' + k.toFixed(4) + ')';
      const idx = Math.min(BOOT_WORDS.length - 1, Math.floor(k * BOOT_WORDS.length));
      if (idx !== wi) { wi = idx; showWord(wi); }
      if (k < 1) bootR = requestAnimationFrame(tick);
      else {
        bootPct.textContent = '100';
        if (bootLine) bootLine.style.transform = 'scaleX(1)';
        bootT = setTimeout(() => {
          bootEl.classList.add('out');
          root.classList.add('lit');
          startReveal();
          bootT = setTimeout(() => { bootEl.classList.remove('on', 'out'); }, 900);
        }, 130);
      }
    };
    bootR = requestAnimationFrame(tick);
    return true;
  }
  function cancelBoot() {
    cancelAnimationFrame(bootR); clearTimeout(bootT);
    if (bootEl) bootEl.classList.remove('on', 'out');
    if (bootLine) bootLine.style.transform = 'scaleX(0)';
  }

  /* recommendations: duplicate the strip for a seamless loop + inject read-full controls */
  function initRecMarquee() {
    const wrap = dash.querySelector('.d-rec-marquee');
    const track = wrap ? wrap.querySelector('.rec-track') : null;
    const group = track ? track.querySelector('.rec-group') : null;
    if (!wrap || !track || !group || wrap.dataset.recInit) return;
    wrap.dataset.recInit = '1';
    group.querySelectorAll('.rec').forEach((card) => {
      const who = card.querySelector('figcaption b');
      const name = who ? who.textContent.trim() : 'colleague';
      card.setAttribute('data-cursor', 'Read full');
      const cap = card.querySelector('figcaption');
      if (cap && !cap.querySelector('.rec-open')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rec-open';
        btn.setAttribute('aria-label', 'Read the full recommendation from ' + name);
        btn.innerHTML = 'Read full <i aria-hidden="true">↗</i>';
        cap.appendChild(btn);
      }
    });
    const clone = group.cloneNode(true);
    clone.classList.add('rec-group-clone');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    track.appendChild(clone);
  }

  /* full recommendation dialog */
  function initRecModal() {
    const modal = $('#recModal');
    const wrap = dash.querySelector('.d-rec-marquee');
    if (!modal || !wrap) return;
    const qEl = $('#recModalQuote'), nameEl = $('#recModalName'), metaEl = $('#recModalMeta');
    const linkEl = $('#recModalLink'), xEl = $('#recModalX');
    let open = false, lastFocus = null, hideT = 0;
    const setOpen = (v) => {
      if (v === open) return;
      open = v;
      eng.recHold = v;
      if (v) {
        clearTimeout(hideT);
        lastFocus = document.activeElement;
        modal.hidden = false;
        requestAnimationFrame(() => modal.classList.add('on'));
        if (xEl) xEl.focus({ preventScroll: true });
      } else {
        modal.classList.remove('on');
        hideT = setTimeout(() => { if (!open) modal.hidden = true; }, 280);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      }
    };
    const openCard = (card) => {
      const bq = card.querySelector('blockquote');
      const who = card.querySelector('figcaption b');
      const a = who ? who.querySelector('a') : null;
      const meta = card.querySelector('figcaption > span');
      if (!bq || !qEl || !nameEl || !metaEl) return;
      qEl.innerHTML = bq.innerHTML;
      qEl.lang = bq.getAttribute('lang') || 'en';
      nameEl.textContent = who ? who.textContent.trim() : '';
      metaEl.textContent = meta ? meta.textContent.trim() : '';
      if (linkEl) linkEl.href = a && a.href ? a.href : 'https://www.linkedin.com/in/drekurnia/';
      setOpen(true);
    };
    wrap.addEventListener('click', (e) => {
      const t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('a') || t.closest('.rec-group-clone')) return;
      const card = t.closest('.rec');
      if (!card) return;
      const sel = window.getSelection ? String(window.getSelection()) : '';
      if (sel && sel.length > 2) return;
      openCard(card);
    });
    if (xEl) xEl.addEventListener('click', () => setOpen(false));
    modal.addEventListener('click', (e) => { if (e.target === modal) setOpen(false); });
    addEventListener('keydown', (e) => {
      if (!open) return;
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab') return;
      const f = Array.from(modal.querySelectorAll('button, a[href]'));
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* info dialogs: organizations & earlier career */
  function initInfoModals() {
    document.querySelectorAll('.egg[data-modal]').forEach((modal) => {
      const btn = document.querySelector('[data-modal-open="' + modal.id + '"]');
      if (!btn) return;
      const xEl = modal.querySelector('[data-modal-close]');
      let open = false, lastFocus = null, hideT = 0;
      const setOpen = (v) => {
        if (v === open) return;
        open = v;
        btn.setAttribute('aria-expanded', v ? 'true' : 'false');
        if (v) {
          clearTimeout(hideT);
          lastFocus = document.activeElement;
          modal.hidden = false;
          requestAnimationFrame(() => modal.classList.add('on'));
          if (xEl) xEl.focus({ preventScroll: true });
        } else {
          modal.classList.remove('on');
          hideT = setTimeout(() => { if (!open) modal.hidden = true; }, 280);
          if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
        }
      };
      btn.addEventListener('click', () => setOpen(true));
      if (xEl) xEl.addEventListener('click', () => setOpen(false));
      modal.addEventListener('click', (e) => { if (e.target === modal) setOpen(false); });
      addEventListener('keydown', (e) => {
        if (!open) return;
        if (e.key === 'Escape') { setOpen(false); return; }
        if (e.key !== 'Tab') return;
        const f = Array.from(modal.querySelectorAll('button, a[href]'));
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    });
  }

  function initDashMotion() {
    if (root.dataset.dashInit) return;
    root.dataset.dashInit = '1';
    dash.querySelectorAll('[data-split]').forEach(splitChars);
    dash.querySelectorAll('.d-lead, .cap h3, .xp h3').forEach(splitWords);
    dash.querySelectorAll('.d-stmt, .d-contact h2').forEach(splitType);
    dyna = !reduceMotion && !root.classList.contains('flat');
    if (dyna) root.classList.add('dyna');
    initMagnets();
    initTilt();
    initEgg();
    initDashProgress();
    initRail();
    initMenu();
    initRecMarquee();
    initRecModal();
    initInfoModals();
    initEngine();
  }

  /* ---------------- flat fallback (reduced motion / no WebGL) ---------------- */
  function buildFlat() {
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const lines = PHRASES.map((ph) => {
      const body = Array.from(ph.text).map((ch, i) => {
        const on = ph.accent.some(([a, b]) => i >= a && i < b);
        return on ? '<span class="a">' + esc(ch) + '</span>' : esc(ch);
      }).join('');
      return '<p class="flat-line">' + body + '</p>';
    }).join('');
    flatEl.innerHTML = lines + '<a class="btn-dark" href="#dashboard">Open dashboard <span aria-hidden="true">↓</span></a>';
  }
  function enableFlat() {
    root.classList.add('flat', 'lit');
    initDashMotion();
    buildFlat();
    dash.removeAttribute('inert');
    dash.querySelectorAll('.rv').forEach((el) => el.classList.add('in'));
    startField();
    ambFlat();
  }

  /* ============================================================
     WebGL scene
     ============================================================ */
  const ATLAS_COLS = 16, ATLAS_ROWS = 6, ATLAS_CW = 96, ATLAS_CH = 112;
  const ATLAS_FONT = '500 88px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  const QUAD = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
  const FILLER_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&+*/#%-_';
  const FOCUS = 700;
  const SLOT_EMDASH = 94 - 32;   /* repurposes the unused '^' atlas cell */
  const SLOT_ARROW = 126 - 32;   /* repurposes the unused '~' atlas cell */

  const VS_SCENE = `#version 300 es
precision highp float;

layout(location=0) in vec2 aQuad;
layout(location=1) in vec2 aGrid;
layout(location=2) in float aChar;
layout(location=3) in float aPhrase;
layout(location=4) in float aOrder;
layout(location=5) in float aRand;
layout(location=6) in float aRand2;
layout(location=7) in float aAccent;
layout(location=8) in float aMag;

uniform vec2 uRes;
uniform vec2 uCell;
uniform vec2 uTilt;
uniform float uCols;
uniform float uRows;
uniform float uP;
uniform float uTime;
uniform float uIntro;
uniform float uHide0;
uniform float uWarp;
uniform float uCamZ;

out vec2 vUv;
out float vAlpha;
out float vShade;
out float vAccent;

const float FOCUS = 700.0;
const float SLAB = 880.0;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

void main() {
  vec2 center = uRes * 0.5;
  vec2 g;
  float z = 0.0;
  float mag = 1.0;
  float size = 1.0;
  float alpha = 1.0;
  float shade = 1.0;
  float stretch = 1.0;

  if (aPhrase < -1.5) {
    /* foreground layer: a few large soft letters drifting between the camera and the phrase */
    vec2 rp = aGrid * uRes * 0.5 * 1.3;
    float zz = -380.0 + mod(aOrder - uCamZ * 1.35, 320.0);
    rp.x += sin(uTime * 0.31 + aRand * 37.0) * 24.0;
    rp.y += cos(uTime * 0.23 + aRand2 * 29.0) * 17.0;
    float sN = FOCUS / max(FOCUS + zz, 40.0);
    rp *= 1.0 + 0.6 * uWarp * smoothstep(0.75, 2.0, sN);
    float tw = 0.76 + 0.24 * sin(uTime * (0.30 + 0.40 * aRand2) + aRand * 51.0);
    float edge = smoothstep(-380.0, -305.0, zz) * (1.0 - smoothstep(-115.0, -60.0, zz));
    alpha = (0.15 + 0.21 * aRand) * tw * edge * (1.0 + 0.8 * uWarp);
    if (aAccent > 0.5) alpha *= 1.2;
    stretch = 1.0 + uWarp * (1.6 + 2.4 * aRand) * smoothstep(0.05, 0.35, length(aGrid));
    g = rp; z = zz; size = aMag; shade = 0.90 + 0.10 * aRand2;
  } else if (aPhrase < -0.5) {
    /* ambient alphabet cloud: letters streaming toward the camera behind every phrase */
    vec2 rp = aGrid * uRes * 0.5 * 1.3;
    float zz = -300.0 + mod(aOrder - uCamZ, 1580.0);
    rp.x += sin(uTime * 0.24 + aRand * 31.0) * 14.0;
    rp.y += cos(uTime * 0.19 + aRand2 * 23.0) * 10.0;
    float zc = clamp(zz, -300.0, 1250.0);
    float sN = FOCUS / max(FOCUS + zc, 40.0);
    float near = smoothstep(0.45, 1.35, sN);
    rp *= 1.0 + (0.05 + 0.9 * uWarp) * near;
    float tw = 0.72 + 0.28 * sin(uTime * (0.45 + 0.65 * aRand2) + aRand * 57.0);
    float nearSoft = 1.0 - 0.55 * smoothstep(1.0, 1.75, sN);
    float farSoft = 0.46 + 0.54 * smoothstep(0.36, 0.8, sN);
    float edge = smoothstep(-300.0, -170.0, zz) * (1.0 - smoothstep(1080.0, 1250.0, zz));
    alpha = (0.10 + 0.24 * aRand) * tw * nearSoft * farSoft * edge * (1.0 + 1.15 * uWarp);
    if (aAccent > 0.5) alpha *= 1.15;
    stretch = 1.0 + uWarp * (1.2 + 3.6 * aRand) * near * smoothstep(0.05, 0.32, length(aGrid));
    g = rp; z = zz; size = aMag; shade = 0.86 + 0.14 * aRand2;
  } else {
    g = (aGrid + 0.5 - vec2(uCols, uRows) * 0.5) * uCell;
    float d = aPhrase - uP;
    float focus = 1.0 - smoothstep(0.0, 0.6, abs(d));
    mag = aMag * (1.0 + 0.05 * focus);
    z = d * SLAB;

    float h1 = hash(aGrid.x * 12.9898 + aGrid.y * 78.233 + aPhrase * 37.719);
    float h2 = hash(aGrid.y * 93.989 + aGrid.x * 67.345 + aPhrase * 51.13);
    float h3 = hash(aGrid.x * 39.346 + aGrid.y * 11.135 + aPhrase * 83.155);

    /* arrival: each line is born as a tight jumbled clump in the middle of the frame, then unfolds */
    float arr = smoothstep(0.16 + 0.20 * aOrder, 0.64 + 0.16 * aOrder, d);
    float introA = 0.0;
    if (aPhrase < 0.5) introA = 1.0 - smoothstep(0.0, 0.9, uIntro * 1.4 - 0.4 * aOrder);
    float unborn = max(arr, introA);
    vec2 clump = g * 0.10 + (vec2(h1, h2) - 0.5) * uRes * vec2(0.22, 0.10);
    g = mix(g, clump, unborn);
    z += unborn * (160.0 + h3 * 520.0);

    /* departure: the line tears into slices that fly outward and past the camera */
    float lv = smoothstep(0.08 + 0.16 * aOrder, 0.50 + 0.16 * aOrder, -d);
    vec2 tear = vec2((h1 - 0.5) * uRes.x * 0.70 + (aOrder - 0.5) * uRes.x * 0.34, (h2 - 0.15) * uRes.y * 0.55);
    g += tear * lv;
    z -= lv * (320.0 + 480.0 * h3);

    /* wavy relief while in motion, flat once settled so the line stays crisp */
    float rf = sin(aGrid.x * 0.52 + aGrid.y * 0.33 + aPhrase * 1.7) * cos(aGrid.y * 0.27 - aGrid.x * 0.2);
    z += rf * 90.0 * (1.0 - focus);

    alpha = (1.0 - unborn) * (1.0 - smoothstep(0.5, 0.96, lv)) * (0.6 + 0.4 * focus);
    shade = 0.84 + 0.16 * hash(aGrid.x * 3.7 + aGrid.y * 9.1 + aPhrase * 4.3);

    g *= mag;
    if (aPhrase < 0.5 && uHide0 > 0.5) alpha = 0.0;   /* opening phrase is drawn by the glitch overlay */
    size = mag;
  }

  /* pointer tilt: rotate the whole volume around the screen centre */
  float ay = uTilt.x * 0.14;
  float ax = -uTilt.y * 0.09;
  float cy = cos(ay), sy = sin(ay);
  vec3 q = vec3(g.x * cy + z * sy, g.y, -g.x * sy + z * cy);
  float cx = cos(ax), sx = sin(ax);
  q = vec3(q.x, q.y * cx - q.z * sx, q.y * sx + q.z * cx);

  float s = FOCUS / max(FOCUS + q.z, 40.0);
  vec2 off = aQuad;
  if (stretch > 1.001) {
    /* speed streaks: elongate the glyph quad radially away from the screen centre */
    vec2 dir = q.xy / max(length(q.xy), 1e-3);
    vec2 perp = vec2(-dir.y, dir.x);
    off = dir * aQuad.x * stretch + perp * aQuad.y;
  }
  vec2 px = center + q.xy * s + off * uCell * size * s;

  gl_Position = vec4(px / uRes * 2.0 - 1.0, 0.0, 1.0);
  gl_Position.y = -gl_Position.y;

  vec2 base = vec2(mod(aChar, 16.0), floor(aChar / 16.0));
  vUv = (base + vec2(aQuad.x + 0.5, aQuad.y + 0.5)) / vec2(16.0, 6.0);
  vAlpha = alpha;
  vShade = shade;
  vAccent = aAccent;
}`;

  const FS_SCENE = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
uniform vec3 uInk;
uniform vec3 uAccent;
in vec2 vUv;
in float vAlpha;
in float vShade;
in float vAccent;
out vec4 o;
void main() {
  float m = texture(uAtlas, vUv).a;
  if (m < 0.008) discard;
  vec3 c = mix(uInk * vShade, uAccent, vAccent);
  float a = m * vAlpha;
  o = vec4(c * a, a);
}`;

  const VS_FULL = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FS_BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 c = texture(uTex, vUv) * 0.227027;
  c += (texture(uTex, vUv + uStep * 1.3846) + texture(uTex, vUv - uStep * 1.3846)) * 0.316216;
  c += (texture(uTex, vUv + uStep * 3.2308) + texture(uTex, vUv - uStep * 3.2308)) * 0.070270;
  o = c;
}`;

  const FS_COMP = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uNear;
uniform vec2 uRes;
uniform float uTime;
uniform float uBlurPx;
uniform float uNearPx;
uniform float uFade;
uniform float uGrain;
in vec2 vUv;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  /* vertical half of the far blur */
  vec4 c = texture(uTex, vUv) * 0.227027;
  vec2 st = vec2(0.0, uBlurPx / uRes.y);
  c += (texture(uTex, vUv + st * 1.3846) + texture(uTex, vUv - st * 1.3846)) * 0.316216;
  c += (texture(uTex, vUv + st * 3.2308) + texture(uTex, vUv - st * 3.2308)) * 0.070270;

  /* vertical half of the foreground defocus */
  vec4 n = texture(uNear, vUv) * 0.227027;
  vec2 sn = vec2(0.0, uNearPx / uRes.y);
  n += (texture(uNear, vUv + sn * 1.3846) + texture(uNear, vUv - sn * 1.3846)) * 0.316216;
  n += (texture(uNear, vUv + sn * 3.2308) + texture(uNear, vUv - sn * 3.2308)) * 0.070270;

  /* backdrop: near-black radial lift, faint neutral haze bottom-right */
  vec2 p = vUv - 0.5;
  float r = length(p * vec2(1.0, 0.85));
  vec3 bg = mix(vec3(0.072, 0.072, 0.076), vec3(0.028, 0.028, 0.031), smoothstep(0.05, 0.72, r));
  bg += vec3(0.022, 0.022, 0.024) * (1.0 - smoothstep(0.12, 0.85, length(vUv - vec2(0.85, 0.98))));

  vec3 col = c.rgb + bg * (1.0 - c.a);
  col = n.rgb + col * (1.0 - n.a);
  col *= 1.0 - 0.42 * smoothstep(0.32, 0.95, r);

  float ng = hash(vUv * uRes + fract(uTime * 0.37) * 311.7);
  col += (ng - 0.5) * uGrain;

  col = mix(col, vec3(0.011, 0.011, 0.012), uFade);
  o = vec4(col, 1.0);
}`;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh));
    return sh;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i);
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }
  function makeTarget(gl) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    return { tex, fb, w: 0, h: 0 };
  }
  function allocTarget(gl, t, w, h) {
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* ---------------- state ---------------- */
  let gs = null;          // gl state bundle
  let active = false;     // WebGL mode running
  let p = 0, target = 0;  // p = scroll progress in phrase units (0..END)
  let lastInput = -1e9;
  let px = 0.5, py = 0.5, tiltX = 0, tiltY = 0;
  let introT0 = 0;
  let dashOpen = false;
  let raf = 0, lastNow = 0;
  let pullAcc = 0;
  let prevP = 0, warp = 0;   // scroll speed -> radial warp/streak intensity

  /* ---------------- glitch greeting (cycles "Hi there!" through world languages) ---------------- */
  const GL_NOISE = '▓▒░#%&@$?!/<>+*=-_01XZ';
  const GL_EN_HOLD = 1500, GL_MIX = 190, GL_JIT = 110, GL_HOLD = 560;
  let glState = 'idle';   // idle | en | mix | show
  let glIdx = 0, glT0 = 0, glNoiseT = 0;
  let glitchHide = 0;     // 1 -> hide the WebGL opening phrase while the overlay is up

  function glNoise(target, ratio) {
    const src = Array.from(target);
    const len = Math.max(src.length, 5);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += (i >= src.length || Math.random() < ratio) ? GL_NOISE[(Math.random() * GL_NOISE.length) | 0] : src[i];
    }
    return out;
  }
  function glPaint(text) {
    gMain.textContent = text;
    gGhost.textContent = text;
  }
  function glHide() {
    glState = 'idle';
    glitchHide = 0;
    if (glitchEl) glitchEl.classList.remove('on', 'mix', 'compact');
  }
  function glBeginMix(idx, now) {
    glIdx = idx;
    glState = 'mix';
    glT0 = now;
    glNoiseT = 0;
    glitchHide = 1;
    glitchEl.classList.add('on', 'mix');
    glitchEl.classList.toggle('compact', GREET_COMPACT.has(idx));
  }
  function updateGlitch(now) {
    if (!glitchEl) return;
    const gate = active && !dashOpen && p < 0.02 && target < 0.02 && (now - lastInput > 350) && (now - introT0 > 2100);
    if (!gate) {
      if (glState !== 'idle') glHide();
      glitchHide = 0;
      return;
    }
    if (glState === 'idle') {
      /* English hold: the canvas shows HI THERE! on its own */
      glState = 'en'; glT0 = now; glIdx = 0; glitchHide = 0;
      glitchEl.classList.remove('on', 'mix', 'compact');
      return;
    }
    const dt = now - glT0;
    if (glState === 'en') {
      if (dt > GL_EN_HOLD) glBeginMix(1, now);
    } else if (glState === 'mix') {
      const targetWord = GREETINGS[glIdx];
      if (dt < GL_MIX) {
        if (now - glNoiseT > 42) {
          glNoiseT = now;
          glPaint(glNoise(targetWord, 0.35 + 0.45 * (dt / GL_MIX)));
        }
      } else if (glIdx === 0) {
        /* glitched back into English -> hand over to the WebGL phrase */
        glState = 'en'; glT0 = now; glitchHide = 0;
        glitchEl.classList.remove('on', 'mix', 'compact');
      } else {
        glState = 'show'; glT0 = now;
        glPaint(targetWord);
      }
    } else if (glState === 'show') {
      if (dt > GL_JIT && glitchEl.classList.contains('mix')) glitchEl.classList.remove('mix');
      if (dt > GL_HOLD) glBeginMix(glIdx >= GREETINGS.length - 1 ? 0 : glIdx + 1, now);
    }
  }

  function drawAtlas() {
    const ctx = gs.atlasCtx, ac = gs.atlasCanvas;
    ctx.clearRect(0, 0, ac.width, ac.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = ATLAS_FONT;
    for (let i = 0; i < 95; i++) {
      if (i === SLOT_EMDASH || i === SLOT_ARROW) continue;
      const ch = String.fromCharCode(32 + i);
      /* uppercase-only atlas: skip space and lowercase (phrases + filler are all caps) */
      if (ch === ' ' || (ch >= 'a' && ch <= 'z')) continue;
      const cx = (i % ATLAS_COLS) * ATLAS_CW + ATLAS_CW / 2;
      const cy = Math.floor(i / ATLAS_COLS) * ATLAS_CH + 87;
      ctx.fillText(ch, cx, cy);
    }
    /* em dash: bar on the cap mid-line */
    {
      const cx = (SLOT_EMDASH % ATLAS_COLS) * ATLAS_CW + ATLAS_CW / 2;
      const cy = Math.floor(SLOT_EMDASH / ATLAS_COLS) * ATLAS_CH + 87;
      ctx.fillRect(cx - 38, cy - 33, 76, 7);
    }
    /* down arrow: shaft + head */
    {
      const cx = (SLOT_ARROW % ATLAS_COLS) * ATLAS_CW + ATLAS_CW / 2;
      const top = Math.floor(SLOT_ARROW / ATLAS_COLS) * ATLAS_CH;
      ctx.fillRect(cx - 4, top + 14, 8, 60);
      ctx.beginPath();
      ctx.moveTo(cx - 24, top + 60);
      ctx.lineTo(cx + 24, top + 60);
      ctx.lineTo(cx, top + 96);
      ctx.closePath();
      ctx.fill();
    }
  }
  function uploadAtlas() {
    const gl = gs.gl;
    gl.bindTexture(gl.TEXTURE_2D, gs.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gs.atlasCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function refreshFonts() {
    if (!gs) return;
    drawAtlas();
    uploadAtlas();
    if (!dashOpen) { draw(performance.now()); kick(); }
  }

  /* ---------------- layout: phrases as single centered lines + ambient cloud ---------------- */
  function buildLayout() {
    const gl = gs.gl;
    const vw = gs.vw, vh = gs.vh;
    const cellW = clamp(vw / 46, 15, 34);
    const cellH = cellW * 1.36;
    const cols = Math.ceil(vw / cellW) + 2;
    const rows = Math.ceil(vh / cellH) + 2;
    gs.cols = cols; gs.rows = rows; gs.cellW = cellW; gs.cellH = cellH;

    const data = [];
    const fg = [];
    const rng = mulberry32(20261218);

    /* 1) ambient alphabet cloud — streamed toward the camera behind every phrase.
          aGrid = normalized spread, aOrder = base depth (0..1580, consumed with mod()), aMag = small glyph scale */
    const ambN = Math.round(cols * rows * 1.65);
    for (let i = 0; i < ambN; i++) {
      const z = rng() * 1580;
      const nx = rng() * 2 - 1;
      const ny = rng() * 2 - 1;
      const speck = rng() < 0.14;
      const ch = speck ? 46 - 32 : FILLER_CHARS[Math.floor(rng() * FILLER_CHARS.length)].charCodeAt(0) - 32;
      const isAcc = rng() < 0.08 ? 1 : 0;
      const scale = speck ? 0.12 + rng() * 0.16 : 0.36 + rng() * 0.44;
      data.push(nx, ny, ch, -1, z, rng(), rng(), isAcc, scale);
    }

    /* 2) foreground layer — a few large letters drifting between the camera and the phrase (blurred separately) */
    const fgN = Math.round(cols * rows * 0.085);
    for (let i = 0; i < fgN; i++) {
      const z = rng() * 320;
      const nx = rng() * 2 - 1;
      let ny = rng() * 2 - 1;
      /* keep the centre band clear so the sentence stays readable */
      if (Math.abs(ny) < 0.24) ny = (ny >= 0 ? 1 : -1) * (0.24 + rng() * 0.22);
      const speck = rng() < 0.14;
      const ch = speck ? 46 - 32 : FILLER_CHARS[Math.floor(rng() * FILLER_CHARS.length)].charCodeAt(0) - 32;
      const isAcc = rng() < 0.12 ? 1 : 0;
      const scale = speck ? 0.5 + rng() * 0.5 : 1.15 + rng() * 1.5;
      fg.push(nx * 1.15, ny * 1.15, ch, -2, z, rng(), rng(), isAcc, scale);
    }

    /* 3) phrase glyphs — one centered line each on desktop, two lines on narrow screens */
    const narrow = vw < 640;
    const linesOf = (ph) => (narrow && ph.lines ? ph.lines : [ph.text]);
    const maxLen = PHRASES.reduce((m, ph) => Math.max(m, ...linesOf(ph).map((l) => l.length)), 1);
    const fit = narrow ? 0.84 : 0.72;
    const pitch = (vw * fit) / (maxLen * 0.94);
    const mag = clamp(pitch / cellW, 0.3, 7);
    if (glitchEl) {
      const gp = narrow ? Math.max(pitch, vw * 0.05) : pitch;
      glitchEl.style.setProperty('--gf', (gp * 0.915).toFixed(2) + 'px');
      glitchEl.style.setProperty('--gls', (gp * 0.36).toFixed(2) + 'px');
      glitchEl.style.setProperty('--glc', (gp * 0.14).toFixed(2) + 'px');
    }
    const row = (rows - 1) / 2;
    const lineGap = narrow ? 1.24 : 1.0;
    for (let pi = 0; pi < N; pi++) {
      const ph = PHRASES[pi];
      const lines = linesOf(ph);
      const L = lines.length;
      let base = 0;
      for (let li = 0; li < L; li++) {
        const text = lines[li].toUpperCase();
        const total = lines[li].length;
        const c0 = (cols - total) / 2;
        const r = row + (li - (L - 1) / 2) * lineGap;
        for (let ci = 0; ci < total; ci++) {
          const gi = base + ci;
          const acc = ph.accent.some(([a, b]) => gi >= a && gi < b) ? 1 : 0;
          const c = text[ci];
          const ch = c === '—' ? SLOT_EMDASH : c === '↓' ? SLOT_ARROW : c === '’' ? 39 - 32 : c.charCodeAt(0) - 32;
          data.push(c0 + ci, r, ch, pi, total > 1 ? ci / (total - 1) : 0, rng(), rng(), acc, mag);
        }
        base += total + 1;
      }
    }
    gs.instCount = data.length / 9;
    gl.bindBuffer(gl.ARRAY_BUFFER, gs.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gs.fgCount = fg.length / 9;
    gl.bindBuffer(gl.ARRAY_BUFFER, gs.fgBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fg), gl.STATIC_DRAW);
  }

  function initGL(gl) {
    gs = { gl, vw: 0, vh: 0, dpr: 1, cols: 0, rows: 0, cellW: 0, cellH: 0, instCount: 0 };
    gs.scene = program(gl, VS_SCENE, FS_SCENE);
    gs.blur = program(gl, VS_FULL, FS_BLUR);
    gs.comp = program(gl, VS_FULL, FS_COMP);

    const ac = document.createElement('canvas');
    ac.width = ATLAS_COLS * ATLAS_CW;
    ac.height = ATLAS_ROWS * ATLAS_CH;
    gs.atlasCanvas = ac;
    gs.atlasCtx = ac.getContext('2d');
    drawAtlas();
    gs.atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, gs.atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    uploadAtlas();

    gs.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gs.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gs.instBuf = gl.createBuffer();
    gs.fgBuf = gl.createBuffer();
    gs.emptyVao = gl.createVertexArray();

    const glyphVao = (instBuf) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gs.quadBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      const attrs = [[1, 2, 0], [2, 1, 8], [3, 1, 12], [4, 1, 16], [5, 1, 20], [6, 1, 24], [7, 1, 28], [8, 1, 32]];
      for (const [loc, size, off] of attrs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 36, off);
        gl.vertexAttribDivisor(loc, 1);
      }
      gl.bindVertexArray(null);
      return vao;
    };
    gs.vao = glyphVao(gs.instBuf);
    gs.fgVao = glyphVao(gs.fgBuf);

    gs.texA = makeTarget(gl);
    gs.texB = makeTarget(gl);
    gs.texC = makeTarget(gl);
    gs.texD = makeTarget(gl);

    onResize();
  }

  function onResize() {
    if (!gs) return;
    const gl = gs.gl;
    const vw = innerWidth, vh = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = Math.max(2, Math.round(vw * dpr));
    const ch = Math.max(2, Math.round(vh * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw; canvas.height = ch;
      allocTarget(gl, gs.texA, cw, ch);
      allocTarget(gl, gs.texB, cw, ch);
      allocTarget(gl, gs.texC, cw, ch);
      allocTarget(gl, gs.texD, cw, ch);
    }
    if (gs.vw !== vw || gs.vh !== vh) {
      gs.vw = vw; gs.vh = vh;
      buildLayout();
    }
    gs.dpr = dpr;
  }

  /* ---------------- frame ---------------- */
  function update(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    // after input goes quiet, settle onto the nearest phrase stop
    if (now - lastInput > 280) {
      const r = Math.round(target);
      if (r !== target) {
        target += (r - target) * (1 - Math.exp(-dt * 6.5));
        if (Math.abs(r - target) < 0.0008) target = r;
      }
    }

    p += (target - p) * (1 - Math.exp(-dt * 5.4));
    if (Math.abs(target - p) < 0.0006) p = target;

    const speed = Math.abs(p - prevP) / dt;
    prevP = p;
    warp += (clamp(speed * 0.42, 0, 1) - warp) * (1 - Math.exp(-dt * 7));

    const k = 1 - Math.exp(-dt * 3.2);
    tiltX += ((px * 2 - 1) - tiltX) * k;
    tiltY += ((py * 2 - 1) - tiltY) * k;

    if (!dashOpen && target >= END - 0.001 && p > 5.93) openDashboard();

    hud.classList.toggle('hint-off', p > 0.14);
    updateGlitch(now);
  }

  function draw(now) {
    const gl = gs.gl;
    const w = gs.texA.w, h = gs.texA.h;
    const cw = canvas.width, chh = canvas.height;
    const t = now / 1000;
    const intro = smoothstep(0, 1, clamp((now - introT0) / 1900, 0, 1));
    const dive = smoothstep(5.0, 5.86, p);
    const warpU = clamp(warp + dive * 0.9, 0, 1.6);
    const camZ = p * 560 + t * 34;
    const blurPx = (dive * 26 + warpU * 2.2) * gs.dpr;
    const nearPx = (8.5 + 5.5 * warpU + dive * 14) * gs.dpr;
    const fade = dive * 0.985;

    // 1) glyph volume into target A
    gl.bindFramebuffer(gl.FRAMEBUFFER, gs.texA.fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const sc = gs.scene;
    gl.useProgram(sc.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gs.atlas);
    gl.uniform1i(sc.u.uAtlas, 0);
    gl.uniform3fv(sc.u.uInk, INK);
    gl.uniform3fv(sc.u.uAccent, ACCENT);
    gl.uniform2f(sc.u.uRes, gs.vw, gs.vh);
    gl.uniform2f(sc.u.uCell, gs.cellW, gs.cellH);
    gl.uniform2f(sc.u.uTilt, tiltX, tiltY);
    gl.uniform1f(sc.u.uCols, gs.cols);
    gl.uniform1f(sc.u.uRows, gs.rows);
    gl.uniform1f(sc.u.uP, p);
    gl.uniform1f(sc.u.uTime, t);
    gl.uniform1f(sc.u.uIntro, intro);
    gl.uniform1f(sc.u.uHide0, glitchHide);
    gl.uniform1f(sc.u.uWarp, warpU);
    gl.uniform1f(sc.u.uCamZ, camZ);
    gl.bindVertexArray(gs.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, gs.instCount);

    // 1b) foreground layer into target C (composited over the phrase, defocused separately)
    gl.bindFramebuffer(gl.FRAMEBUFFER, gs.texC.fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.bindVertexArray(gs.fgVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, gs.fgCount);
    gl.bindVertexArray(null);

    // 2) horizontal blur A -> B  (and near layer C -> D)
    gl.disable(gl.BLEND);
    const bl = gs.blur;
    gl.useProgram(bl.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(bl.u.uTex, 0);
    gl.bindVertexArray(gs.emptyVao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, gs.texB.fb);
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, gs.texA.tex);
    gl.uniform2f(bl.u.uStep, blurPx / w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, gs.texD.fb);
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, gs.texC.tex);
    gl.uniform2f(bl.u.uStep, nearPx / w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3) composite (vertical blur of both layers, backdrop, grain, fade) to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, chh);
    const cp = gs.comp;
    gl.useProgram(cp.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gs.texB.tex);
    gl.uniform1i(cp.u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gs.texD.tex);
    gl.uniform1i(cp.u.uNear, 1);
    gl.uniform2f(cp.u.uRes, cw, chh);
    gl.uniform1f(cp.u.uTime, t);
    gl.uniform1f(cp.u.uBlurPx, blurPx);
    gl.uniform1f(cp.u.uNearPx, nearPx);
    gl.uniform1f(cp.u.uFade, fade);
    gl.uniform1f(cp.u.uGrain, 0.055);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  function frame(now) {
    raf = 0;
    if (dashOpen) return;
    if (innerWidth !== gs.vw || innerHeight !== gs.vh || Math.min(2, devicePixelRatio || 1) !== gs.dpr) onResize();
    update(now);
    draw(now);
    if (!dashOpen) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (active && !dashOpen && !raf) {
      lastNow = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  /* ---------------- dashboard open / close ---------------- */
  function setDashClass(on) {
    root.classList.toggle('dash-open', on);
    document.body.classList.toggle('dash-open', on);
  }
  function setUrlHash(hash) {
    try { history.replaceState(history.state, '', location.pathname + location.search + hash); } catch (e) {}
  }
  function hashSection() {
    if (!/^#d-[a-z]+$/.test(location.hash)) return null;
    const t = document.getElementById(location.hash.slice(1));
    return t && dash.contains(t) ? t : null;
  }
  function jumpToDashSection(t, behavior) {
    if (!t) return;
    const y = t.getBoundingClientRect().top - dash.getBoundingClientRect().top + dash.scrollTop - 44;
    dash.scrollTo({ top: Math.max(0, Math.round(y)), behavior: behavior || 'instant' });
  }
  function openDashboard(section) {
    if (dashOpen) return;
    dashOpen = true;
    if (glState !== 'idle') glHide();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    setDashClass(true);
    dash.removeAttribute('inert');
    layoutPin();
    if (section) jumpToDashSection(section, 'instant');
    else dash.scrollTo({ top: 0, behavior: 'instant' });
    pullAcc = 0;
    eng.sCur = 0; eng.sTgt = 0; eng.sActive = false; eng.prevY = 0; eng.vel = 0;
    startField();
    if (!runBoot()) {
      root.classList.add('lit');
      startReveal();
    }
  }
  function closeDashboard(mode) {
    if (!dashOpen) return;
    dashOpen = false;
    closeMenu();
    if (location.hash) setUrlHash('');
    stopField();
    cancelBoot();
    eng.sCur = 0; eng.sTgt = 0; eng.sActive = false; eng.prevY = 0; eng.vel = 0;
    root.classList.remove('lit');
    setDashClass(false);
    dash.setAttribute('inert', '');
    lastInput = performance.now();
    if (mode === 'start') {
      p = 0; target = 0; prevP = 0; warp = 0; introT0 = performance.now();
    } else {
      p = 5.42; target = LAST; prevP = p; warp = 0.3;
      hud.classList.remove('hint-off');
    }
    kick();
  }

  function wireDashboard() {
    dash.addEventListener('wheel', (e) => {
      if (!dashOpen) return;
      if (e.deltaY < 0 && dash.scrollTop <= 0) {
        pullAcc += -e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
        if (pullAcc > 60) { pullAcc = 0; closeDashboard('last'); }
      } else pullAcc = 0;
    }, { passive: true });

    let dy0 = 0, tracking = false;
    dash.addEventListener('touchstart', (e) => {
      if (!dashOpen) return;
      tracking = true; dy0 = e.touches[0].clientY; pullAcc = 0;
    }, { passive: true });
    dash.addEventListener('touchmove', (e) => {
      if (!dashOpen || !tracking) return;
      const y = e.touches[0].clientY;
      const dy = y - dy0;
      if (dash.scrollTop <= 0 && dy > 0) {
        pullAcc += dy;
        if (pullAcc > 120) { pullAcc = 0; tracking = false; closeDashboard('last'); }
      } else pullAcc = 0;
      dy0 = y;
    }, { passive: true });
    dash.addEventListener('touchend', () => { tracking = false; pullAcc = 0; }, { passive: true });

    btnBack.addEventListener('click', () => closeDashboard('last'));

    const skip = $('#skipIntro');
    if (skip) skip.addEventListener('click', (e) => {
      e.preventDefault();
      p = END; target = END;
      openDashboard();
      dash.focus({ preventScroll: true });
    });
  }

  /* ---------------- input ---------------- */
  function wireInput() {
    addEventListener('wheel', (e) => {
      if (!active || dashOpen) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      target = clamp(target + e.deltaY * unit * 0.0017, 0, END);
      lastInput = performance.now();
      kick();
    }, { passive: false });

    let tY = 0, tX = 0, tracking = false;
    addEventListener('touchstart', (e) => {
      if (!active || dashOpen || e.touches.length !== 1) return;
      tY = e.touches[0].clientY; tX = e.touches[0].clientX; tracking = true;
    }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (!active || dashOpen || !tracking || e.touches.length !== 1) return;
      const y = e.touches[0].clientY, x = e.touches[0].clientX;
      const dy = tY - y, dx = tX - x;
      if (Math.abs(dy) > Math.abs(dx)) {
        e.preventDefault();
        target = clamp(target + (dy / innerHeight) * 2.2, 0, END);
        lastInput = performance.now();
        tY = y; tX = x;
        kick();
      }
    }, { passive: false });
    addEventListener('touchend', () => { tracking = false; }, { passive: true });

    addEventListener('keydown', (e) => {
      if (!active || dashOpen) return;
      const k = e.key;
      if (k === ' ' && e.target && e.target.closest && e.target.closest('button, a')) return;
      if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') {
        e.preventDefault();
        target = clamp(Math.floor(target + 0.001) + 1, 0, END);
        lastInput = performance.now(); kick();
      } else if (k === 'ArrowUp' || k === 'PageUp') {
        e.preventDefault();
        target = clamp(Math.ceil(target - 0.001) - 1, 0, END);
        lastInput = performance.now(); kick();
      } else if (k === 'Home') {
        e.preventDefault();
        p = 0; target = 0; prevP = 0; warp = 0; introT0 = performance.now(); lastInput = performance.now(); kick();
      } else if (k === 'End') {
        e.preventDefault();
        target = END; lastInput = performance.now(); kick();
      }
    });

    addEventListener('pointermove', (e) => {
      px = e.clientX / innerWidth; py = e.clientY / innerHeight;
    }, { passive: true });

    let rzT = 0;
    addEventListener('resize', () => {
      if (!active) return;
      clearTimeout(rzT);
      rzT = setTimeout(() => {
        onResize();
        if (!dashOpen) { draw(performance.now()); kick(); }
      }, 100);
    });
  }

  let revealIO = null;
  function wireReveal() {
    if (!('IntersectionObserver' in window)) {
      dash.querySelectorAll('.rv').forEach((el) => el.classList.add('in'));
      return;
    }
    revealIO = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          const t = en.target;
          t.classList.add('in');
          revealIO.unobserve(t);
          if (t.classList.contains('d-stats')) countStats(t);
          if (dyna) {
            if (t.classList.contains('tw')) typeHeading(t);
            t.querySelectorAll('.tw').forEach((el) => typeHeading(el));
            t.querySelectorAll('[data-scramble]').forEach((el) => scrambleText(el));
          }
        }
      }
    }, { root: dash, threshold: 0.1 });
  }
  function startReveal() {
    if (revealIO) dash.querySelectorAll('.rv:not(.in)').forEach((el) => revealIO.observe(el));
    if (dyna) dash.querySelectorAll('.d-hero [data-scramble]').forEach((el) => scrambleText(el));
  }

  /* ---------------- boot ---------------- */
  let gl = null;
  if (!reduceMotion) {
    try {
      gl = canvas.getContext('webgl2', {
        antialias: false, alpha: false, premultipliedAlpha: false,
        depth: false, stencil: false, powerPreference: 'high-performance',
      });
    } catch (e) { gl = null; }
  }

  if (!gl) {
    enableFlat();
    return;
  }

  try {
    active = true;
    initGL(gl);
  } catch (err) {
    console.error(err);
    active = false; gs = null;
    enableFlat();
    return;
  }

  wireInput();
  initDashMotion();
  wireDashboard();
  wireReveal();

  const initialSec = hashSection();
  if (initialSec) {
    p = END; target = END;
    openDashboard(initialSec);
  }
  addEventListener('hashchange', () => {
    const t = hashSection();
    if (!t) return;
    if (!dashOpen) {
      p = END; target = END;
      openDashboard(t);
    } else {
      jumpToDashSection(t, 'smooth');
    }
  });

  introT0 = performance.now();
  lastNow = introT0;
  kick();

  if (document.fonts && document.fonts.load) {
    Promise.all([
      document.fonts.load('500 88px "Montserrat"'),
      document.fonts.load('600 88px "Montserrat"'),
      document.fonts.load('400 12px "IBM Plex Mono"'),
      document.fonts.load('500 12px "IBM Plex Mono"'),
    ]).then(refreshFonts).catch(() => {});
    setTimeout(refreshFonts, 2500);
  }
})();
