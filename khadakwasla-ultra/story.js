/* Fifty-Five — the 2D story: hero, dominoes, training choice, packing the
 * bag, the last-7-km walking game, the comic lightbox and optional sound.
 * The 3D race lives in race3d.js. Everything here degrades to plain HTML. */
(function () {
  'use strict';
  const R = window.KURunner;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------- sound (off by default) ---------------- */
  const Sound = {
    on: false, ctx: null,
    ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.on = false; } } return this.ctx; },
    tone(freq, dur, gain, type = 'sine', when = 0) {
      if (!this.on || !this.ensure()) return;
      const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
    },
    bell() { [523.25, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.tone(f, 2.6 - i * 0.35, 0.16 / (i + 1))); this.tone(523.25, 2.4, 0.12, 'sine', 0.9); },
    step() { this.tone(90 + Math.random() * 30, 0.08, 0.12, 'triangle'); },
    click() { this.tone(220 + Math.random() * 80, 0.07, 0.1, 'square'); },
  };
  window.KUSound = Sound;
  const sndBtn = $('[data-sound]');
  sndBtn?.addEventListener('click', () => {
    Sound.on = !Sound.on; Sound.ensure(); Sound.ctx?.resume?.();
    sndBtn.setAttribute('aria-pressed', String(Sound.on));
    sndBtn.textContent = Sound.on ? '♪ Sound on' : '♪ Sound off';
    if (Sound.on) Sound.tone(660, 0.4, 0.08);
  });

  /* ---------------- canvas helper ---------------- */
  function fitCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: r.width, h: r.height, dpr };
  }
  function noise1(seed) { // smooth 1D value noise
    const v = []; let s = seed;
    for (let i = 0; i < 256; i++) { s = (s * 16807) % 2147483647; v.push(s / 2147483647); }
    return (x) => { const i = Math.floor(x), f = x - i, a = v[((i % 256) + 256) % 256], b = v[(((i + 1) % 256) + 256) % 256], t = f * f * (3 - 2 * f); return a + (b - a) * t; };
  }
  function visible(el, cb) {
    if (!('IntersectionObserver' in window)) return cb(true);
    new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { rootMargin: '80px' }).observe(el);
  }

  /* ---------------- hero: a runner on an ink ridge ---------------- */
  (function hero() {
    const cv = $('[data-hero]'); if (!cv) return;
    const ctx = cv.getContext('2d');
    const layers = [0.18, 0.3, 0.5, 0.85].map((sp, i) => ({ sp, n: noise1(11 + i * 7), y: 0.46 + i * 0.075, amp: 0.12 - i * 0.02, f: 0.004 + i * 0.002 }));
    let on = true, t0 = performance.now(), raf = 0;
    function frame(now) {
      const { w, h, dpr } = fitCanvas(cv);
      const t = reduce ? 4 : (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // sun, low and early
      const mob = w < 720, SH = h; // on phones the canvas is its own block above the copy
      const sx = w * 0.8, sy = SH * (mob ? 0.28 : 0.26);
      ctx.fillStyle = 'rgba(196,100,47,0.14)'; ctx.beginPath(); ctx.arc(sx, sy, Math.min(w, h) * 0.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#e9a25a'; ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sx, sy, Math.min(w, h) * 0.075, 0, 7); ctx.fill(); ctx.stroke();
      const scroll = t * 60;
      layers.forEach((L, i) => {
        const base = SH * (mob ? L.y + 0.1 : L.y), off = scroll * L.sp;
        const yAt = (x) => base - L.n((x + off) * L.f) * SH * L.amp - L.n((x + off) * L.f * 3.1 + 40) * SH * L.amp * 0.3;
        ctx.beginPath(); ctx.moveTo(0, SH);
        for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, yAt(x));
        ctx.lineTo(w, SH); ctx.closePath();
        ctx.fillStyle = ['#efe5cf', '#e9dfc7', '#e3d7bc', '#ddd0b2'][i]; ctx.fill();
        ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 1.4 + i * 0.5; ctx.stroke();
        // contour lines inside the ridge
        ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(43,38,32,0.28)';
        for (let k = 1; k <= 3; k++) { ctx.beginPath(); for (let x = 0; x <= w + 8; x += 10) { const y = yAt(x) + k * (10 + i * 4); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      });
      // the road
      const gy = SH * (mob ? 0.84 : 0.8), gb = mob ? SH : h;
      ctx.fillStyle = '#cfc2a6'; ctx.fillRect(0, gy, w, gb - gy);
      ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = '#f6efe0'; ctx.setLineDash([40, 36]); ctx.lineDashOffset = scroll * 1.0; ctx.beginPath(); ctx.moveTo(0, gy + (gb - gy) * 0.45); ctx.lineTo(w, gy + (gb - gy) * 0.45); ctx.stroke(); ctx.setLineDash([]);
      if (mob) { ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, gb); ctx.lineTo(w, gb); ctx.stroke(); }
      else { const fade = ctx.createLinearGradient(0, 0, w * 0.62, 0); fade.addColorStop(0, 'rgba(244,236,218,0.94)'); fade.addColorStop(0.75, 'rgba(244,236,218,0.8)'); fade.addColorStop(1, 'rgba(244,236,218,0)'); ctx.fillStyle = fade; ctx.fillRect(0, 0, w * 0.62, h); }
      // the runner
      const sc = mob ? clamp(SH / 260, 0.8, 1.3) : clamp(h / 470, 0.9, 1.8), phase = (t * 1.45) % 1;
      const pose = R.Poses.run(phase);
      const x = mob ? w * 0.62 : w * 0.8;
      R.draw(ctx, pose, { x, y: gy + (gb - gy) * 0.3 - R.footY(pose) * sc, scale: sc });
      if (!reduce && on) raf = requestAnimationFrame(frame);
    }
    visible(cv, (v) => { on = v; cancelAnimationFrame(raf); if (v || reduce) raf = requestAnimationFrame(frame); });
    window.addEventListener('resize', () => reduce && requestAnimationFrame(frame));
  })();

  /* ---------------- dominoes ---------------- */
  (function dominoes() {
    const box = $('[data-dominoes]'); if (!box) return;
    const ds = $$('.domino', box), hint = $('[data-domino-hint]');
    let busy = false;
    function topple() {
      if (busy) return; busy = true;
      const down = ds[0].classList.contains('is-down');
      if (hint) hint.textContent = down ? 'Tap the first domino.' : 'Three years, one push.';
      ds.forEach((d, i) => setTimeout(() => { d.classList.toggle('is-down', !down); if (!down) Sound.click(); if (i === ds.length - 1) busy = false; }, reduce ? 0 : (down ? (ds.length - 1 - i) : i) * 230));
    }
    ds.forEach((d) => d.addEventListener('click', topple));
  })();

  /* ---------------- training ladder + the choice ---------------- */
  (function training() {
    const bars = $$('[data-ladder] .ladder__bar');
    if (bars.length && !reduce) {
      bars.forEach((b) => b.style.setProperty('--grow', 0));
      let done = false;
      visible($('[data-ladder]'), (v) => { if (v && !done) { done = true; bars.forEach((b, i) => setTimeout(() => b.style.setProperty('--grow', 1), i * 140)); } });
    }
    const box = $('[data-choice]'); if (!box) return;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      $$('[data-pick]', box).forEach((x) => { x.disabled = true; x.style.opacity = x === b ? 1 : 0.4; });
      $(`[data-out="${b.dataset.pick}"]`, box).hidden = false;
      setTimeout(() => { $('[data-out="both"]', box).hidden = false; }, reduce ? 0 : 900);
    });
  })();

  /* ---------------- pack the route bag ---------------- */
  (function pack() {
    const root = $('[data-pack]'), svg = $('[data-bag]'); if (!root || !svg) return;
    const INK = '#2b2620';
    const icons = {
      gel: (x, y) => [0, 1, 2, 3].map((i) => `<rect x="${x + i * 13}" y="${y}" width="16" height="30" rx="3" fill="#f0b43c" stroke="${INK}" stroke-width="2" transform="rotate(${-8 + i * 6} ${x + i * 13 + 8} ${y + 15})"/>`).join(''),
      salt: (x, y) => `<rect x="${x}" y="${y + 6}" width="60" height="20" rx="10" fill="#e9eef1" stroke="${INK}" stroke-width="2"/><text x="${x + 30}" y="${y + 20}" font-family="IBM Plex Mono" font-size="9" text-anchor="middle">SALT</text>`,
      cap: (x, y) => `<path d="M${x} ${y + 26} q0 -26 28 -26 q28 0 28 26z" fill="#f7f5ef" stroke="${INK}" stroke-width="2"/><path d="M${x + 50} ${y + 24} h22 q4 0 2 4 h-26z" fill="#f7f5ef" stroke="${INK}" stroke-width="2"/><line x1="${x + 20}" x2="${x + 34}" y1="${y + 10}" y2="${y + 10}" stroke="#3c8f6e" stroke-width="3"/>`,
      goggles: (x, y) => `<ellipse cx="${x + 15}" cy="${y + 15}" rx="15" ry="10" fill="#2d6fd3" stroke="${INK}" stroke-width="2"/><ellipse cx="${x + 47}" cy="${y + 15}" rx="15" ry="10" fill="#2d6fd3" stroke="${INK}" stroke-width="2"/><path d="M${x + 29} ${y + 13} q2 -5 4 0" fill="none" stroke="${INK}" stroke-width="2"/>`,
      bottle: (x, y) => `<rect x="${x + 6}" y="${y + 6}" width="22" height="44" rx="7" fill="#eedb4a" stroke="${INK}" stroke-width="2"/><rect x="${x + 10}" y="${y}" width="14" height="9" rx="2" fill="${INK}"/><path d="M${x + 28} ${y + 14} q12 0 12 14 q0 14 -12 14" fill="none" stroke="${INK}" stroke-width="3"/>`,
      bib: (x, y) => `<rect x="${x}" y="${y}" width="66" height="40" rx="3" fill="#fcfbf7" stroke="${INK}" stroke-width="2"/><rect x="${x}" y="${y}" width="66" height="9" fill="#e2552b"/><text x="${x + 33}" y="${y + 32}" font-family="Instrument Serif, serif" font-size="20" text-anchor="middle" fill="#e2552b">55195</text>`,
    };
    const slots = { gel: [62, 100], salt: [160, 104], cap: [52, 150], goggles: [150, 160], bottle: [112, 196], bib: [176, 206] };
    const base = `<path d="M40 70 q0 -40 40 -40 h140 q40 0 40 40 v170 q0 20 -20 20 h-180 q-20 0 -20 -20z" fill="#3c8f6e" stroke="${INK}" stroke-width="3.5"/>
      <path d="M60 86 h180 v158 h-180z" fill="#2f735a" stroke="${INK}" stroke-width="2.5" stroke-dasharray="6 5"/>
      <path d="M110 30 q40 -40 80 0" fill="none" stroke="${INK}" stroke-width="7"/>
      <text x="150" y="64" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle" fill="#f4ecda" letter-spacing="2">ROUTE BAG</text>`;
    const packed = new Set();
    const draw = () => {
      let s = base;
      for (const k of packed) s += `<g class="drop">${icons[k](...slots[k])}</g>`;
      if (packed.size === 6) s += `<g><rect x="70" y="120" width="160" height="50" rx="8" fill="#fbf6ea" stroke="${INK}" stroke-width="2.5" transform="rotate(-4 150 145)"/><text x="150" y="152" font-family="Caveat, cursive" font-weight="700" font-size="26" text-anchor="middle" transform="rotate(-4 150 145)">Packed. Lights out.</text></g>`;
      svg.innerHTML = s;
    };
    draw();
    const style = document.createElement('style');
    style.textContent = `@keyframes ku-drop { from { transform: translateY(-60px); opacity: 0 } to { transform: none; opacity: 1 } } [data-bag] .drop:last-of-type { animation: ku-drop .45s cubic-bezier(.3,1.4,.5,1) } @media (prefers-reduced-motion: reduce) { [data-bag] .drop { animation: none !important } }`;
    document.head.appendChild(style);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-item]'); if (!b || packed.has(b.dataset.item)) return;
      packed.add(b.dataset.item); b.classList.add('is-packed'); b.setAttribute('aria-pressed', 'true'); Sound.click();
      $('[data-pack-count]').textContent = packed.size === 6 ? '6 / 6 packed — asleep at 11, alarm at 1:30' : `${packed.size} / 6 packed`;
      draw();
    });
  })();

  /* ---------------- the wall: walk km 48 → 55 ---------------- */
  (function wall() {
    const box = $('[data-wall]'); if (!box) return;
    const cv = $('[data-wall-canvas]', box), ctx = cv.getContext('2d');
    const kmEl = $('[data-wall-km]'), clockEl = $('[data-wall-clock]'), thought = $('[data-wall-thought]');
    const btn = $('[data-walk]'), skip = $('[data-wall-skip]');
    const THOUGHTS = [
      [48.05, 'The sun was at its peak.'],
      [48.8, 'The pain was excruciating.'],
      [49.6, 'The mind was blank.'],
      [50.4, 'Why did I even dare to register for this ultra?'],
      [51.3, 'I just knew — I have to keep going, no matter what.'],
      [52.2, 'Slowly, continuously, consistently, persistently…'],
      [53.1, 'Every ounce of energy. Every training-run lesson.'],
      [54.0, 'The scene of crossing the finish line renders in your mind.'],
    ];
    const STOP = 'If I stop now, it’s really going to be tough to continue later.';
    const S = { km: 48, v: 0, hold: false, stopFor: 0, stiff: 0, phase: 0, done: false, doneAt: 0, lastStep: 0, started: false };
    const n = noise1(5);
    const clock = (km) => {
      const sec = 11 * 3600 + ((km - 48) / 7) * (67 * 60 + 4);
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
      return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };
    const setHold = (v) => {
      if (S.done) return;
      S.hold = v; S.started = true; btn.setAttribute('aria-pressed', String(v));
      btn.textContent = v ? 'Walking… (let go to stop)' : 'Hold to walk';
      Sound.ensure(); Sound.ctx?.resume?.();
      if (v) kick();
    };
    let showing = '';
    const say = (txt, stop) => {
      if (showing === txt) return; showing = txt;
      thought.textContent = txt; thought.classList.toggle('is-on', !!txt); thought.classList.toggle('is-stop', !!stop);
    };

    // input: pointer hold, Space hold, keyboard click toggles
    let pointerHeld = false;
    btn.addEventListener('pointerdown', (e) => { pointerHeld = true; btn.setPointerCapture?.(e.pointerId); setHold(true); });
    const up = () => { if (pointerHeld) { pointerHeld = false; setHold(false); } };
    btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('click', (e) => { if (e.detail === 0) setHold(!S.hold); }); // keyboard Enter/Space on the button
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    let inView = false;
    visible(box, (v) => { inView = v; if (v) kick(); });
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || !inView || S.done || document.activeElement === btn) return;
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(document.activeElement?.tagName)) return;
      e.preventDefault(); if (!e.repeat) setHold(true);
    });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space' && !pointerHeld && document.activeElement !== btn) setHold(false); });
    skip.addEventListener('click', () => { S.km = 55; finish(); kick(); });

    function finish() {
      if (S.done) return;
      S.done = true; S.hold = false; S.doneAt = performance.now();
      btn.textContent = 'Finished — 12:07:04'; btn.disabled = true; btn.setAttribute('aria-pressed', 'false'); skip.hidden = true;
      say('12:07:04 on the arch clock. 55 km. Done.');
      Sound.bell();
    }

    let raf = 0, last = performance.now();
    function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!S.done) {
        const target = S.hold ? 1 : 0;
        const accel = S.hold ? 1.6 / (1 + S.stiff) : 5;
        S.v += (target - S.v) * Math.min(1, accel * dt);
        if (S.v < 0.02 && !S.hold) { S.v = 0; if (S.started) S.stopFor += dt; } else S.stopFor = 0;
        if (S.stopFor > 1.2) S.stiff = Math.min(3, S.stiff + dt * 0.8); else if (S.hold) S.stiff = Math.max(0, S.stiff - dt * 0.4);
        S.km = Math.min(55, S.km + S.v * dt * 0.26);
        S.phase = (S.phase + S.v * dt * 0.95) % 1;
        if (S.v > 0.2 && S.phase < S.lastStep) Sound.step();
        if (S.v > 0.2 && ((S.phase + 0.5) % 1) < ((S.lastStep + 0.5) % 1)) Sound.step();
        S.lastStep = S.phase;
        if (S.km >= 55) finish();
        else if (S.stopFor > 1.2) say(STOP, true);
        else { let t = ''; for (const [k, s] of THOUGHTS) if (S.km >= k && S.km < k + 0.72) t = s; if (!S.started) t = 'Hold the button to take the first step.'; say(t); }
      }
      kmEl.textContent = S.km.toFixed(S.km >= 55 ? 0 : 1);
      clockEl.textContent = clock(S.km);
      draw(now);
      const anim = S.v > 0.001 || S.hold || (S.done && now - S.doneAt < 6000) || !reduce;
      if (inView && anim) raf = requestAnimationFrame(tick);
    }

    function draw(now) {
      const { w, h, dpr } = fitCanvas(cv);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const INK = '#2b2620', RUST = '#c4642f';
      const p = (S.km - 48) / 7; // 0 → 1
      // sky gets whiter and hotter
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      g.addColorStop(0, `rgb(${Math.round(lerp(248, 252, p))},${Math.round(lerp(222, 238, p))},${Math.round(lerp(176, 206, p))})`); g.addColorStop(1, '#f6e5c2');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const hy = h * 0.52, sx = w * 0.5, sy = h * 0.16, sr = Math.min(w, h) * 0.075;
      const t = now / 1000;
      ctx.strokeStyle = RUST; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + (reduce ? 0 : t * 0.08), r0 = sr * 1.3, r1 = sr * (i % 2 ? 1.9 : 2.3);
        ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0); ctx.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); ctx.stroke();
      }
      ctx.fillStyle = RUST; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill(); ctx.stroke();
      // far hills
      ctx.beginPath(); ctx.moveTo(0, hy);
      for (let x = 0; x <= w; x += 10) ctx.lineTo(x, hy - n(x * 0.008 + 3) * h * 0.08 - 6);
      ctx.lineTo(w, hy); ctx.closePath(); ctx.fillStyle = '#ead7b0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      // ground + road in perspective
      ctx.fillStyle = '#e9cf98'; ctx.fillRect(0, hy, w, h - hy);
      const vx = w * 0.5, rw = w * 0.42;
      ctx.beginPath(); ctx.moveTo(vx - 12, hy); ctx.lineTo(vx + 12, hy); ctx.lineTo(vx + rw, h); ctx.lineTo(vx - rw, h); ctx.closePath(); ctx.fillStyle = '#b8ad9b'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      // world distance in metres drives the dashes, the tufts and the km stones
      const m = (S.km - 48) * 1000;
      const proj = (d) => { const z = d / 60; return hy + (h - hy) / (1 + z); }; // d = metres ahead of the runner's feet line
      ctx.fillStyle = '#fdf6e4';
      for (let k = 0; k < 18; k++) {
        const d0 = ((k * 12 - (m % 12)) + 12) % (18 * 12), y0 = proj(d0 + 5), y1 = proj(d0);
        const s0 = (y0 - hy) / (h - hy), s1 = (y1 - hy) / (h - hy);
        ctx.beginPath(); ctx.moveTo(vx - 3 * s0, y0); ctx.lineTo(vx + 3 * s0, y0); ctx.lineTo(vx + 5 * s1, y1); ctx.lineTo(vx - 5 * s1, y1); ctx.fill();
      }
      // heat shimmer
      if (!reduce) { ctx.strokeStyle = 'rgba(253,246,228,0.7)'; ctx.lineWidth = 1.6; for (let i = 0; i < 3; i++) { const y = hy + 10 + i * 9; ctx.beginPath(); for (let x = vx - 70; x <= vx + 70; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.12 + t * 4 + i) * 2); ctx.stroke(); } }
      // grass tufts on both verges
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      for (let k = 0; k < 14; k++) {
        const d = ((k * 17 - (m % 17)) + 17 * 14) % (17 * 14), y = proj(d), s = (y - hy) / (h - hy);
        for (const side of [-1, 1]) {
          const x = vx + side * (rw * s + 20 + 60 * s * n(k + (side > 0 ? 50 : 0)));
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6 * s, y - 18 * s); ctx.moveTo(x, y); ctx.lineTo(x, y - 24 * s); ctx.moveTo(x, y); ctx.lineTo(x + 7 * s, y - 16 * s); ctx.stroke();
        }
      }
      // the next km stone, on the right verge
      const nextKm = Math.min(55, Math.floor(S.km) + 1), dStone = (nextKm - S.km) * 1000;
      if (nextKm <= 54 && dStone < 260) {
        const y = proj(dStone), s = (y - hy) / (h - hy), x = vx + rw * s + 40 * s, sw = 54 * s, sh = 70 * s;
        ctx.fillStyle = '#fbf8ee'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - sh + sw / 2); ctx.arc(x + sw / 2, y - sh + sw / 2, sw / 2, Math.PI, 0); ctx.lineTo(x + sw, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f3a63c'; ctx.beginPath(); ctx.arc(x + sw / 2, y - sh + sw / 2, sw / 2, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.font = `${Math.max(8, 24 * s)}px "Instrument Serif", serif`; ctx.textAlign = 'center'; ctx.fillText(String(nextKm), x + sw / 2, y - sh * 0.25);
      }
      // the finish arch rises out of the road in the last 250 m
      const dFin = (55 - S.km) * 1000;
      if (dFin < 250) {
        const y = proj(dFin), s = (y - hy) / (h - hy), aw = rw * s * 1.25, ah = 230 * s;
        ctx.fillStyle = '#2f8f8a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.fillRect(vx - aw, y - ah, 20 * s + 4, ah); ctx.strokeRect(vx - aw, y - ah, 20 * s + 4, ah);
        ctx.fillRect(vx + aw - 20 * s - 4, y - ah, 20 * s + 4, ah); ctx.strokeRect(vx + aw - 20 * s - 4, y - ah, 20 * s + 4, ah);
        ctx.fillRect(vx - aw - 8, y - ah - 34 * s, aw * 2 + 16, 40 * s); ctx.strokeRect(vx - aw - 8, y - ah - 34 * s, aw * 2 + 16, 40 * s);
        ctx.fillStyle = '#fffaf0'; ctx.font = `${Math.max(8, 30 * s)}px "Instrument Serif", serif`; ctx.textAlign = 'center'; ctx.fillText('F I N I S H', vx, y - ah - 6 * s);
        ctx.fillStyle = '#d8402e'; ctx.beginPath(); ctx.moveTo(vx - aw * 0.6, y); ctx.lineTo(vx + aw * 0.6, y); ctx.lineTo(vx + rw * 0.7, h); ctx.lineTo(vx - rw * 0.7, h); ctx.fill();
      }
      // confetti once finished
      if (S.done) {
        const e = (now - S.doneAt) / 1000, cols = [RUST, '#2d6fd3', '#f3d04a', '#3c8f6e', '#bfe8cf'];
        for (let i = 0; i < 70; i++) {
          const x = (n(i * 3.3) * 1.4 - 0.2) * w, y = ((n(i * 7.1) * 0.6 + (reduce ? 0.3 : e * (0.12 + n(i) * 0.12))) % 1) * h;
          ctx.save(); ctx.translate(x, y); ctx.rotate(i + (reduce ? 0 : e * 3)); ctx.fillStyle = cols[i % 5]; ctx.fillRect(-5, -2.5, 10, 5); ctx.restore();
        }
      }
      // the runner
      const sc = clamp(h / 300, 0.9, 1.9);
      const pose = S.done ? R.Poses.victory((now / 1000) % 1) : S.stopFor > 1.2 ? R.Poses.walk(0.25, { lean: 24, head: 30, sweat: 4 }) : R.Poses.walk(S.phase, { sweat: 2 + Math.round(p * 3), head: 12 + p * 10 });
      const gy = h * 0.93;
      R.draw(ctx, pose, { x: w * 0.47, y: gy - R.footY(pose) * sc, scale: sc });
      ctx.fillStyle = 'rgba(43,38,32,0.18)'; ctx.beginPath(); ctx.ellipse(w * 0.47 + 10 * sc, gy, 34 * sc, 6 * sc, 0, 0, 7); ctx.fill();
    }
    kick();
    window.addEventListener('resize', kick);
  })();

  /* ---------------- comic lightbox (inline SVG, crisper than the PNG) ---------------- */
  (function comic() {
    const strip = $('[data-strip]'), dlg = $('[data-lightbox]'), body = $('[data-lightbox-body]');
    if (!strip || !dlg || !window.KUComic || typeof dlg.showModal !== 'function') return;
    const panels = window.KUComic.panels;
    let at = 0;
    const show = (i) => { at = (i + panels.length) % panels.length; body.innerHTML = panels[at].fn(); body.querySelector('svg')?.setAttribute('aria-label', panels[at].alt); };
    $$('.panel', strip).forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); show(i); dlg.showModal(); }));
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lb]');
      if (b) { if (b.dataset.lb === 'close') dlg.close(); else show(at + Number(b.dataset.lb)); return; }
      if (e.target === dlg) dlg.close();
    });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
  })();
})();
