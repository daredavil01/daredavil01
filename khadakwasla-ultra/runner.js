/* The runner — one posable, ink-outlined figure drawn from the race-day kit:
 * mint singlet, olive shorts with a tucked white towel, white arm sleeves,
 * orange chevron calf sleeves, pale-blue socks, grey shoes with an orange
 * stripe, white cap, blue shades, a beard, bib 55195 and a yellow bottle.
 *
 * pose → primitives → SVG string or canvas. Faces right (+x); y points down;
 * the origin is the hip. Every page illustration and comic panel uses it. */
(function (root) {
  'use strict';

  const COLORS = {
    ink: '#2b2620', skin: '#8d5b3e', skinDark: '#6c412b', mint: '#bfe8cf', mintDark: '#94cfae',
    olive: '#5f6247', oliveDark: '#45482f', orange: '#f2874e', orangeLight: '#ffc19c',
    sock: '#a9cfe5', shoe: '#a5a9ad', stripe: '#ef5b2e', sleeve: '#f6f3ec', cap: '#f7f5ef',
    capLogo: '#3c8f6e', shades: '#2d6fd3', shadesHi: '#9cc6ff', beard: '#2a1f1a', bib: '#fcfbf7',
    bibNum: '#e2552b', bottle: '#eedb4a', bottleCap: '#2b2620', towel: '#fcfbf7', mouth: '#5a2a1c',
  };
  const LEN = { torso: 58, neck: 6, headR: 14.5, upper: 28, fore: 26, thigh: 42, shin: 42, foot: 17 };
  const OUT = 2.6; // ink outline width each side

  const rad = (a) => (a * Math.PI) / 180;
  const dirDown = (a) => [Math.sin(rad(a)), Math.cos(rad(a))]; // 0° = straight down, + = forward
  const add = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  /* ---------- poses ---------- */
  const TAU = Math.PI * 2;
  function leg(a, k, ankle = 0) { return { a, k, ankle }; }
  function arm(s, e) { return { s, e }; }

  const Poses = {
    run(p, o = {}) {
      const amp = o.amp ?? 1;
      const L = (q) => {
        const a = (32 * Math.sin(TAU * q) + 4) * amp;
        const k = 12 + 58 * Math.pow(Math.max(0, Math.cos(TAU * (q + 0.06))), 1.3) * amp;
        return leg(a, k, -8 + 10 * Math.sin(TAU * q));
      };
      const A = (q) => arm(-34 * Math.sin(TAU * q) * amp + 6, 78 + 12 * Math.sin(TAU * q));
      return {
        lean: o.lean ?? 9, head: o.head ?? -4, bob: -3.5 * Math.cos(2 * TAU * p) * amp,
        near: { leg: L(p), arm: A(p + 0.5) }, far: { leg: L(p + 0.5), arm: A(p) },
        mouth: o.mouth ?? 'smile', bottle: o.bottle ?? 'near', sweat: o.sweat ?? 0,
      };
    },
    walk(p, o = {}) {
      const L = (q) => leg(16 * Math.sin(TAU * q) + 2, 6 + 34 * Math.pow(Math.max(0, Math.cos(TAU * (q + 0.1))), 1.5), -4 + 8 * Math.sin(TAU * q));
      const A = (q) => arm(-16 * Math.sin(TAU * q) + 4, 34 + 6 * Math.sin(TAU * q));
      return {
        lean: o.lean ?? 15, head: o.head ?? 14, bob: -1.5 * Math.cos(2 * TAU * p),
        near: { leg: L(p), arm: A(p + 0.5) }, far: { leg: L(p + 0.5), arm: A(p) },
        mouth: o.mouth ?? 'grit', bottle: o.bottle ?? 'far', sweat: o.sweat ?? 3,
      };
    },
    victory(p = 0, o = {}) {
      const w = Math.sin(TAU * p) * 6;
      return {
        lean: 2, head: -8, bob: 0,
        near: { leg: leg(26, 30, -6), arm: arm(150 + w, 18) }, far: { leg: leg(-18, 24, 0), arm: arm(204 - w, -14) }, armsBack: true,
        mouth: 'open', bottle: o.bottle ?? 'near', sweat: o.sweat ?? 0,
      };
    },
    point(o = {}) {
      return {
        lean: 6, head: -6, bob: 0,
        near: { leg: leg(24, 40, -6), arm: arm(92, 4) }, far: { leg: leg(-20, 22, 0), arm: arm(118, 70) },
        mouth: 'open', bottle: 'far', sweat: 0,
      };
    },
    pack(o = {}) {
      return {
        lean: 34, head: 18, bob: 4,
        near: { leg: leg(14, 44, 0), arm: arm(46, 8) }, far: { leg: leg(-6, 30, 0), arm: arm(30, 30) },
        mouth: o.mouth ?? 'flat', bottle: null, sweat: 0,
      };
    },
    check(o = {}) {
      return {
        lean: 5, head: 16, bob: 0,
        near: { leg: leg(8, 6, 0), arm: arm(64, 38) }, far: { leg: leg(-6, 4, 0), arm: arm(-4, 70) },
        mouth: o.mouth ?? 'flat', bottle: null, sweat: 0,
      };
    },
    stand(o = {}) {
      return {
        lean: 2, head: o.head ?? 0, bob: 0,
        near: { leg: leg(5, 4, 0), arm: arm(8, 14) }, far: { leg: leg(-4, 2, 0), arm: arm(-6, 12) },
        mouth: o.mouth ?? 'smile', bottle: o.bottle ?? null, sweat: 0,
      };
    },
  };

  /* ---------- skeleton ---------- */
  function skeleton(pose) {
    const hip = [0, pose.bob || 0];
    const up = [Math.sin(rad(pose.lean)), -Math.cos(rad(pose.lean))];
    const fwd = [Math.cos(rad(pose.lean)), Math.sin(rad(pose.lean))];
    const neck = add(hip, up, LEN.torso);
    const shoulder = add(hip, up, LEN.torso - 7);
    const hTilt = pose.lean + (pose.head || 0);
    const headUp = [Math.sin(rad(hTilt)), -Math.cos(rad(hTilt))];
    const head = add(neck, headUp, LEN.neck + LEN.headR - 1);
    const limbs = {};
    for (const side of ['near', 'far']) {
      const L = pose[side].leg, A = pose[side].arm;
      const sOff = side === 'near' ? 2 : -2;
      const hipJ = add(hip, fwd, sOff);
      const knee = add(hipJ, dirDown(L.a), LEN.thigh);
      const shinA = L.a - L.k;
      const ankle = add(knee, dirDown(shinA), LEN.shin);
      const footA = shinA + 90 + (L.ankle || 0);
      const heel = add(ankle, dirDown(footA), -5);
      const toe = add(ankle, dirDown(footA), LEN.foot);
      const sh = add(shoulder, fwd, sOff * 0.5);
      const elbow = add(sh, dirDown(A.s), LEN.upper);
      const wrist = add(elbow, dirDown(A.s + A.e), LEN.fore);
      limbs[side] = { hipJ, knee, ankle, heel, toe, shinA, footA, sh, elbow, wrist, foreA: A.s + A.e };
    }
    return { hip, up, fwd, neck, shoulder, head, hTilt, limbs };
  }

  /* ---------- primitives ---------- */
  function build(pose) {
    const S = skeleton(pose);
    const P = [];
    const C = COLORS;
    const line = (pts, w, c, ink = true) => { if (ink) P.push({ t: 'line', pts, w: w + OUT * 2, c: C.ink }); P.push({ t: 'line', pts, w, c }); };
    const poly = (pts, fill, sw = OUT * 0.9) => P.push({ t: 'poly', pts, fill, sw });
    const circ = (c, r, fill, sw = OUT * 0.9) => P.push({ t: 'circle', c, r, fill, sw });

    function drawLeg(l, dark) {
      const skin = dark ? C.skinDark : C.skin;
      line([l.hipJ, l.knee], 17, skin);
      const k15 = lerp(l.knee, l.ankle, 0.16), a92 = lerp(l.knee, l.ankle, 0.9);
      line([l.knee, k15], 13, skin);
      line([k15, a92], 13.5, dark ? '#d8733f' : C.orange);
      // chevrons on the calf sleeve
      const sd = dirDown(l.shinA), n = [sd[1], -sd[0]];
      for (let i = 0; i < 3; i++) {
        const c = lerp(k15, a92, 0.25 + i * 0.22);
        P.push({ t: 'line', pts: [add(add(c, n, -5.5), sd, -3), c, add(add(c, n, 5.5), sd, -3)], w: 2.2, c: dark ? '#f0a77c' : C.orangeLight });
      }
      line([a92, l.ankle], 11, C.sock);
      line([l.heel, l.toe], 10.5, dark ? '#8d9195' : C.shoe);
      P.push({ t: 'line', pts: [lerp(l.heel, l.toe, 0.15), lerp(l.heel, l.toe, 0.75)], w: 2.4, c: C.stripe });
      line([lerp(l.hipJ, l.knee, -0.05), lerp(l.hipJ, l.knee, 0.46)], 23, dark ? C.oliveDark : C.olive);
    }
    function drawArm(l, dark, hold) {
      line([l.sh, lerp(l.sh, l.elbow, 0.22)], 11, dark ? C.skinDark : C.skin);
      line([lerp(l.sh, l.elbow, 0.2), l.elbow, l.wrist], 10.5, dark ? '#dedad0' : C.sleeve);
      const hand = add(l.wrist, dirDown(l.foreA), 4);
      circ(hand, 5.6, dark ? C.skinDark : C.skin);
      if (hold) {
        // yellow bottle with a black handle, held across the palm
        const d = dirDown(l.foreA + 90), b0 = add(hand, d, -9), b1 = add(hand, d, 11);
        line([b0, b1], 9, C.bottle);
        line([b1, add(b1, d, 3.5)], 6, C.bottleCap);
        P.push({ t: 'line', pts: [add(b0, dirDown(l.foreA), -5), add(b1, dirDown(l.foreA), -5)], w: 2, c: C.ink });
        circ(hand, 4.6, dark ? C.skinDark : C.skin);
      }
    }

    // far limbs first
    drawArm(S.limbs.far, true, pose.bottle === 'far');
    drawLeg(S.limbs.far, true);

    // torso
    const { hip, up, fwd } = S;
    const at = (u, f) => add(add(hip, up, u), fwd, f);
    poly([at(-5, -14), at(-5, 15), at(14, 15.5), at(14, -14)], C.olive); // shorts top
    poly([at(10, -14), at(10, 15.5), at(24, 17), at(38, 16), at(LEN.torso - 4, 11), at(LEN.torso, 4), at(LEN.torso, -6), at(LEN.torso - 6, -12), at(36, -14.5)], C.mint);
    P.push({ t: 'line', pts: [at(LEN.torso - 4, -6), at(30, -9)], w: 3, c: C.mintDark }); // armhole shade
    poly([at(6, -2), at(6, 6), at(-12, 6), at(-13, -1)], C.towel, 1.6); // towel tucked at the side
    poly([at(-1, 11), at(-1, 18), at(15, 18.5), at(15, 11.5)], C.bib, 1.6); // bib edge, front
    P.push({ t: 'line', pts: [at(4, 15), at(10, 15.3)], w: 2.6, c: C.bibNum });

    drawLeg(S.limbs.near, false);

    if (pose.armsBack) drawArm(S.limbs.near, false, pose.bottle === 'near');
    // neck + head
    line([S.neck, add(S.neck, up, LEN.neck + 2)], 10, C.skin);
    const h = S.head, tilt = S.hTilt;
    const hp = (x, y) => { const c = Math.cos(rad(tilt)), s = Math.sin(rad(tilt)); return [h[0] + x * c - y * s, h[1] + x * s + y * c]; };
    const R = LEN.headR;
    circ(h, R, C.skin);
    // nose
    poly([hp(R - 2, -2), hp(R + 2.6, 2.2), hp(R - 1.5, 3.8)], C.skin, 1.4);
    // beard — a crescent along the jaw
    const bd = [];
    for (let a = 18; a <= 140; a += 10) bd.push(hp(Math.cos(rad(a)) * (R + 0.8), Math.sin(rad(a)) * (R + 0.8)));
    for (let a = 140; a >= 18; a -= 10) bd.push(hp(Math.cos(rad(a)) * R * 0.8 + 0.5, Math.sin(rad(a)) * R * 0.62 + 2.2));
    poly(bd, C.beard, 1.2);
    // mouth
    const m = pose.mouth;
    if (m === 'open') poly([hp(5, 4.5), hp(11.5, 4), hp(10, 8.6), hp(6, 8)], C.mouth, 1.3);
    else if (m === 'smile') P.push({ t: 'line', pts: [hp(6, 5), hp(8.5, 6.8), hp(11.5, 5.2)], w: 2, c: '#f4e9dc' });
    else if (m === 'grit') P.push({ t: 'line', pts: [hp(6.5, 6.4), hp(11.5, 6)], w: 2.8, c: '#f4e9dc' });
    else P.push({ t: 'line', pts: [hp(7, 6.2), hp(11, 6.2)], w: 1.8, c: C.ink });
    // ear
    circ(hp(-2.5, 0.5), 3.4, C.skinDark, 1.2);
    // shades + strap
    P.push({ t: 'line', pts: [hp(-3, -2.5), hp(5, -3)], w: 1.8, c: C.ink });
    line([hp(5.5, -2.8), hp(12.6, -2.2)], 5.4, C.shades);
    P.push({ t: 'line', pts: [hp(7, -3.8), hp(10.5, -3.6)], w: 1.4, c: C.shadesHi });
    // cap: dome + bill
    const cap = [];
    for (let a = 185; a <= 352; a += 9) cap.push(hp(Math.cos(rad(a)) * (R + 1.4), Math.sin(rad(a)) * (R + 1.4) + 1));
    cap.push(hp(R + 9, -4.6), hp(R + 8, -2.4), hp(R - 1, -3.6), hp(-R - 1.2, -1.6));
    poly(cap, C.cap, 1.6);
    P.push({ t: 'line', pts: [hp(0, -9.5), hp(5, -9.8)], w: 2.6, c: C.capLogo });

    if (!pose.armsBack) drawArm(S.limbs.near, false, pose.bottle === 'near');

    // sweat drops
    for (let i = 0; i < (pose.sweat || 0); i++) {
      const d = hp(-R - 4 - i * 6, -6 + i * 7);
      P.push({ t: 'drop', c: d, r: 2.6 });
    }
    return P;
  }

  /* ---------- renderers ---------- */
  const f = (n) => Math.round(n * 10) / 10;
  function toSVG(pose, opt = {}) {
    const P = build(pose);
    const s = opt.scale ?? 1, x = opt.x ?? 0, y = opt.y ?? 0, flip = opt.flip ? -1 : 1;
    let out = `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * flip)} ${f(s)})"${opt.cls ? ` class="${opt.cls}"` : ''}>`;
    for (const p of P) {
      if (p.t === 'line') out += `<path d="M${p.pts.map((q) => f(q[0]) + ' ' + f(q[1])).join('L')}" fill="none" stroke="${p.c}" stroke-width="${p.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      else if (p.t === 'poly') out += `<path d="M${p.pts.map((q) => f(q[0]) + ' ' + f(q[1])).join('L')}Z" fill="${p.fill}" stroke="${COLORS.ink}" stroke-width="${f(p.sw * 2)}" stroke-linejoin="round"/>`;
      else if (p.t === 'circle') out += `<circle cx="${f(p.c[0])}" cy="${f(p.c[1])}" r="${f(p.r)}" fill="${p.fill}" stroke="${COLORS.ink}" stroke-width="${f(p.sw * 2)}"/>`;
      else if (p.t === 'drop') out += `<path d="M${f(p.c[0])} ${f(p.c[1] - p.r * 2)}Q${f(p.c[0] + p.r)} ${f(p.c[1])} ${f(p.c[0])} ${f(p.c[1] + p.r)}Q${f(p.c[0] - p.r)} ${f(p.c[1])} ${f(p.c[0])} ${f(p.c[1] - p.r * 2)}Z" fill="#bfe3f5" stroke="${COLORS.ink}" stroke-width="1.4"/>`;
    }
    return out + '</g>';
  }

  function draw(ctx, pose, opt = {}) {
    const P = build(pose);
    ctx.save();
    ctx.translate(opt.x ?? 0, opt.y ?? 0);
    ctx.scale((opt.scale ?? 1) * (opt.flip ? -1 : 1), opt.scale ?? 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = (pts, close) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (close) ctx.closePath(); };
    for (const p of P) {
      if (p.t === 'line') { path(p.pts); ctx.strokeStyle = p.c; ctx.lineWidth = p.w; ctx.stroke(); }
      else if (p.t === 'poly') { path(p.pts, true); ctx.fillStyle = p.fill; ctx.fill(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = p.sw * 2; ctx.stroke(); }
      else if (p.t === 'circle') { ctx.beginPath(); ctx.arc(p.c[0], p.c[1], p.r, 0, TAU); ctx.fillStyle = p.fill; ctx.fill(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = p.sw * 2; ctx.stroke(); }
      else if (p.t === 'drop') { ctx.beginPath(); ctx.moveTo(p.c[0], p.c[1] - p.r * 2); ctx.quadraticCurveTo(p.c[0] + p.r, p.c[1], p.c[0], p.c[1] + p.r); ctx.quadraticCurveTo(p.c[0] - p.r, p.c[1], p.c[0], p.c[1] - p.r * 2); ctx.fillStyle = '#bfe3f5'; ctx.fill(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.4; ctx.stroke(); }
    }
    ctx.restore();
  }

  /** The lowest point of a pose (for standing it on a ground line). */
  function footY(pose) {
    const S = skeleton(pose);
    return Math.max(S.limbs.near.toe[1], S.limbs.near.heel[1], S.limbs.far.toe[1], S.limbs.far.heel[1]) + 5;
  }

  /** Where the head lands for a pose placed at {x, y, scale, flip}. */
  function headAt(pose, opt = {}) {
    const h = skeleton(pose).head, s = opt.scale ?? 1;
    return [(opt.x ?? 0) + h[0] * s * (opt.flip ? -1 : 1), (opt.y ?? 0) + h[1] * s];
  }

  root.KURunner = { Poses, toSVG, draw, footY, headAt, COLORS };
})(typeof window !== 'undefined' ? window : globalThis);
