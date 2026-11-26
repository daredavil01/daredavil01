/* "Fifty-Five" — the five-panel comic of the Khadakwasla Ultra 55 km.
 * Every panel is an 800×800 SVG string built from the runner rig, so the page
 * shows them inline and tools/ku-comic.mjs exports the same panels as PNGs.
 * Captions and balloons quote the blog (lightly trimmed), never invent. */
(function (root) {
  'use strict';
  const R = root.KURunner, P = R.Poses;

  const INK = '#2b2620', PAPER = '#f4ecda', PAPER2 = '#e6dcc4', RUST = '#c4642f';
  const NIGHT = '#0f2a47', NIGHT2 = '#13365b', PALE = '#dfe9f1', NRUST = '#e0864f';
  const W = 800;

  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function wrap(text, max) {
    const out = []; let line = '';
    for (const w of text.split(' ')) {
      if ((line + ' ' + w).trim().length > max) { out.push(line.trim()); line = w; } else line += ' ' + w;
    }
    if (line.trim()) out.push(line.trim());
    return out;
  }
  /** A hand-drawn rectangle: jittered corners, slightly overshooting strokes. */
  function rough(x, y, w, h, seed, o = {}) {
    const r = rng(seed), j = () => (r() - 0.5) * (o.j ?? 3);
    const pts = [[x + j(), y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()]];
    const d = `M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
    return `<path d="${d}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.sw ?? 3}" stroke-linejoin="round"/>`;
  }
  function text(x, y, str, o = {}) {
    return `<text x="${x}" y="${y}" font-family="${o.font ?? 'Newsreader, Georgia, serif'}" font-size="${o.size ?? 22}" fill="${o.fill ?? INK}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.style ? ` font-style="${o.style}"` : ''}>${esc(str)}</text>`;
  }
  function caption(x, y, w, kicker, body, o = {}) {
    const lines = wrap(body, o.max ?? Math.floor(w / 10.4));
    const h = 52 + lines.length * 27;
    let s = rough(x, y, w, h, x * 7 + y, { fill: o.fill ?? PAPER, stroke: o.ink ?? INK, sw: 2.6 });
    s += text(x + 18, y + 30, kicker, { font: 'IBM Plex Mono, monospace', size: 15, fill: o.rust ?? RUST, ls: 1.5, weight: 500 });
    lines.forEach((l, i) => { s += text(x + 18, y + 60 + i * 27, l, { size: 22, fill: o.ink ?? INK }); });
    return s;
  }
  /** Speech or thought balloon with a tail pointing at [tx, ty]. */
  function balloon(cx, cy, w, body, tx, ty, o = {}) {
    const lines = wrap(body, o.max ?? Math.floor(w / 13));
    const fs = o.size ?? 30, h = lines.length * (fs * 0.98) + 36;
    const fill = o.fill ?? '#fffdf6', ink = o.ink ?? INK;
    let s = '';
    if (o.thought) {
      const r = rng(cx + cy);
      let path = '';
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, bx = cx + Math.cos(a) * w / 2, by = cy + Math.sin(a) * h / 2;
        path += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(h / 4.4 + r() * 8).toFixed(1)}" fill="${fill}" stroke="${ink}" stroke-width="3"/>`;
      }
      s += path + `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" fill="${fill}"/>`;
      for (let i = 1; i <= 3; i++) {
        const t = 0.45 + i * 0.16, bx = cx + (tx - cx) * t, by = cy + (ty - cy) * t;
        s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${12 - i * 3}" fill="${fill}" stroke="${ink}" stroke-width="2.6"/>`;
      }
    } else {
      const dx = tx - cx, dy = ty - cy, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
      const b0 = [cx + nx * 18, cy + ny * 18], b1 = [cx - nx * 18, cy - ny * 18];
      s += `<path d="M${b0.join(' ')}L${tx} ${ty}L${b1.join(' ')}Z" fill="${fill}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
      s += `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 + 6}" ry="${h / 2 + 4}" fill="${fill}" stroke="${ink}" stroke-width="3"/>`;
      s += `<path d="M${b0.join(' ')}L${tx} ${ty}L${b1.join(' ')}" fill="${fill}" stroke="none"/>`;
    }
    const y0 = cy - (lines.length - 1) * fs * 0.49 + fs * 0.32;
    lines.forEach((l, i) => { s += text(cx, y0 + i * fs * 0.98, l, { font: 'Caveat, cursive', size: fs, anchor: 'middle', fill: ink, weight: 700 }); });
    return s;
  }
  function defs(id, paperDark) {
    return `<defs>
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${id.length * 7}"/><feColorMatrix values="0 0 0 0 ${paperDark ? 0.85 : 0.17}  0 0 0 0 ${paperDark ? 0.9 : 0.15}  0 0 0 0 ${paperDark ? 0.95 : 0.12}  0 0 0 ${paperDark ? 0.10 : 0.13} 0"/></filter>
      <pattern id="${id}-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><line x1="0" y1="0" x2="0" y2="9" stroke="${paperDark ? PALE : INK}" stroke-width="1.6" opacity="0.55"/></pattern>
      <pattern id="${id}-hatch2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="7" stroke="${paperDark ? PALE : INK}" stroke-width="1.2" opacity="0.4"/></pattern>
      <filter id="${id}-sil"><feColorMatrix values="0 0 0 0 0.05  0 0 0 0 0.11  0 0 0 0 0.19  0 0 0 1 0"/></filter>
      <filter id="${id}-sil-ink"><feColorMatrix values="0 0 0 0 0.17  0 0 0 0 0.15  0 0 0 0 0.13  0 0 0 0.85 0"/></filter>
      <radialGradient id="${id}-glow"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.75"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-beam" x1="0" x2="1"><stop offset="0" stop-color="#fff7d6" stop-opacity="0.75"/><stop offset="1" stop-color="#fff7d6" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}-clip"><rect x="14" y="14" width="772" height="772"/></clipPath>
    </defs>`;
  }
  function frame(id, n, bg, inner, dark) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" role="img">${defs(id, dark)}
      <rect width="800" height="800" fill="${dark ? '#0b2038' : PAPER2}"/>
      <g clip-path="url(#${id}-clip)"><rect width="800" height="800" fill="${bg}"/>${inner}
      <rect width="800" height="800" filter="url(#${id}-grain)"/></g>
      ${rough(14, 14, 772, 772, n * 31, { stroke: dark ? PALE : INK, sw: 5, j: 4 })}
      ${text(772, 772, `FIFTY-FIVE · ${n}/5`, { font: 'IBM Plex Mono, monospace', size: 13, anchor: 'end', fill: dark ? PALE : INK, ls: 2 })}
    </svg>`;
  }
  const stars = (seed, n, h, fill = PALE) => { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${(r() * 800).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(r() * 1.8 + 0.6).toFixed(1)}" fill="${fill}" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`; return s; };
  const place = (pose, x, ground, scale, o = {}) => ({ pose, x, y: ground - R.footY(pose) * scale, scale, ...o });
  const fig = (p, extra = '') => `<g${extra}>${R.toSVG(p.pose, p)}</g>`;
  const head = (p) => R.headAt(p.pose, p);

  /* ---------------- 1. The night before ---------------- */
  function panel1() {
    const id = 'p1';
    const me = place(P.check({ mouth: 'flat' }), 290, 700, 2.1);
    const h = head(me);
    let s = '';
    s += `<rect y="600" width="800" height="200" fill="${NIGHT}"/>`;
    for (let i = 0; i < 6; i++) s += `<line x1="0" x2="800" y1="${630 + i * 30}" y2="${630 + i * 30}" stroke="${PALE}" stroke-opacity="0.12" stroke-width="2"/>`;
    // window, moon, stars
    s += `<rect x="520" y="70" width="230" height="210" fill="#081a2e"/>`;
    { const r = rng(9); for (let i = 0; i < 26; i++) s += `<circle cx="${(530 + r() * 210).toFixed(0)}" cy="${(80 + r() * 190).toFixed(0)}" r="${(r() * 1.6 + 0.6).toFixed(1)}" fill="${PALE}"/>`; }
    s += `<circle cx="680" cy="150" r="34" fill="#f3ead2"/><circle cx="696" cy="140" r="30" fill="#081a2e"/>`;
    s += rough(520, 70, 230, 210, 4, { stroke: PALE, sw: 5 }) + `<line x1="635" y1="70" x2="635" y2="280" stroke="${PALE}" stroke-width="4"/><line x1="520" y1="175" x2="750" y2="175" stroke="${PALE}" stroke-width="4"/>`;
    // lamp glow + table + clock
    s += `<circle cx="150" cy="470" r="360" fill="url(#${id}-glow)"/>`;
    s += `<path d="M110 360 L190 360 L210 420 L90 420Z" fill="#f2d48a" stroke="${INK}" stroke-width="3"/><line x1="150" y1="420" x2="150" y2="520" stroke="${INK}" stroke-width="5"/>`;
    s += rough(60, 520, 190, 18, 12, { fill: '#7a5a3a', sw: 3 }) + `<line x1="80" y1="538" x2="80" y2="690" stroke="${INK}" stroke-width="7"/><line x1="230" y1="538" x2="230" y2="690" stroke="${INK}" stroke-width="7"/>`;
    s += rough(100, 466, 110, 52, 13, { fill: '#1c1a17', sw: 3 }) + text(155, 503, '01:30', { font: 'IBM Plex Mono, monospace', size: 30, anchor: 'middle', fill: '#ff5a3c', weight: 500 });
    s += `<path d="M216 470 q12 22 0 44 M228 462 q18 30 0 60" fill="none" stroke="${PALE}" stroke-width="3" stroke-linecap="round"/>`;
    // laptop + sticky note
    s += `<path d="M24 700 L170 700 L186 724 L8 724Z" fill="#8c9096" stroke="${INK}" stroke-width="3"/><rect x="46" y="690" width="70" height="40" fill="#f6e27a" stroke="${INK}" stroke-width="2" transform="rotate(-8 80 710)"/>`;
    s += text(80, 707, 'HACKATHON', { font: 'IBM Plex Mono, monospace', size: 10, anchor: 'middle', fill: INK, weight: 500 }).replace('<text', '<text transform="rotate(-8 80 710)"');
    s += text(80, 722, 'day 2 ✓', { font: 'Caveat, cursive', size: 16, anchor: 'middle', fill: INK, weight: 700 }).replace('<text', '<text transform="rotate(-8 80 714)"');
    // bags
    s += `<path d="M420 600 q0 -60 60 -60 h70 q60 0 60 60 v80 q0 14 -14 14 h-162 q-14 0 -14 -14z" fill="${RUST}" stroke="${INK}" stroke-width="3.5"/><path d="M470 545 q45 -50 90 0" fill="none" stroke="${INK}" stroke-width="7"/>`;
    s += text(515, 640, 'VENUE BAG', { font: 'IBM Plex Mono, monospace', size: 17, anchor: 'middle', fill: PAPER, weight: 500, ls: 1 });
    s += `<path d="M640 570 q0 -30 30 -30 h50 q30 0 30 30 v110 q0 14 -14 14 h-82 q-14 0 -14 -14z" fill="#3c8f6e" stroke="${INK}" stroke-width="3.5"/><rect x="660" y="590" width="70" height="40" rx="8" fill="#2f735a" stroke="${INK}" stroke-width="2.5"/>`;
    s += text(695, 665, 'ROUTE', { font: 'IBM Plex Mono, monospace', size: 15, anchor: 'middle', fill: PAPER, weight: 500, ls: 1 }) + text(695, 683, 'BAG', { font: 'IBM Plex Mono, monospace', size: 15, anchor: 'middle', fill: PAPER, weight: 500, ls: 1 });
    // items on the floor
    const gel = (x, y, r) => `<g transform="rotate(${r} ${x} ${y})">${rough(x - 18, y - 26, 36, 52, x, { fill: '#f0b43c', sw: 2.4, j: 1.5 })}${text(x, y + 6, 'GEL', { font: 'IBM Plex Mono, monospace', size: 12, anchor: 'middle', weight: 500 })}</g>`;
    s += gel(440, 735, -14) + gel(484, 742, 8) + gel(526, 734, 20);
    s += `<g transform="rotate(-6 610 740)"><rect x="566" y="728" width="90" height="24" rx="12" fill="#e9eef1" stroke="${INK}" stroke-width="2.6"/>${text(611, 745, 'SALT TABS', { font: 'IBM Plex Mono, monospace', size: 11, anchor: 'middle', weight: 500 })}</g>`;
    s += `<g transform="translate(690 742)"><ellipse cx="-16" cy="0" rx="17" ry="11" fill="#2d6fd3" stroke="${INK}" stroke-width="2.6"/><ellipse cx="18" cy="0" rx="17" ry="11" fill="#2d6fd3" stroke="${INK}" stroke-width="2.6"/><path d="M-2 -2 q2 -5 4 0" stroke="${INK}" stroke-width="2.4" fill="none"/></g>`;
    s += fig(me);
    s += caption(34, 34, 460, 'THE NIGHT BEFORE · 9 PM → 1:30 AM', 'A hectic two-day hackathon. Home at 9 pm, bags first, asleep at 11. Up again at 1:30 — two and a half hours later.', { max: 40 });
    s += balloon(530, 380, 270, 'Gels, salt tabs, cap, goggles… everything packed!', h[0] + 24, h[1] - 24, { thought: true, size: 28 });
    return frame(id, 1, NIGHT2, s, true);
  }

  /* ---------------- 2. 4:00 am, the start ---------------- */
  function panel2() {
    const id = 'p2';
    let s = `<rect width="800" height="800" fill="${NIGHT}"/>` + stars(21, 90, 360);
    // hills + village + temple
    s += `<path d="M0 410 Q120 330 240 380 T480 350 T800 390 V800 H0Z" fill="#0b2038"/>`;
    s += `<path d="M0 430 Q160 400 300 430 T800 420 V800 H0Z" fill="#081a2e"/>`;
    const house = (x, w, h) => `<rect x="${x}" y="${430 - h}" width="${w}" height="${h}" fill="#06152a" stroke="${PALE}" stroke-opacity="0.35" stroke-width="2"/><rect x="${x + w / 2 - 6}" y="${430 - h + 12}" width="12" height="12" fill="#ffd27a"/>`;
    s += house(14, 60, 40) + house(196, 54, 34) + house(250, 50, 44) + house(716, 70, 44);
    s += `<g transform="translate(-230 0)"><path d="M300 430 V360 L320 330 L332 290 L345 260 L358 290 L370 330 L390 360 V430Z" fill="#06152a" stroke="${PALE}" stroke-opacity="0.5" stroke-width="2.5"/><line x1="345" y1="260" x2="345" y2="226" stroke="${PALE}" stroke-width="2"/><path d="M345 226 L374 236 L345 246Z" fill="${NRUST}"/><rect x="334" y="392" width="22" height="38" rx="11" fill="#ffcf6e"/></g>`;
    s += `<circle cx="115" cy="400" r="80" fill="url(#${id}-glow)" opacity="0.6"/>`;
    // music notes drifting from the temple
    const note = (x, y, r, k) => `<g transform="translate(${x} ${y}) rotate(${r})" fill="${PALE}" stroke="${PALE}"><ellipse cx="0" cy="0" rx="8" ry="6" transform="rotate(-20)"/><line x1="7" y1="-2" x2="7" y2="-30" stroke-width="2.6"/>${k ? '<path d="M7 -30 q12 6 10 18" fill="none" stroke-width="2.6"/>' : ''}</g>`;
    s += note(170, 300, 8, 1) + note(206, 262, -6, 0) + note(246, 236, 10, 1) + note(290, 218, -4, 1) + note(150, 250, -10, 0);
    s += `<path d="M150 330 C190 300 230 280 320 210" fill="none" stroke="${PALE}" stroke-width="1.6" stroke-dasharray="3 9" opacity="0.7"/>`;
    // road in perspective + potholes
    s += `<path d="M380 440 L430 440 L800 800 L0 800Z" fill="#183d63"/><path d="M405 450 L402 470 M398 500 L392 540 M384 590 L372 660 M360 720 L346 800" stroke="${PALE}" stroke-width="4" stroke-opacity="0.45"/>`;
    s += `<ellipse cx="230" cy="720" rx="46" ry="12" fill="#071a2e"/><ellipse cx="520" cy="600" rx="30" ry="8" fill="#071a2e"/><ellipse cx="300" cy="560" rx="20" ry="5" fill="#071a2e"/>`;
    // start gantry with the clock
    s += `<rect x="340" y="300" width="16" height="150" fill="#0b2038" stroke="${PALE}" stroke-width="3"/><rect x="744" y="300" width="16" height="160" fill="#0b2038" stroke="${PALE}" stroke-width="3"/>`;
    s += rough(330, 262, 440, 48, 22, { fill: '#0b2038', stroke: PALE, sw: 3 }) + text(550, 298, 'S T A R T', { font: 'Instrument Serif, serif', size: 36, anchor: 'middle', fill: PALE });
    s += rough(475, 316, 150, 36, 23, { fill: '#000', stroke: PALE, sw: 2.5 }) + text(550, 343, '04:00:00', { font: 'IBM Plex Mono, monospace', size: 24, anchor: 'middle', fill: '#ff5a3c', weight: 500 });
    // the crowd: silhouettes with headlamp beams
    const crowd = [[420, 470, 0.55, 0.6], [470, 480, 0.6, 0.2], [380, 486, 0.62, 0.85], [520, 505, 0.72, 0.4], [300, 520, 0.8, 0.1], [600, 545, 0.9, 0.7], [200, 575, 1.0, 0.3], [660, 610, 1.1, 0.55]];
    for (const [x, g, sc, ph] of crowd) {
      const c = place(P.run(ph, { bottle: null }), x, g, sc);
      const hd = head(c);
      s += `<path d="M${hd[0] + 10 * sc} ${hd[1]} L${hd[0] + 160 * sc} ${hd[1] + 50 * sc} L${hd[0] + 140 * sc} ${hd[1] + 100 * sc}Z" fill="url(#${id}-beam)" opacity="0.4"/>`;
      s += fig(c, ` filter="url(#${id}-sil)"`) + `<circle cx="${hd[0] + 6 * sc}" cy="${hd[1] - 5 * sc}" r="${3.5 * sc}" fill="#fff7d6"/>`;
    }
    const me = place(P.run(0.15, { mouth: 'smile' }), 330, 780, 1.85);
    const h = head(me);
    s += `<path d="M${h[0] + 20} ${h[1] - 6} L${h[0] + 330} ${h[1] + 20} L${h[0] + 300} ${h[1] + 190}Z" fill="url(#${id}-beam)" opacity="0.5"/>`;
    s += fig(me);
    s += caption(30, 30, 420, 'KM 0 · 4:00 AM · 260+ RUNNERS', 'Pitch dark. Lit roads, unlit roads, potholes — and the morning prayers from the villages, like music pushing you on.', { max: 37, fill: NIGHT2, ink: PALE, rust: NRUST });
    s += balloon(600, 130, 300, 'Excited, uncertain, confused, confident and feared — all at the same time!', h[0] + 26, h[1] - 34, { thought: true, size: 27 });
    return frame(id, 2, NIGHT, s, true);
  }

  /* ---------------- 3. The hills, km 24 → 33.4 ---------------- */
  function panel3() {
    const id = 'p3';
    let s = `<rect width="800" height="800" fill="#f6ead0"/>`;
    // morning sun
    s += `<circle cx="640" cy="150" r="60" fill="#f3b04a" stroke="${INK}" stroke-width="3"/>`;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s += `<line x1="${640 + Math.cos(a) * 74}" y1="${150 + Math.sin(a) * 74}" x2="${640 + Math.cos(a) * 98}" y2="${150 + Math.sin(a) * 98}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`; }
    // far hills with contour lines
    s += `<path d="M0 330 Q110 230 230 290 Q330 200 460 270 Q560 220 800 300 V800 H0Z" fill="${PAPER2}" stroke="${INK}" stroke-width="3"/>`;
    for (let i = 1; i < 6; i++) s += `<path d="M0 ${330 + i * 26} Q110 ${230 + i * 30} 230 ${290 + i * 24} Q330 ${200 + i * 32} 460 ${270 + i * 26} Q560 ${220 + i * 30} 800 ${300 + i * 24}" fill="none" stroke="${INK}" stroke-width="1.4" opacity="0.45"/>`;
    // dam water, lower left
    s += `<path d="M0 520 Q140 480 300 520 Q380 545 330 600 Q250 680 0 690Z" fill="#a9c9d6" stroke="${INK}" stroke-width="3"/>`;
    for (let i = 0; i < 7; i++) s += `<line x1="${30 + (i % 3) * 80}" x2="${80 + (i % 3) * 80}" y1="${540 + i * 20}" y2="${540 + i * 20}" stroke="${INK}" stroke-width="2" opacity="0.5"/>`;
    // the wall with the I ♥ KU letters (from the race-day photo)
    s += rough(20, 600, 300, 22, 31, { fill: '#b9b2a2', sw: 2.6 });
    s += text(60, 596, 'I', { font: 'Instrument Serif, serif', size: 44, fill: '#24418f', weight: 700 }) + `<path d="M96 572 c-8 -12 -26 -6 -22 8 c3 10 22 20 22 20 c0 0 19 -10 22 -20 c4 -14 -14 -20 -22 -8z" fill="#d9382c" stroke="${INK}" stroke-width="2"/>` + text(130, 596, 'KU', { font: 'Instrument Serif, serif', size: 44, fill: '#24418f', weight: 700 });
    // near hill with the switchback road
    s += `<path d="M260 800 Q380 520 560 430 Q680 380 800 400 V800Z" fill="#e9dcbf" stroke="${INK}" stroke-width="3.5"/>`;
    s += `<path d="M300 800 Q360 700 520 680 Q640 660 560 600 Q480 545 640 500 Q720 480 760 430" fill="none" stroke="${INK}" stroke-width="30" stroke-linecap="round" opacity="0.9"/><path d="M300 800 Q360 700 520 680 Q640 660 560 600 Q480 545 640 500 Q720 480 760 430" fill="none" stroke="#c9bfa8" stroke-width="24" stroke-linecap="round"/>`;
    s += `<path d="M620 800 Q700 600 800 560 V800Z" fill="url(#${id}-hatch)"/>`;
    // aid station at 33.4
    s += `<path d="M660 410 L710 372 L760 410Z" fill="${RUST}" stroke="${INK}" stroke-width="3"/><line x1="668" y1="410" x2="668" y2="446" stroke="${INK}" stroke-width="3"/><line x1="752" y1="410" x2="752" y2="446" stroke="${INK}" stroke-width="3"/><rect x="672" y="430" width="76" height="10" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="690" cy="426" r="5" fill="#f3d04a" stroke="${INK}" stroke-width="1.5"/><circle cx="712" cy="426" r="5" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`;
    s += `<line x1="770" y1="446" x2="770" y2="360" stroke="${INK}" stroke-width="3"/><path d="M770 362 L730 372 L770 384Z" fill="#fff" stroke="${INK}" stroke-width="2"/>` + text(752, 378, '33.4', { font: 'IBM Plex Mono, monospace', size: 11, anchor: 'middle', weight: 500 });
    // the runner, climbing
    const me = place(P.run(0.62, { lean: 20, mouth: 'grit', sweat: 1 }), 470, 680, 2.0);
    s += fig(me);
    // elevation sparkline (shape only — a sketch, not GPS)
    s += rough(476, 40, 290, 64, 33, { fill: '#fffaf0', sw: 2.4 }) + `<path d="M490 92 L520 86 L545 90 L570 80 L590 88 L610 70 L626 82 L640 56 L654 74 L668 52 L684 72 L700 66 L720 84 L750 86" fill="none" stroke="${INK}" stroke-width="2.6"/><rect x="606" y="48" width="80" height="48" fill="${RUST}" opacity="0.18"/>`;
    s += text(492, 60, 'KM 24–33.4', { font: 'IBM Plex Mono, monospace', size: 12, fill: RUST, weight: 500 });
    const h = head(me);
    s += caption(30, 30, 420, 'KM 24 → 33.4 · ABOUT 9 AM', 'The hardest stretch: continuous uphills and downhills around the dam waters. 600 m+ of climbing on the day.', { max: 37 });
    s += balloon(250, 380, 270, 'Re-supply. Cap on. Goggles on. Last stretch!', h[0] - 10, h[1] - 30, { size: 30 });
    return frame(id, 3, '#f6ead0', s, false);
  }

  /* ---------------- 4. Km 48, 11 am ---------------- */
  function panel4() {
    const id = 'p4';
    let s = `<rect width="800" height="800" fill="#f8deb0"/>`;
    // blazing sun
    s += `<circle cx="400" cy="120" r="150" fill="#fbe9c4" opacity="0.7"/>`;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; s += `<line x1="${400 + Math.cos(a) * 92}" y1="${120 + Math.sin(a) * 92}" x2="${400 + Math.cos(a) * (i % 2 ? 140 : 170)}" y2="${120 + Math.sin(a) * (i % 2 ? 140 : 170)}" stroke="${RUST}" stroke-width="4" stroke-linecap="round"/>`; }
    s += `<circle cx="400" cy="120" r="78" fill="${RUST}" stroke="${INK}" stroke-width="3.5"/>`;
    // horizon + straight road + shimmer
    s += `<rect y="430" width="800" height="370" fill="#e9cf98"/><path d="M0 430 Q200 410 400 430 T800 426" fill="none" stroke="${INK}" stroke-width="3"/>`;
    s += `<path d="M370 430 L430 430 L760 800 L40 800Z" fill="#b4a998" stroke="${INK}" stroke-width="3"/><path d="M400 440 L400 470 M400 500 L400 550 M400 590 L400 670 M400 710 L400 800" stroke="#fdf6e4" stroke-width="6"/>`;
    for (let i = 0; i < 4; i++) s += `<path d="M${330 + i * 10} ${452 + i * 14} q15 -8 30 0 t30 0 t30 0 t30 0" fill="none" stroke="#fdf6e4" stroke-width="2.4" opacity="0.8"/>`;
    // dry grass tufts
    const tuft = (x, y) => `<path d="M${x} ${y} l-10 -26 M${x} ${y} l0 -32 M${x} ${y} l10 -24 M${x} ${y} l18 -16" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
    s += tuft(60, 520) + tuft(120, 600) + tuft(700, 540) + tuft(760, 640) + tuft(30, 700);
    // the 48 km milestone
    s += `<path d="M620 640 V560 q0 -36 36 -36 q36 0 36 36 V640Z" fill="#fbf8ee" stroke="${INK}" stroke-width="3.5"/><path d="M620 572 V560 q0 -36 36 -36 q36 0 36 36 V572Z" fill="#f3a63c" stroke="${INK}" stroke-width="3"/>`;
    s += text(656, 608, '48', { font: 'Instrument Serif, serif', size: 38, anchor: 'middle' }) + text(656, 628, 'KM', { font: 'IBM Plex Mono, monospace', size: 13, anchor: 'middle', weight: 500 });
    // Ritesh, a step behind (silhouette), and the runner walking
    const rit = place(P.walk(0.55, { sweat: 0, bottle: null }), 196, 690, 1.55);
    s += fig(rit, ` filter="url(#${id}-sil-ink)" opacity="0.8"`);
    const rh = head(rit);
    s += text(rh[0] - 46, rh[1] - 40, 'Ritesh', { font: 'Caveat, cursive', size: 30, weight: 700 }) + `<path d="M${rh[0] - 20} ${rh[1] - 34} q4 14 12 18" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
    const me = place(P.walk(0.1, { sweat: 4, head: 20 }), 360, 772, 2.15);
    s += fig(me);
    const h = head(me);
    s += caption(30, 30, 330, 'KM 48 · 11:00 AM', '7 km to go, 1 h 30 m to the cut-off, the sun at its peak.', { max: 29 });
    s += balloon(600, 300, 300, 'If I stop now, it’s really going to be tough to continue later.', h[0] + 26, h[1] - 30, { thought: true, size: 28 });
    s += balloon(150, 330, 220, 'Why did I even register for this?', h[0] - 20, h[1] - 40, { thought: true, size: 27 });
    s += text(500, 742, 'one step at a time…', { font: 'Caveat, cursive', size: 34, weight: 700, fill: INK });
    return frame(id, 4, '#f8deb0', s, false);
  }

  /* ---------------- 5. The finish ---------------- */
  function panel5() {
    const id = 'p5';
    let s = `<rect width="800" height="800" fill="#f6ecd6"/>`;
    // sunburst
    for (let i = 0; i < 28; i++) { const a0 = (i / 28) * Math.PI * 2, a1 = a0 + Math.PI / 28; if (i % 2) continue; s += `<path d="M400 420 L${400 + Math.cos(a0) * 900} ${420 + Math.sin(a0) * 900} L${400 + Math.cos(a1) * 900} ${420 + Math.sin(a1) * 900}Z" fill="#f1d9ad"/>`; }
    // arch
    s += `<rect x="150" y="190" width="46" height="420" fill="#2f8f8a" stroke="${INK}" stroke-width="3.5"/><rect x="604" y="190" width="46" height="420" fill="#2f8f8a" stroke="${INK}" stroke-width="3.5"/>`;
    s += `<path d="M150 210 q30 -20 46 0 M604 210 q30 -20 46 0" fill="none" stroke="#f3d04a" stroke-width="5"/>`;
    s += rough(130, 140, 540, 70, 53, { fill: '#2f8f8a', sw: 3.5 }) + text(400, 190, 'F I N I S H', { font: 'Instrument Serif, serif', size: 50, anchor: 'middle', fill: '#fffaf0' });
    s += rough(300, 214, 200, 46, 54, { fill: '#111', sw: 3 }) + text(400, 248, '12:07:04', { font: 'IBM Plex Mono, monospace', size: 34, anchor: 'middle', fill: '#ff5a3c', weight: 500 });
    // supporters holding a banner
    for (let i = 0; i < 7; i++) { const x = 40 + i * 30 + (i > 3 ? 470 : 0); s += `<circle cx="${x}" cy="${470 - (i % 2) * 8}" r="13" fill="${INK}" opacity="0.75"/><path d="M${x - 16} ${560} q16 -80 32 0Z" fill="${INK}" opacity="0.75"/>`; }
    s += `<g transform="rotate(-4 120 420)">${rough(30, 380, 190, 50, 51, { fill: '#fffaf0', sw: 2.6 })}${text(125, 413, 'UNITED ENDUROS', { font: 'IBM Plex Mono, monospace', size: 15, anchor: 'middle', weight: 500, fill: RUST })}</g>`;
    s += `<g transform="rotate(5 680 420)">${rough(590, 390, 170, 46, 52, { fill: '#fffaf0', sw: 2.6 })}${text(675, 422, 'GO SANKET!', { font: 'Caveat, cursive', size: 30, anchor: 'middle', weight: 700 })}</g>`;
    // the bell
    s += `<line x1="250" y1="210" x2="250" y2="300" stroke="#2d6fd3" stroke-width="4"/><path d="M232 330 q0 -34 18 -34 q18 0 18 34 l6 8 h-48z" fill="#e0b23c" stroke="${INK}" stroke-width="3"/><circle cx="250" cy="342" r="5" fill="${INK}"/><path d="M214 312 q-10 10 -4 26 M286 312 q10 10 4 26" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    // red carpet
    s += `<path d="M300 610 L500 610 L640 800 L160 800Z" fill="#d8402e" stroke="${INK}" stroke-width="3.5"/><path d="M0 610 H800" stroke="${INK}" stroke-width="3"/><path d="M310 640 L320 700 M480 640 L470 700" stroke="#f08a74" stroke-width="3"/>`;
    // confetti
    { const r = rng(55), cols = [RUST, '#2d6fd3', '#f3d04a', '#3c8f6e', '#bfe8cf']; for (let i = 0; i < 60; i++) { const x = r() * 800, y = 230 + r() * 360; s += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="10" height="5" fill="${cols[i % 5]}" transform="rotate(${(r() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" stroke="${INK}" stroke-width="0.8"/>`; } }
    const me = place(P.victory(0.2), 450, 770, 2.15);
    s += fig(me);
    const h = head(me);
    s += balloon(600, 300, 140, '55!', h[0] + 40, h[1] - 10, { size: 52 });
    s += `<g>${rough(30, 640, 340, 128, 56, { fill: '#fffaf0', sw: 2.6 })}${text(48, 672, 'FINISH · 8 H 07 M 04 S', { font: 'IBM Plex Mono, monospace', size: 15, fill: RUST, weight: 500, ls: 1.5 })}${text(48, 704, '55 km · 70,000+ steps · 7,207 kcal', { size: 19 })}${text(48, 742, 'Read the whole story ↗', { font: 'Caveat, cursive', size: 30, weight: 700, fill: RUST })}</g>`;
    return frame(id, 5, '#f6ecd6', s, false);
  }

  const panels = [
    { id: 'night-before', title: 'The night before', fn: panel1, alt: 'Night. The runner packs a venue bag and a route bag beside a clock reading 01:30: gels, salt tabs, goggles.' },
    { id: 'start', title: '4:00 am, the start', fn: panel2, alt: 'Pitch dark at the start gantry, clock at 04:00:00. Runners with headlamps; music notes float from a village temple.' },
    { id: 'hills', title: 'The hills, km 24–33.4', fn: panel3, alt: 'The runner climbs a switchback road above the dam waters and an I ♥ KU sign, toward an aid station flagged 33.4.' },
    { id: 'km-48', title: 'Km 48, 11 am', fn: panel4, alt: 'Under a blazing sun, the runner walks past a 48 km milestone with Ritesh behind, thinking: if I stop now it will be tough to continue.' },
    { id: 'finish', title: 'The finish', fn: panel5, alt: 'Arms up on the red carpet under the finish arch, the clock reading 12:07:04, a bell, confetti and a United Enduros banner.' },
  ];
  root.KUComic = { panels };
})(typeof window !== 'undefined' ? window : globalThis);
