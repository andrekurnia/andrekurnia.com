/* KubeLumen band on the dashboard: the lamp (the KubeLumen logo) searching a dark, simulated cluster.
   Same behaviour as the hero on kubelumen.andrekurnia.com, sized for the band. */
{
  const canvas = document.getElementById('klBeam');
  const ctx = canvas && canvas.getContext('2d');
  if (ctx) {
    const pauseBtn = document.getElementById('klPause');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SPREAD = 0.15;                       // half angle of the beam
    const pods = [];                           // every hexagon
    const bad = [                              // where the three broken pods sit (share of width / height)
      { name: 'report-export', fx: 0.44, fy: 0.24 },
      { name: 'api', fx: 0.64, fy: 0.72 },
      { name: 'web', fx: 0.83, fy: 0.33 }
    ];
    let W = 0, H = 0, S = 17, lamp = { x: 0, y: 0, r: 25 };
    let angle = 0, goal = 0, active = -1;
    let turn = 1, nextTurn = 0, holdUntil = 0, pointing = false, paused = calm, visible = true, frame = 0, last = 0;

    // Same scattered layout on every visit
    const random = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(4127);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const aim = p => Math.atan2(p.y - lamp.y, p.x - lamp.x);

    function layout() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = W < 700 ? 17 : 25;
      lamp = { r: W < 700 ? 25 : 42, y: H * 0.5, x: Math.max(W * 0.05, 20, (W - 1240) / 2) + (W < 700 ? 25 : 42) };
      pods.length = 0;
      const dx = S * 2.02, dy = S * 1.76, start = lamp.x + lamp.r * 3.4;
      for (let row = 0, y = S * 1.05; y < H + S; row++, y += dy)
        for (let x = start + (row % 2) * dx / 2; x < W + S; x += dx)
          if (random() > 0.2) pods.push({ x, y, l: 0, bad: null, found: false });
      for (const b of bad) {
        const tx = start + (W - start) * ((b.fx - 0.3) / 0.7), ty = H * b.fy;
        let best = null, d = 1e9;
        for (const p of pods) { const q = Math.hypot(p.x - tx, p.y - ty); if (q < d && !p.bad) { d = q; best = p; } }
        if (best) { best.bad = b; b.pod = best; } else b.pod = null;
      }
    }

    function hex(x, y, s) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const t = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(x + s * Math.cos(t), y + s * Math.sin(t)); }
      ctx.closePath();
    }

    function cone(spread, near, far) {
      const reach = W * 1.4, c = Math.cos(angle), s = Math.sin(angle), r = lamp.r;
      const g = ctx.createLinearGradient(lamp.x, lamp.y, lamp.x + c * W, lamp.y + s * W);
      g.addColorStop(0, near); g.addColorStop(1, far);
      const ox = lamp.x + c * r * 1.35, oy = lamp.y + s * r * 1.35, w = r * 0.42;
      ctx.beginPath();
      ctx.moveTo(ox - s * -w, oy - c * w);
      ctx.lineTo(ox + Math.cos(angle - spread) * reach, oy + Math.sin(angle - spread) * reach);
      ctx.lineTo(ox + Math.cos(angle + spread) * reach, oy + Math.sin(angle + spread) * reach);
      ctx.lineTo(ox + s * -w, oy + c * w);
      ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      // The beam, soft at the sides, with a trace of warm and cool like light through a real lens
      cone(SPREAD * 1.22, 'rgba(255,190,170,.13)', 'rgba(255,190,170,.02)');
      cone(SPREAD * 1.12, 'rgba(147,180,255,.24)', 'rgba(147,180,255,.05)');
      cone(SPREAD, 'rgba(234,241,255,.7)', 'rgba(170,198,255,.24)');
      cone(SPREAD * 0.5, 'rgba(255,255,255,.3)', 'rgba(255,255,255,.03)');

      // Shadows fall away from the lamp
      for (const p of pods) if (p.l > 0.04) {
        const t = aim(p), c = Math.cos(t), s = Math.sin(t), k = S * 0.86, len = S * 3.2;
        const g = ctx.createLinearGradient(p.x, p.y, p.x + c * len, p.y + s * len);
        g.addColorStop(0, `rgba(9,19,42,${0.62 * p.l})`); g.addColorStop(1, 'rgba(9,19,42,0)');
        ctx.beginPath();
        ctx.moveTo(p.x - s * k, p.y + c * k); ctx.lineTo(p.x + s * k, p.y - c * k);
        ctx.lineTo(p.x + s * k + c * len, p.y - c * k + s * len); ctx.lineTo(p.x - s * k + c * len, p.y + c * k + s * len);
        ctx.fillStyle = g; ctx.fill();
      }

      // Pods: all alike in the dark, only the light tells them apart
      for (const p of pods) {
        const lit = p.bad ? [255, 128, 118] : [220, 231, 255];
        hex(p.x, p.y, S * 0.94);
        ctx.fillStyle = rgb(mix([18, 35, 70], lit, p.l * (p.bad ? 1 : 0.95))); ctx.fill();
        ctx.lineWidth = p.found && p.l < 0.5 ? 2 : 1;
        ctx.strokeStyle = p.found && p.l < 0.5 ? 'rgb(255,155,147)' : rgb(mix([38, 58, 104], [255, 255, 255], p.l));
        ctx.stroke();
        if (p.bad && p.l > 0.25) {
          ctx.fillStyle = `rgba(70,10,8,${p.l})`;
          ctx.fillRect(p.x - S * 0.075, p.y - S * 0.42, S * 0.15, S * 0.5);
          ctx.beginPath(); ctx.arc(p.x, p.y + S * 0.32, S * 0.1, 0, 7); ctx.fill();
        }
      }

      // Name tags for broken pods in the light
      for (const b of bad) {
        const p = b.pod; if (!p || p.l < 0.5) continue;
        ctx.globalAlpha = smooth((p.l - 0.5) * 2.4);
        ctx.font = `600 ${W < 700 ? 12 : 15}px Montserrat, sans-serif`;
        const w = ctx.measureText(b.name).width + 20, h = W < 700 ? 26 : 32;
        const x = clamp(p.x + S * 1.2, 6, W - w - 6), y = clamp(p.y - S - h - 2, 6, H - h - 6);
        ctx.fillStyle = '#081326'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
        ctx.strokeStyle = 'rgba(147,180,255,.45)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#eaf1ff'; ctx.textBaseline = 'middle'; ctx.fillText(b.name, x + 10, y + h / 2 + 1);
        ctx.globalAlpha = 1;
      }

      // The lamp: a glass ball lit from inside
      const { x, y, r } = lamp, c = Math.cos(angle), s = Math.sin(angle);
      let g = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2.5);
      g.addColorStop(0, 'rgba(147,180,255,.36)'); g.addColorStop(1, 'rgba(147,180,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.5, 0, 7); ctx.fill();
      g = ctx.createRadialGradient(x + c * r * 0.42, y + s * r * 0.42, r * 0.05, x, y, r);
      g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#f1f5ff'); g.addColorStop(0.86, '#b9ccf8'); g.addColorStop(1, '#7f9be0');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.lineWidth = r * 0.06; ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.arc(x, y, r * 0.9, angle + 2.3, angle + 3.9); ctx.stroke();
    }

    // Movement depends on time, not on frames, so it looks the same on every screen
    function step(now, instant) {
      const dt = clamp(now - last, 0, 1000); last = now;
      const ease = ms => 1 - Math.exp(-dt / ms);
      if (!pointing && !paused && now > holdUntil && now > nextTurn) { turn = (turn + 1) % 3; nextTurn = now + 3600; }
      if (!pointing) goal = aim(bad[turn].pod);
      angle = instant ? goal : angle + (goal - angle) * ease(pointing ? 95 : 325);
      let top = -1, most = 0.55;
      for (const p of pods) {
        const off = Math.abs(aim(p) - angle);
        const want = smooth((SPREAD * 1.12 - off) / (SPREAD * 0.35)) * (1 - 0.26 * clamp((p.x - lamp.x) / W, 0, 1) * (p.bad ? 0.4 : 1));
        p.l = instant ? want : p.l + (want - p.l) * ease(120);
        if (p.bad && p.l > most) { most = p.l; top = bad.indexOf(p.bad); p.found = true; }
      }
      if (top >= 0 && (pointing || now > holdUntil || top === turn)) active = top;
      draw();
    }

    function loop(now) {
      frame = 0;
      step(now, false);
      const settled = paused && !pointing && Math.abs(goal - angle) < 0.0005;
      if (visible && !settled) frame = requestAnimationFrame(loop);
    }
    const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(loop); } };

    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < lamp.x + lamp.r) return;
      pointing = true; goal = clamp(Math.atan2(y - lamp.y, x - lamp.x), -0.8, 0.8); wake();
    });
    const release = () => { if (pointing) { pointing = false; if (active >= 0) turn = active; holdUntil = performance.now() + 1500; wake(); } };
    canvas.addEventListener('pointerleave', release);
    canvas.addEventListener('pointercancel', release);

    const label = () => {
      if (!pauseBtn) return;
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-label', paused ? 'Play the beam animation' : 'Pause the beam animation');
    };
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => { paused = !paused; nextTurn = 0; label(); wake(); });
      if (calm) pauseBtn.hidden = true;
    }
    label();

    const start = () => {
      layout();
      if (!H || !bad[turn].pod) return;
      step(performance.now(), true);
      nextTurn = performance.now() + 3600;
      if (!calm) wake();
    };
    const resizer = new ResizeObserver(() => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) start(); });
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !calm) wake(); });
    watcher.observe(canvas);
    start();
    document.fonts.ready.then(() => { if (H && bad[turn].pod) draw(); });
  }
}
