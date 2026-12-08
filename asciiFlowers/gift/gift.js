// ASCII Gift: cực quang -> cây thông mọc và được trang trí -> zoom vào hộp quà, mèo thò đầu ra,
// tim bay -> zoom ra xa, bắn pháo hoa chúc mừng Giáng sinh và năm mới.
// Cảnh được vẽ bằng canvas ở độ phân giải rất thấp (1 pixel = 1 ô ký tự),
// rồi mỗi pixel được đổi thành một ký tự ASCII có màu tương ứng.
(() => {
  'use strict';

  // ===================== CÁ NHÂN HOÁ Ở ĐÂY =====================
  // Hai dòng chữ cuối phim. Đặt qua URL: ?l1=Chúc%20mừng&l2=năm%20mới
  const LINE1 = 'Merry Christmas';
  const LINE2 = '& Happy New Year';
  const RAMP = ' .:-=+*cxoaX#%&@'; // bộ ký tự từ nhạt đến đậm
  const COLS = 96;                  // số cột ký tự (nhiều hơn = mịn hơn, chữ nhỏ hơn)
  // Mốc thời gian (giây) của từng cảnh.
  const T_TREE = 8.5,   // gò tuyết + cây bắt đầu mọc
        T_ORN = 16.2,   // đèn, cầu trang trí
        T_STAR = 19.2,  // ngôi sao đỉnh cây
        T_GIFT = 19.8,  // các hộp quà hiện ra
        T_ZIN = 21.5,   // zoom vào hộp quà
        T_SHAKE = 26.0, T_POP = 27.2, T_RISE = 27.5, T_LOOK = 29.5, T_HAPPY = 32.5, T_MEOW = 34.5,
        T_HEART = 32.2, // tim bắt đầu bay (6 trái)
        T_ZOUT = 40.0,  // zoom ra xa
        T_FW = 43.0,    // pháo hoa
        T_TEXT = 46.0;  // chữ chúc mừng
  // =============================================================

  const q = new URLSearchParams(location.search);
  const L1 = q.has('l1') ? q.get('l1').slice(0, 30) : LINE1;
  const L2 = q.has('l2') ? q.get('l2').slice(0, 30) : LINE2;

  const FPS = 30;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const easeOutBack = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const screen = document.getElementById('screen');
  const sctx = screen.getContext('2d');
  const off = document.createElement('canvas');
  const ctx = off.getContext('2d', { willReadFrequently: true });

  let dpr = 1, W = 0, H = 0, fw = 0, fx = 0, cols = COLS, rows = 0, cellW = 0, cellH = 0, fs = 0, A = 1.75, S = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    fw = Math.min(W, H * 0.72); fx = (W - fw) / 2;
    cellW = fw / COLS; fs = cellW / 0.6; cellH = fs * 1.05;
    cols = COLS; rows = Math.max(40, Math.floor(H / cellH)); A = cellH / cellW;
    off.width = cols; off.height = rows;
    screen.width = Math.round(W * dpr); screen.height = Math.round(H * dpr);
    S = Math.min(cols / 100, (rows * A) / 150) * 0.98;
  }
  // Máy quay: z = độ zoom, (cx, cy) = điểm thế giới nằm giữa màn hình.
  let CAM = { z: 1, cx: 50, cy: 76 };
  const setCam = () => ctx.setTransform(S * CAM.z, 0, 0, (S * CAM.z) / A, cols / 2 - CAM.cx * S * CAM.z, rows / 2 - (CAM.cy * S * CAM.z) / A);
  const ident = () => ctx.setTransform(1, 0, 0, 1, 0, 0);
  const scr = () => ctx.setTransform(1, 0, 0, 1 / A, 0, 0); // hệ toạ độ màn hình: x theo cột, y theo cột*A

  const ell = (x, y, rx, ry, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(rx, 0.001), Math.max(ry, 0.001), rot, 0, Math.PI * 2); };
  function heart(x, y, s, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.bezierCurveTo(-3.2, -0.6, -2.4, -3, 0, -1.6); ctx.bezierCurveTo(2.4, -3, 3.2, -0.6, 0, 1.6); ctx.fill(); ctx.restore();
  }

  // ---------- dữ liệu cảnh ----------
  const R = rng(11);
  const STARS = Array.from({ length: 80 }, () => ({ x: R(), y: R(), f: 0.8 + R() * 2.5, p: R() * 6.28 }));
  const FLAKES = Array.from({ length: 64 }, () => ({ x: R(), y: R(), v: 0.05 + R() * 0.09, a: 0.3 + R() * 0.5, ph: R() * 6.28 }));
  const PINES = []; for (let x = -160; x < 260; x += 3 + R() * 4) PINES.push({ x, h: 4 + R() * 6, w: 2 + R() * 1.5 });
  const HOUSES = [-50, -41, -32, 112, 121, 131].map((x) => ({ x, w: 5 + R() * 3, h: 4 + R() * 2 }));
  const ICE = Array.from({ length: 18 }, () => ({ x: -90 + R() * 280, y: 104 + R() * 46, rx: 8 + R() * 14, ry: 1.4 + R() * 2.4 }));
  const BANDS = [
    { y: 94, h: 105, amp: 7, k: 0.07, sp: 0.5, ph: 0.0, c: [60, 255, 170], a: 0.55 },
    { y: 100, h: 85, amp: 5, k: 0.09, sp: -0.4, ph: 2.0, c: [40, 225, 235], a: 0.4 },
    { y: 90, h: 115, amp: 9, k: 0.05, sp: 0.35, ph: 4.0, c: [90, 255, 120], a: 0.35 },
    { y: 84, h: 90, amp: 8, k: 0.06, sp: -0.3, ph: 1.0, c: [160, 110, 255], a: 0.28 },
  ];
  const R2 = rng(77);
  const TIERS = Array.from({ length: 7 }, (_, i) => ({
    yc: 118 - i * 11.5, hw: 25 - i * 3.4, hgt: 23 - i * 1.6,
    nd: Array.from({ length: 210 }, () => ({ f: Math.sqrt(R2()), u: R2(), len: 2 + R2() * 2.6, sh: R2() })),
    snow: Array.from({ length: 14 }, () => ({ s: R2() < 0.5 ? -1 : 1, f: 0.15 + R2() * 0.85, r: 0.8 + R2() * 1.3 })),
  }));
  const treePoint = (r) => { const ti = TIERS[Math.floor(r() * 7)], f = 0.2 + r() * 0.8, u = r(); return { x: 50 + (u * 2 - 1) * ti.hw * f * 0.88, y: ti.yc - ti.hgt + f * ti.hgt * 0.92 }; };
  const ORN = Array.from({ length: 46 }, (_, i) => { const p = treePoint(R2); return { x: p.x, y: p.y, r: 1.7 + R2() * 1.3, c: ['#e8303a', '#f5c542', '#4f7be8', '#dfe6f2', '#e8303a'][i % 5] }; });
  const LIGHTS = Array.from({ length: 110 }, () => { const p = treePoint(R2); return { x: p.x, y: p.y, ph: R2() * 6.28 }; });
  const GIFTS = [
    { x: 29, y: 135, w: 9, h: 7, c: '#2f6fd0', r: '#f4f4ff', d: 0.3 }, { x: 72, y: 136, w: 10, h: 8, c: '#c8202a', r: '#f5c542', d: 0.5 },
    { x: 19, y: 139, w: 7, h: 6, c: '#2f9f5a', r: '#ffd36a', d: 0.7 }, { x: 82, y: 140, w: 8, h: 6, c: '#8e44ad', r: '#ffffff', d: 0.9 },
    // quà nhỏ sát hộp mèo, để cảnh zoom không bị trống
    { x: 37, y: 142, w: 5.5, h: 4.5, c: '#e8a020', r: '#c8202a', d: 1.0 }, { x: 63, y: 143, w: 6.5, h: 5, c: '#2f9f5a', r: '#f4f4ff', d: 1.1 },
    { x: 34, y: 137, w: 4, h: 3.6, c: '#c8202a', r: '#ffe27a', d: 1.2 }, { x: 66.5, y: 138, w: 4.5, h: 4, c: '#4f7be8', r: '#ffffff', d: 1.3 },
  ];
  const CANES = [{ x: 40, y: 141, d: 1.4 }, { x: 60.5, y: 141.5, d: 1.5 }, { x: 31, y: 143, d: 1.6 }, { x: 69, y: 144, d: 1.7 }];
  const DRIFTS = Array.from({ length: 16 }, () => ({ x: 14 + R2() * 72, y: 127 + R2() * 21, rx: 5 + R2() * 8, ry: 1 + R2() * 1.4 }));
  const SPK = Array.from({ length: 90 }, () => ({ x: 14 + R2() * 72, y: 123 + R2() * 25, ph: R2() * 6.28 }));
  const R3 = rng(5);
  const METEORS = Array.from({ length: 40 }, (_, k) => ({ t0: 1.2 + k * 2.6 + R3() * 1.0, d: 0.8 + R3() * 0.5, xf: 0.5 + R3() * 0.5, yf: 0.02 + R3() * 0.3 }));
  const SPARKS = Array.from({ length: 40 }, () => { const a = -Math.PI * (0.15 + R() * 0.7); const v = 18 + R() * 40; return { vx: Math.cos(a) * v * 1.1, vy: Math.sin(a) * v, life: 1 + R(), c: R() < 0.5 ? '#ffe08a' : '#ffb6c8' }; });
  const KB = 0.3; // tỉ lệ thu nhỏ của hộp quà có mèo so với kích thước vẽ gốc

  function drawLid() {
    const g = ctx.createLinearGradient(0, 111, 0, 119);
    g.addColorStop(0, '#e6c27a'); g.addColorStop(1, '#b98d3e');
    ctx.fillStyle = g; ctx.fillRect(23, 111, 54, 8);
    ctx.strokeStyle = 'rgba(90,55,10,0.4)'; ctx.lineWidth = 0.5;
    for (let y = 113; y < 119; y += 2) { ctx.beginPath(); ctx.moveTo(23, y); ctx.lineTo(77, y); ctx.stroke(); }
    ctx.fillStyle = '#c8202a'; ctx.fillRect(46, 111, 8, 8);
    // nơ
    ctx.fillStyle = '#d02430'; ell(41, 106.5, 7, 4.4, -0.45); ctx.fill(); ell(59, 106.5, 7, 4.4, 0.45); ctx.fill();
    ctx.fillStyle = '#8f1019'; ell(41.5, 107, 3.6, 2, -0.45); ctx.fill(); ell(58.5, 107, 3.6, 2, 0.45); ctx.fill();
    ctx.fillStyle = '#a31520'; ell(50, 108.2, 3.2, 3); ctx.fill();
  }

  function drawBoxBack() {
    ctx.fillStyle = '#26140a'; ctx.fillRect(27, 115, 46, 6); // bên trong hộp
  }
  function drawBoxFront() {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ell(50, 147.5, 36, 3); ctx.fill();
    const g = ctx.createLinearGradient(0, 118, 0, 146);
    g.addColorStop(0, '#dcb86e'); g.addColorStop(1, '#9c7632');
    ctx.fillStyle = g; ctx.fillRect(26, 118, 48, 28);
    ctx.strokeStyle = 'rgba(80,45,8,0.38)'; ctx.lineWidth = 0.55;
    for (let y = 120; y < 146; y += 2.6) { ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(74, y); ctx.stroke(); }
    ctx.fillStyle = '#c8202a'; ctx.fillRect(46, 118, 8, 28);
    ctx.fillStyle = 'rgba(255,120,120,0.5)'; ctx.fillRect(47, 118, 1.4, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(26, 143, 48, 3);
  }

  function drawKitten(t, rise) {
    const cy0 = lerp(146, 106, rise);
    const settled = t > T_RISE + 1.4;
    const bob = settled ? Math.sin(t * 2.2) * 0.9 : 0;
    const tilt = t > T_LOOK ? Math.sin(t * 1.3) * 0.04 : 0;
    const ph = t - T_LOOK;
    const lx = t > T_LOOK ? Math.sin(ph * 1.1) * 2 : 0, ly = t > T_LOOK ? Math.sin(ph * 0.8) * 0.8 : 0;
    const bp = t % 3.2; const blink = bp > 3.05 && bp < 3.2 ? 0.12 : 1;
    const closed = t > T_HAPPY && ((t - T_HAPPY) % 6) < 3.4;
    const meow = t > T_MEOW && ((t - T_MEOW) % 5) < 1.0;
    ctx.save();
    ctx.translate(50, cy0 + bob); ctx.rotate(tilt);
    // thân
    ctx.fillStyle = '#a9a9b3'; ell(0, 24, 17, 17); ctx.fill();
    // tai
    const twitch = settled ? Math.max(0, Math.sin(t * 3.1)) * 0.07 * (Math.sin(t * 0.7) > 0.4 ? 1 : 0) : 0;
    for (const sx of [-1, 1]) {
      ctx.save(); ctx.scale(sx, 1); ctx.rotate(sx > 0 ? twitch : 0);
      ctx.fillStyle = '#b9b9c2'; ctx.beginPath(); ctx.moveTo(8, -13); ctx.lineTo(18, -31); ctx.lineTo(20, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8a3b4'; ctx.beginPath(); ctx.moveTo(11, -13); ctx.lineTo(17.5, -25); ctx.lineTo(18, -9); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // đầu (lông xù)
    const fg = ctx.createRadialGradient(0, -5, 2, 0, 0, 24);
    fg.addColorStop(0, '#f1f1f4'); fg.addColorStop(0.6, '#c3c3cb'); fg.addColorStop(1, '#85858f');
    ctx.fillStyle = fg;
    for (let a = 0; a < Math.PI * 2; a += 0.35) {
      const ex = Math.cos(a) * 21, ey = Math.sin(a) * 18;
      ctx.beginPath(); ctx.moveTo(ex - Math.sin(a) * 2, ey + Math.cos(a) * 2); ctx.lineTo(ex * 1.13, ey * 1.13); ctx.lineTo(ex + Math.sin(a) * 2, ey - Math.cos(a) * 2); ctx.fill();
    }
    ell(0, 0, 21, 18); ctx.fill();
    // vằn trán
    ctx.strokeStyle = 'rgba(110,110,125,0.75)'; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
    for (const dx of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(dx, -17); ctx.lineTo(dx * 0.8, -11); ctx.stroke(); }
    // má hồng
    ctx.fillStyle = closed ? 'rgba(255,120,150,0.85)' : 'rgba(255,130,155,0.6)';
    ell(-15, 6, 4.4, 2.6); ctx.fill(); ell(15, 6, 4.4, 2.6); ctx.fill();
    // mắt
    for (const sx of [-1, 1]) {
      const ex = sx * 9.5, ey = -1;
      if (closed) {
        ctx.strokeStyle = '#1b1b24'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.arc(ex, ey + 2, 3.8, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      } else {
        ctx.save(); ctx.translate(ex, ey); ctx.scale(1, blink);
        ctx.fillStyle = '#0b1217'; ell(0, 0, 5.4, 5.9); ctx.fill();
        const ig = ctx.createRadialGradient(lx * 0.4, ly * 0.4 + 1, 0.5, lx * 0.4, ly * 0.4 + 1, 4.4);
        ig.addColorStop(0, '#46a0b0'); ig.addColorStop(1, '#0d2e38');
        ctx.fillStyle = ig; ell(lx * 0.4, ly * 0.4 + 0.6, 4.3, 4.6); ctx.fill();
        ctx.fillStyle = '#04080b'; ell(lx * 0.5, ly * 0.5 + 0.4, 2.5, 2.8); ctx.fill();
        ctx.fillStyle = '#fff'; ell(-1.9 + lx * 0.3, -2.3, 1.7, 1.7); ctx.fill(); ell(1.8, 2, 0.9, 0.9); ctx.fill();
        ctx.restore();
      }
    }
    // mũi, miệng
    ctx.fillStyle = '#e58aa0'; ctx.beginPath(); ctx.moveTo(-1.7, 3.2); ctx.lineTo(1.7, 3.2); ctx.lineTo(0, 5.2); ctx.fill();
    if (meow) {
      ctx.fillStyle = '#5a1f2e'; ell(0, 8.6, 2.7, 3.1); ctx.fill();
      ctx.fillStyle = '#ff8aa0'; ell(0, 10, 1.6, 1.1); ctx.fill();
    } else {
      ctx.strokeStyle = '#4a3a44'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.arc(-1.7, 5.4, 1.7, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.beginPath(); ctx.arc(1.7, 5.4, 1.7, 0.1, Math.PI - 0.1); ctx.stroke();
    }
    // râu
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.5;
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.moveTo(sx * 13, 4 + k * 1.8); ctx.lineTo(sx * 24, 1.5 + k * 3.6); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPaws(rise) {
    const a = smooth((rise - 0.75) / 0.25);
    if (a <= 0) return;
    ctx.globalAlpha = a;
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#dcdce2'; ell(50 + sx * 10, 119, 5.2, 3.7); ctx.fill();
      ctx.strokeStyle = 'rgba(120,120,135,0.8)'; ctx.lineWidth = 0.5;
      for (const d of [-1.6, 0, 1.6]) { ctx.beginPath(); ctx.moveTo(50 + sx * 10 + d, 119.2); ctx.lineTo(50 + sx * 10 + d, 121.2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }

  function drawHearts(t) {
    const gap = 0.85, life = 3.4;
    for (let k = 0; k < 6; k++) {
      const age = t - (T_HEART + k * gap);
      if (age < 0 || age > life) continue;
      const x = 50 + Math.sin(k * 2.3) * 18 + Math.sin(age * 2) * 3, y = 92 - age * 13;
      heart(x, y, 2.8 + (k % 3) * 0.7, k % 2 ? '#ffa3c0' : '#ff6f9c', clamp(Math.min(age / 0.3, 1) * Math.min((life - age) / 0.8, 1)));
    }
  }
  function drawSparks(t) {
    const age = t - T_POP; if (age < 0) return;
    for (const s of SPARKS) {
      if (age > s.life) continue;
      ctx.globalAlpha = clamp(1 - age / s.life); ctx.fillStyle = s.c; ctx.fillRect(50 + s.vx * age, 114 + s.vy * age + 34 * age * age, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- bầu trời, cực quang, hồ ----------
  function drawSky(t) {
    ident();
    const g = ctx.createLinearGradient(0, 0, 0, rows);
    g.addColorStop(0, '#02050f'); g.addColorStop(0.7, '#06122a'); g.addColorStop(1, '#050a18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cols, rows);
    for (const s of STARS) { ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * Math.abs(Math.sin(t * s.f + s.p))})`; ctx.fillRect((s.x * cols) | 0, (s.y * rows * 0.62) | 0, 1, 1); }
    ctx.globalCompositeOperation = 'lighter';
    for (const m of METEORS) {
      const u = (t - m.t0) / m.d; if (u < 0 || u > 1) continue;
      const hx = m.xf * cols - u * cols * 0.4, hy = m.yf * rows + u * cols * 0.4 * 0.34, al = Math.pow(Math.sin(u * Math.PI), 0.6);
      for (let j = 0; j < 22; j++) {
        const k = j / 22; ctx.fillStyle = `rgba(${200 + 55 * (1 - k) | 0},${225 + 30 * (1 - k) | 0},255,${al * Math.pow(1 - k, 1.4)})`;
        ctx.fillRect(hx + j * 1.35, hy - j * 1.35 * 0.34, 1.6, 1.1);
      }
      ctx.fillStyle = `rgba(160,210,255,${0.28 * al})`; ell(hx, hy, 4.5, 3); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${al})`; ctx.fillRect(hx - 1, hy - 0.8, 2.4, 1.8);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawAurora(t, inten, mirror) {
    ctx.save();
    if (mirror) { ctx.translate(0, 100); ctx.scale(1, -0.6); ctx.translate(0, -100); ctx.globalAlpha = 0.3; }
    ctx.globalCompositeOperation = 'lighter';
    BANDS.forEach((b, bi) => {
      for (let x = -70; x <= 170; x += 1.2) {
        const wv = Math.sin(x * b.k + t * b.sp + b.ph) * b.amp + Math.sin(x * b.k * 2.3 - t * b.sp * 0.7) * b.amp * 0.5;
        const yb = b.y + wv;
        const hh = b.h * (0.55 + 0.45 * Math.sin(x * 0.11 + t * 0.6 + b.ph * 2)) * (0.65 + 0.35 * Math.sin(x * 0.37 + t * 1.3 + bi)) * inten;
        const ray = 0.5 + 0.5 * Math.sin(x * 1.9 + t * 1.6 + bi * 2 + Math.sin(x * 0.3 + t) * 2); // tia sáng dọc
        const sway = Math.sin(x * 0.05 + t * 0.5 + bi) * 4;
        for (let j = 0; j < 8; j++) {
          const f = j / 8, a = inten * b.a * 1.25 * (0.35 + 0.65 * ray) * Math.pow(1 - f, 1.2);
          const pink = j >= 5 && Math.sin(t * 0.4 + x * 0.03 + bi) > 0.45;
          const c = pink ? [255, 90, 160] : b.c;
          ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`;
          ctx.fillRect(x + sway * f, yb - hh * (j + 1) / 8, 1.5, hh / 8 + 0.3);
        }
      }
    });
    if (!mirror) {
      ctx.strokeStyle = `rgba(190,255,240,${0.9 * inten})`; ctx.lineWidth = 1.4; ctx.beginPath();
      for (let x = -70; x <= 170; x += 3) { const b = BANDS[0]; const y = b.y + Math.sin(x * b.k + t * b.sp + b.ph) * b.amp + Math.sin(x * b.k * 2.3 - t * b.sp * 0.7) * b.amp * 0.5; x === -70 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawHorizonLake(t, inten) {
    ctx.fillStyle = '#030710';
    for (const p of PINES) { ctx.beginPath(); ctx.moveTo(p.x - p.w, 101); ctx.lineTo(p.x, 101 - p.h); ctx.lineTo(p.x + p.w, 101); ctx.fill(); }
    for (const h of HOUSES) {
      ctx.fillStyle = '#04080f'; ctx.fillRect(h.x, 101 - h.h, h.w, h.h);
      ctx.beginPath(); ctx.moveTo(h.x - 1, 101 - h.h); ctx.lineTo(h.x + h.w / 2, 101 - h.h - 3); ctx.lineTo(h.x + h.w + 1, 101 - h.h); ctx.fill();
      ctx.fillStyle = '#ffcf7a'; ctx.fillRect(h.x + 1.2, 101 - h.h + 1.2, 1.4, 1.4); ctx.fillRect(h.x + h.w - 2.6, 101 - h.h + 1.2, 1.4, 1.4);
    }
    const g = ctx.createLinearGradient(0, 100, 0, 170);
    g.addColorStop(0, '#07122a'); g.addColorStop(1, '#0c1f40');
    ctx.fillStyle = g; ctx.fillRect(-400, 101, 900, 600);
    drawAurora(t, inten, true);
    ctx.fillStyle = 'rgba(150,185,225,0.2)';
    for (const p of ICE) { ell(p.x, p.y, p.rx, p.ry); ctx.fill(); }
  }

  // ---------- gò tuyết, cây thông, quà ----------
  function drawMound(t) {
    const m = smooth((t - T_TREE + 1.2) / 2); if (m <= 0) return;
    const g = ctx.createRadialGradient(50, 126, 2, 50, 128, 54);
    g.addColorStop(0, 'rgba(200,215,240,0.85)'); g.addColorStop(0.7, 'rgba(120,145,190,0.65)'); g.addColorStop(1, 'rgba(120,150,200,0)');
    ctx.fillStyle = g; ell(50, 131, 58 * m, 14 * m); ctx.fill();
  }
  function drawGround(t) {
    const m = smooth((t - T_TREE + 0.5) / 2); if (m <= 0) return;
    ctx.fillStyle = 'rgba(240,247,255,0.32)';
    for (const d of DRIFTS) { ell(d.x, d.y, d.rx * m, d.ry * m); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter';
    for (const k of SPK) { ctx.fillStyle = `rgba(255,255,255,${m * (0.25 + 0.75 * Math.max(0, Math.sin(t * 2.2 + k.ph)))})`; ctx.fillRect(k.x, k.y, 1.2, 1.2); }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawTree(t) {
    const g = clamp((t - T_TREE) / 6.5); if (g <= 0) return;
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(47.5, 119, 5, 8 * smooth(g * 4));
    TIERS.forEach((ti, i) => {
      const s = easeOutBack(clamp((g * 8.8 - i) / 1.8)); if (s <= 0.01) return;
      ctx.save(); ctx.translate(50, ti.yc); ctx.scale(s, s); ctx.translate(-50, -ti.yc);
      const ay = ti.yc - ti.hgt, hw = ti.hw + 1.5;
      const gr = ctx.createLinearGradient(0, ay, 0, ti.yc + 3);
      gr.addColorStop(0, `rgb(${34 + i * 3},${104 + i * 6},${62 + i * 3})`); gr.addColorStop(1, `rgb(${16 + i * 2},${64 + i * 5},${40 + i * 2})`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(50, ay); ctx.lineTo(50 - hw, ti.yc + 1);
      const N = 6; for (let k = 0; k < N; k++) { const x1 = 50 - hw + (k + 1) * (hw * 2 / N); ctx.quadraticCurveTo(x1 - hw / N, ti.yc + 5.5, x1, ti.yc + 1); }
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (const n of ti.nd) {
        const px = 50 + (n.u * 2 - 1) * ti.hw * n.f, py = ay + n.f * ti.hgt, a = Math.PI / 2 + (n.u * 2 - 1) * 0.9 + Math.sin(t * 0.8 + i) * 0.05;
        ctx.strokeStyle = `rgb(${60 + n.sh * 60 | 0},${150 + n.sh * 80 | 0},${85 + n.sh * 50 | 0})`;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * n.len, py + Math.sin(a) * n.len); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(235,245,255,0.85)'; // tuyết đọng trên cành
      for (const sn of ti.snow) { ell(50 + sn.s * ti.hw * sn.f * 0.92, ay + sn.f * ti.hgt, sn.r * 1.4, sn.r * 0.7); ctx.fill(); }
      ctx.restore();
    });
    // dây kim tuyến
    const gp = clamp((t - (T_TREE + 5.5)) / 2.5);
    if (gp > 0) {
      ctx.strokeStyle = '#f5d36a'; ctx.lineWidth = 1.1; ctx.beginPath();
      for (let u = 0; u <= gp; u += 0.01) { const y = 44 + u * 74, x = 50 + Math.sin(u * 20) * (y - 40) * 0.22; u === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // cầu trang trí
    ORN.forEach((o, i) => {
      const s = easeOutBack((t - T_ORN - i * 0.1) / 0.4); if (s <= 0) return;
      const rg = ctx.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.3, 0.2, o.x, o.y, o.r * 1.1);
      rg.addColorStop(0, '#fff'); rg.addColorStop(0.35, o.c); rg.addColorStop(1, '#3a0a10');
      ctx.fillStyle = rg; ell(o.x, o.y, o.r * s, o.r * s); ctx.fill();
    });
    // đèn nhấp nháy
    if (t > T_ORN + 2) {
      const fa = smooth((t - T_ORN - 2) / 1.5); ctx.globalCompositeOperation = 'lighter';
      for (const l of LIGHTS) {
        const a = fa * (0.5 + 0.5 * Math.sin(t * 3 + l.ph));
        ctx.fillStyle = `rgba(255,236,170,${a})`; ctx.fillRect(l.x - 0.8, l.y - 0.8, 1.8, 1.8);
        ctx.fillStyle = `rgba(255,220,140,${a * 0.28})`; ell(l.x, l.y, 3.2, 3.2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // ngôi sao
    const ss = easeOutBack((t - T_STAR) / 0.6);
    if (ss > 0) {
      const gl = ctx.createRadialGradient(50, 38, 1, 50, 38, 15 * (1 + 0.1 * Math.sin(t * 3)));
      gl.addColorStop(0, 'rgba(255,235,150,0.75)'); gl.addColorStop(1, 'rgba(255,235,150,0)');
      ctx.fillStyle = gl; ctx.fillRect(30, 18, 40, 40);
      ctx.fillStyle = '#ffe27a'; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const r = (k % 2 ? 2.4 : 5.4) * ss, a = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(50 + Math.cos(a) * r, 38 + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
    }
  }
  function drawSmallGifts(t) {
    for (const g of GIFTS) {
      const s = easeOutBack((t - T_GIFT - g.d) / 0.5); if (s <= 0) continue;
      ctx.save(); ctx.translate(g.x, g.y); ctx.scale(s, s);
      ctx.fillStyle = g.c; ctx.fillRect(-g.w / 2, -g.h, g.w, g.h);
      ctx.fillStyle = g.r; ctx.fillRect(-0.8, -g.h, 1.6, g.h); ctx.fillRect(-g.w / 2, -g.h / 2 - 0.8, g.w, 1.6);
      ell(-1.6, -g.h - 1, 1.8, 1.1, -0.4); ctx.fill(); ell(1.6, -g.h - 1, 1.8, 1.1, 0.4); ctx.fill();
      ctx.restore();
    }
    for (const c of CANES) {
      const s = easeOutBack((t - T_GIFT - c.d) / 0.5); if (s <= 0) continue;
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(s, s); ctx.lineCap = 'butt'; ctx.lineWidth = 1.5;
      const path = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -7); ctx.arc(1.6, -7, 1.6, Math.PI, 0); ctx.stroke(); };
      ctx.strokeStyle = '#fff'; path(); ctx.strokeStyle = '#e8303a'; ctx.setLineDash([1.2, 1.2]); path(); ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // ---------- hộp quà có mèo (vẽ trong hệ toạ độ gốc rồi thu nhỏ) ----------
  function drawCatBox(t) {
    const pop = easeOutBack((t - T_GIFT) / 0.6); if (pop <= 0) return;
    setCam(); ctx.translate(50, 136); ctx.scale(KB * pop, KB * pop); ctx.translate(-50, -132);
    const gl = smooth((t - (T_SHAKE - 0.4)) / 1.4), pulse = t > T_POP ? 0.8 + 0.2 * Math.sin(t * 2.4) : 1;
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(50, 112, 2, 50, 108, 20 + 60 * gl);
    rg.addColorStop(0, `rgba(255,205,170,${(0.04 + 0.3 * gl) * pulse})`); rg.addColorStop(1, 'rgba(255,205,170,0)');
    ctx.fillStyle = rg; ctx.fillRect(-60, 0, 220, 200);
    ctx.globalCompositeOperation = 'source-over';
    drawBoxBack();
    const rise = t < T_RISE ? 0 : easeOutBack((t - T_RISE) / 1.2);
    if (rise > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-10, -10, 120, 154); ctx.clip(); drawKitten(t, rise); ctx.restore(); }
    drawBoxFront(); drawPaws(rise);
    ctx.save();
    let dx = 0, dy = 0, rot = 0, al = 1;
    if (t < T_POP) { const amp = smooth((t - T_SHAKE) / (T_POP - T_SHAKE)); dx = Math.sin(t * 55) * 0.7 * amp; dy = Math.abs(Math.sin(t * 40)) * -0.8 * amp; }
    else { const u = clamp((t - T_POP) / 1.3); dx = 62 * u; dy = -110 * u + 160 * u * u; rot = 2.2 * u; al = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1; }
    if (al > 0) { ctx.globalAlpha = al; ctx.translate(50 + dx, 115 + dy); ctx.rotate(rot); ctx.translate(-50, -115); drawLid(); }
    ctx.restore();
    drawSparks(t); drawHearts(t);
  }

  // ---------- pháo hoa ----------
  const FW = ['#ff8fc0', '#ffd36a', '#f4f4ff', '#6fe3d0', '#b79cff', '#ff6a6a', '#8fd0ff'];
  function drawFireworks(t) {
    if (t < T_FW - 1) return;
    ctx.globalCompositeOperation = 'lighter';
    const sz = Math.max(2.2, 2.2 / (S * CAM.z)); // đủ lớn để chiếm trọn một ô ký tự khi zoom ra xa
    const gap = 0.5, k1 = Math.floor((t - T_FW) / gap) + 1, k0 = Math.max(0, Math.floor((t - T_FW - 5) / gap));
    for (let k = k0; k <= k1; k++) {
      const r = rng(k * 7919 + 13);
      const x0 = -12 + r() * 124, y0 = -48 + r() * 78, type = k % 4, col = FW[Math.floor(r() * FW.length)], col2 = FW[Math.floor(r() * FW.length)];
      const Rad = 38 + r() * 24, tb = T_FW + k * gap + 0.8, age = t - tb, life = type === 2 ? 3.4 : 2.4;
      const ru = (t - (tb - 0.8)) / 0.8;
      if (ru > 0 && ru < 1) { const y = lerp(100, y0, 1 - Math.pow(1 - ru, 2)); ctx.globalAlpha = 1; ctx.fillStyle = '#fff2cc'; ctx.fillRect(x0 - sz / 2, y - sz / 2, sz, sz); ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffc878'; ctx.fillRect(x0 - sz / 3, y, sz * 0.66, 9); }
      const n = type === 1 ? 52 : type === 2 ? 64 : 72;
      const pr = []; for (let j = 0; j < n; j++) pr.push([r(), r()]); // luôn tiêu thụ cùng số số ngẫu nhiên
      if (age < 0 || age > life) continue;
      if (age < 0.18) { const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, 16); g.addColorStop(0, `rgba(255,250,230,${0.9 * (1 - age / 0.18)})`); g.addColorStop(1, 'rgba(255,250,230,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x0 - 16, y0 - 16, 32, 32); }
      for (let j = 0; j < n; j++) {
        let ang = pr[j][0] * Math.PI * 2, rad = Rad * (0.55 + 0.45 * pr[j][1]), c = col;
        if (type === 1) { ang = (j / n) * Math.PI * 2; rad = Rad; }
        else if (type === 2) { rad = Rad * 0.8 * (0.6 + 0.4 * pr[j][1]); c = '#ffcf70'; }
        else if (type === 3) { rad = j % 2 ? Rad : Rad * 0.55; c = j % 2 ? col2 : col; }
        const grav = (type === 2 ? 26 : 12) * age * age;
        const e = 1 - Math.exp(-age * 3.4), al = Math.pow(1 - age / life, 1.3) * (0.65 + 0.35 * Math.sin(age * 35 + j * 1.7));
        ctx.fillStyle = c;
        ctx.globalAlpha = clamp(al); ctx.fillRect(x0 + Math.cos(ang) * rad * e - sz / 2, y0 + Math.sin(ang) * rad * e + grav - sz / 2, sz, sz);
        if (age > 0.07) { const e2 = 1 - Math.exp(-(age - 0.07) * 3.4); ctx.globalAlpha = clamp(al * 0.45); ctx.fillRect(x0 + Math.cos(ang) * rad * e2 - sz * 0.4, y0 + Math.sin(ang) * rad * e2 + (type === 2 ? 26 : 12) * (age - 0.07) * (age - 0.07) - sz * 0.4, sz * 0.8, sz * 0.8); }
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawFlakes(t) {
    const fa = smooth((t - (T_TREE - 2)) / 3); if (fa <= 0) return;
    scr(); ctx.fillStyle = '#d8e2ff';
    for (const f of FLAKES) { ctx.globalAlpha = f.a * fa; ctx.fillRect(((f.x + Math.sin(t * 0.7 + f.ph) * 0.02) * cols) | 0, (((f.y + t * f.v) % 1) * rows * A) | 0, 1, 1); }
    ctx.globalAlpha = 1;
  }
  function drawText(t) {
    const a = smooth((t - T_TEXT) / 1.4); if (a <= 0) return;
    const src = [L1, L2].filter(Boolean); if (!src.length) return;
    scr(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const size = cols * 0.17, maxW = cols * 0.9;
    ctx.font = `bold ${size}px "Segoe UI", Arial, Helvetica, sans-serif`;
    // tự xuống dòng theo từ để chữ to, nét dày, dễ đọc ở độ phân giải thấp
    const items = [];
    src.forEach((line, li) => {
      let cur = '';
      for (const w of line.split(/\s+/).filter(Boolean)) {
        const test = cur ? cur + ' ' + w : w;
        if (cur && ctx.measureText(test).width > maxW) { items.push([cur, li]); cur = w; } else cur = test;
      }
      if (cur) items.push([cur, li]);
    });
    const lh = size * 0.98, total = lh * items.length, top = rows * A * 0.28 - total / 2;
    // nền tối mờ để pháo hoa / cực quang không đè lên chữ
    const bg = ctx.createLinearGradient(0, top - 8, 0, top + total + 8);
    bg.addColorStop(0, 'rgba(2,5,14,0)'); bg.addColorStop(0.12, `rgba(2,5,14,${0.9 * a})`); bg.addColorStop(0.88, `rgba(2,5,14,${0.9 * a})`); bg.addColorStop(1, 'rgba(2,5,14,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, top - 8, cols, total + 16);
    ctx.globalAlpha = a;
    items.forEach(([txt, li], k) => {
      const y = top + lh * (k + 0.5), w = ctx.measureText(txt).width, sx = Math.min(1, maxW / w);
      ctx.save(); ctx.translate(cols / 2, y); ctx.scale(sx, 1);
      ctx.strokeStyle = '#000'; ctx.lineWidth = size * 0.12; ctx.strokeText(txt, 0, 0); // viền đen tách các nét chữ
      ctx.fillStyle = li ? '#ffe0a0' : '#fff6c8'; ctx.fillText(txt, 0, 0);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  // ---------- máy quay & dựng cảnh ----------
  function camera(t) {
    const zin = smooth((t - T_ZIN) / 3.5), zout = smooth((t - T_ZOUT) / 4.5);
    let lz = Math.log(3.3) * zin, cx = lerp(50 + Math.sin(t * 0.15) * 1.5, 50, zin), cy = lerp(76, 123, zin);
    lz = lerp(lz, Math.log(0.62), zout); cx = lerp(cx, 50, zout); cy = lerp(cy, 64, zout);
    return { z: Math.exp(lz), cx, cy };
  }
  function renderScene(t) {
    CAM = camera(t);
    const inten = smooth(t / 3) * (1 - 0.28 * smooth((t - T_TREE - 3) / 3) + 0.25 * smooth((t - T_ZOUT) / 4));
    drawSky(t); setCam();
    drawAurora(t, inten, false);
    drawHorizonLake(t, inten);
    drawMound(t); drawGround(t); drawTree(t); drawSmallGifts(t);
    const zf = CAM.z > 1 ? smooth((CAM.z - 1) / 1.6) : 0; // làm tối nền khi zoom vào hộp quà
    if (zf > 0) { ident(); ctx.fillStyle = `rgba(0,0,0,${0.36 * zf})`; ctx.fillRect(0, 0, cols, rows); }
    drawCatBox(t);
    setCam(); drawFireworks(t);
    drawFlakes(t); drawText(t);
  }

  // ---------- chuyển pixel thành ký tự ----------
  const colorCache = new Map();
  const cssOf = (k, r, g, b) => { let c = colorCache.get(k); if (!c) { c = `rgb(${r},${g},${b})`; colorCache.set(k, c); } return c; };
  function draw(t) {
    renderScene(t);
    const img = ctx.getImageData(0, 0, cols, rows).data;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = '#000'; sctx.fillRect(0, 0, W, H);
    sctx.imageSmoothingEnabled = true; sctx.globalAlpha = 0.3; sctx.globalCompositeOperation = 'lighter';
    sctx.drawImage(off, fx, 0, cols * cellW, rows * cellH);
    sctx.globalAlpha = 1; sctx.globalCompositeOperation = 'source-over';
    sctx.font = `${fs}px Menlo, Consolas, "DejaVu Sans Mono", monospace`; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
    let last = -1; const n = RAMP.length;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, r = img[i], g = img[i + 1], b = img[i + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; if (lum < 0.05) continue;
      const idx = Math.min(n - 1, (Math.pow(lum, 0.6) * n) | 0); if (!idx) continue;
      const m = Math.max(r, g, b), sc = 1 + (Math.min(255 / m, 2.2) - 1) * 0.55;
      const rr = Math.min(255, r * sc) | 0, gg = Math.min(255, g * sc) | 0, bb = Math.min(255, b * sc) | 0;
      const key = ((rr >> 4) << 8) | ((gg >> 4) << 4) | (bb >> 4);
      if (key !== last) { sctx.fillStyle = cssOf(key, (rr & 0xf0) | 8, (gg & 0xf0) | 8, (bb & 0xf0) | 8); last = key; }
      sctx.fillText(RAMP[idx], fx + (x + 0.5) * cellW, (y + 0.5) * cellH);
    }
  }

  // ---------- vòng lặp & điều khiển ----------
  let t0 = performance.now(), lastFrame = 0;
  const replay = () => { t0 = performance.now(); };
  if (q.has('t')) t0 = performance.now() - (parseFloat(q.get('t')) || 0) * 1000;
  window.addEventListener('resize', resize);
  screen.addEventListener('click', replay);
  window.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === ' ' || k === 'r') { e.preventDefault(); replay(); } });
  resize();
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 1000 / FPS - 1) return;
    lastFrame = now; draw((now - t0) / 1000);
  }
  requestAnimationFrame(frame);
})();
