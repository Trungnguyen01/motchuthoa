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
  const T_TREE = 10.5,  // gò tuyết + cây bắt đầu mọc
        T_ORN = 18.2,   // đèn, cầu trang trí
        T_STAR = 21.2,  // ngôi sao đỉnh cây
        T_GIFT = 21.8,  // các hộp quà hiện ra
        T_ZIN = 23.5,   // zoom vào hộp quà
        T_SHAKE = 28.0, T_POP = 29.2, T_RISE = 29.5, T_LOOK = 31.5, T_HAPPY = 34.5, T_MEOW = 36.5,
        T_HEART = 34.2, // tim bắt đầu bay (6 trái)
        T_ZOUT = 42.0,  // zoom ra xa
        T_FW = 45.0,    // pháo hoa
        T_TEXT = 52.0;  // chữ chúc mừng
  // =============================================================

  const q = new URLSearchParams(location.search);
  const L1 = q.has('l1') ? q.get('l1').slice(0, 30) : LINE1;
  const L2 = q.has('l2') ? q.get('l2').slice(0, 30) : LINE2;

  // Tên người nhận (?to=Lan) và lời nhắn cuối phim (?msg=...)
  const TO = (q.get('to') || '').slice(0, 20);
  const MSG = q.has('msg') ? q.get('msg').slice(0, 60) : `Gửi ${TO || 'bạn'}, với thật nhiều thương`;
  // Lời dẫn chuyện: [từ giây, đến giây, nội dung]. Sửa tuỳ ý, nhớ khớp mốc thời gian ở trên.
  const CAPTIONS = [
    [1, 5.5, TO ? `${TO} ơi, đêm nay trời đẹp lắm…` : 'Đêm nay trời đẹp lắm…'],
    [6, 10, 'Cực quang nhảy múa để chào bạn'],
    [11, 17.5, 'Rồi một cái cây mọc lên giữa tuyết…'],
    [18.5, 23, 'Mỗi ánh đèn là một điều ước nhỏ'],
    [24, 28, 'Có một món quà đang đợi bạn…'],
    [29.8, 34, 'Ồ, có ai trong hộp quà này!'],
    [35, 41.5, 'Bé mèo gửi bạn thật nhiều thương'],
    [42.5, 51, 'Chúc bạn một mùa đông thật ấm'],
    [T_TEXT + 2, Infinity, MSG],
  ];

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
    { y: 92, h: 95, amp: 9, k: 0.045, sp: 0.45, ph: 0.0, c: [70, 255, 175], a: 0.9 },
    { y: 100, h: 70, amp: 6, k: 0.07, sp: -0.35, ph: 2.0, c: [40, 230, 235], a: 0.75 },
    { y: 78, h: 85, amp: 10, k: 0.035, sp: 0.3, ph: 4.0, c: [100, 255, 130], a: 0.6 },
    { y: 64, h: 70, amp: 8, k: 0.05, sp: -0.25, ph: 1.0, c: [170, 120, 255], a: 0.5 },
    { y: 50, h: 55, amp: 7, k: 0.06, sp: 0.2, ph: 3.0, c: [255, 100, 170], a: 0.35 },
  ];
  const TIERS = Array.from({ length: 7 }, (_, i) => ({ yc: 118 - i * 11.5, hw: 25 - i * 3.4, hgt: 23 - i * 1.6 }));
  const TP = []; // đám điểm tạo thành tán lá (mỗi điểm = một ô ký tự)
  TIERS.forEach((ti, i) => { const n = Math.round(640 - i * 60); for (let k = 0; k < n; k++) TP.push({ i, f: Math.pow(R(), 0.55), th: R() * 6.2832, sh: R() }); });
  const TREE_COL = []; for (let sh = 0; sh < 16; sh++) for (let d = 0; d < 8; d++) { const m = 0.5 + 0.5 * (d / 7), k = sh / 15; TREE_COL.push(`rgb(${(20 + k * 45) * m | 0},${(85 + k * 110) * m | 0},${(48 + k * 40) * m | 0})`); }
  const ORN = Array.from({ length: 30 }, (_, i) => ({ u: 0.1 + R() * 0.85, th: R() * 6.2832, r: 1.5 + R(), c: ['#e8303a', '#f5c542', '#4f7be8', '#dfe6f2', '#e8303a'][i % 5] }));
  const LIGHTS = Array.from({ length: 46 }, () => ({ u: 0.05 + R() * 0.92, th: R() * 6.2832, ph: R() * 6.28 }));
  const BOKEH = Array.from({ length: 24 }, () => ({ x: R(), y: R() * 0.6, r: 0.05 + R() * 0.08, c: ['255,210,120', '255,110,110', '130,230,150', '255,235,200'][Math.floor(R() * 4)], p: R() * 6.28 }));
  const R2 = rng(77);
  for (let i = 0; i < 56; i++) FLAKES.push({ x: R2(), y: R2(), v: 0.05 + R2() * 0.09, a: 0.3 + R2() * 0.5, ph: R2() * 6.28 });
  for (let i = 0; i < 16; i++) BOKEH.push({ x: R2(), y: R2() * 0.6, r: 0.05 + R2() * 0.08, c: ['255,210,120', '255,110,110', '130,230,150', '255,235,200'][Math.floor(R2() * 4)], p: R2() * 6.28 });
  const SNOWSPK = Array.from({ length: 80 }, () => ({ x: 50 + (R() * 2 - 1) * 54, y: 124 + R() * 22, p: R() * 6.28 }));
  const GIFTS = [
    { x: 29, y: 135, w: 9, h: 7, c: '#2f6fd0', r: '#f4f4ff', d: 0.3 }, { x: 72, y: 136, w: 10, h: 8, c: '#c8202a', r: '#f5c542', d: 0.5 },
    { x: 19, y: 139, w: 7, h: 6, c: '#2f9f5a', r: '#ffd36a', d: 0.7 }, { x: 82, y: 140, w: 8, h: 6, c: '#8e44ad', r: '#ffffff', d: 0.9 },
    { x: 39.5, y: 141, w: 5.5, h: 4.6, c: '#c8202a', r: '#ffe08a', d: 0.6 }, { x: 61, y: 141.5, w: 6, h: 5, c: '#2f6fd0', r: '#ffffff', d: 0.8 },
  ];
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
    // sao băng: đầu sáng, đuôi dài mờ dần
    for (const [ph, per] of [[1.2, 4.6], [3.3, 6.1], [5.6, 7.7]]) {
      const u = (t - ph) / 1.1 % (per / 1.1); if (t < ph || ((t - ph) % per) / 1.1 >= 1) continue;
      const uu = ((t - ph) % per) / 1.1, r = rng(Math.floor((t - ph) / per) * 31 + (per * 10 | 0));
      const sx = cols * (0.5 + r() * 0.45), sy = rows * (0.03 + r() * 0.2), dx = -cols * 0.45, dy = rows * 0.22, fade = 1 - Math.pow(uu, 3);
      const hx = sx + dx * uu, hy = sy + dy * uu, L = Math.hypot(dx, dy);
      for (let k = 0; k < 22; k++) { ctx.fillStyle = `rgba(255,255,255,${(1 - k / 22) * fade})`; ctx.fillRect(hx - (dx / L) * k * 0.9, hy - (dy / L) * k * 0.9, 1.5, 1.5); }
      ctx.fillStyle = `rgba(255,255,255,${fade})`; ctx.fillRect(hx - 1, hy - 1, 3, 3);
    }
  }
  function drawAurora(t, inten, mirror) {
    ctx.save();
    if (mirror) { ctx.translate(0, 100); ctx.scale(1, -0.6); ctx.translate(0, -100); ctx.globalAlpha = 0.35; }
    ctx.globalCompositeOperation = 'lighter';
    const warm = smooth((t - T_ZIN) / 3) * (1 - smooth((t - T_ZOUT) / 4)); // cực quang ấm dần khi vào cảnh hộp quà
    const wave = (b, x) => Math.sin(x * b.k + t * b.sp + b.ph) * b.amp + Math.sin(x * b.k * 2.3 - t * b.sp * 0.7) * b.amp * 0.5;
    BANDS.forEach((b, bi) => {
      for (let x = -70; x <= 170; x += 1.4) {
        const yb = b.y + wave(b, x);
        const hh = b.h * (0.6 + 0.4 * Math.sin(x * 0.09 + t * 0.5 + b.ph * 2)) * (0.75 + 0.25 * Math.sin(x * 0.23 + t * 1.1 + bi)) * inten;
        for (let j = 0; j < 6; j++) {
          const a = inten * b.a * 0.6 * Math.pow(1 - j / 6, 1.1) * (0.88 + 0.12 * Math.sin(x * 0.5 + t * 2));
          const c = j >= 4 && Math.sin(t * 0.4 + x * 0.03 + bi) > 0.5 ? [255, 90, 160] : b.c;
          const w = 0.45 * warm, W3 = [255, 150, 170];
          ctx.fillStyle = `rgba(${lerp(c[0], W3[0], w) | 0},${lerp(c[1], W3[1], w) | 0},${lerp(c[2], W3[2], w) | 0},${a})`;
          ctx.fillRect(x, yb - hh * (j + 1) / 6, 1.6, hh / 6 + 0.3);
        }
      }
    });
    if (!mirror) for (const [bi, col, w] of [[0, '184,255,240', 1.8], [1, '150,240,255', 1.2]]) {
      const b = BANDS[bi]; ctx.strokeStyle = `rgba(${col},${0.95 * inten})`; ctx.lineWidth = w; ctx.beginPath();
      for (let x = -70; x <= 170; x += 2.5) { const y = b.y + wave(b, x); x === -70 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }
  // ---------- ông già Noel, xe trượt tuyết và tuần lộc bay ngang ----------
  // Mỗi lượt bay từ trái sang phải mất SANTA_LEN giây; lặp lại mỗi SANTA_GAP giây.
  // Từ lúc zoom ra xa đến khi pháo hoa bắt đầu, ông mờ dần rồi biến mất.
  const SANTA_T0 = 1.2, SANTA_LEN = 9.5, SANTA_GAP = 12;
  function drawSanta(t) {
    const fade = 1 - smooth((t - T_ZOUT) / (T_FW + 3 - T_ZOUT));
    if (fade <= 0.01 || t < SANTA_T0) return;
    const k = Math.floor((t - SANTA_T0) / SANTA_GAP), u = (t - SANTA_T0 - k * SANTA_GAP) / SANTA_LEN;
    if (u < 0 || u > 1) return;
    const x = lerp(-64, 168, u), y = (k % 2 ? 47 : 39) - Math.sin(u * Math.PI) * 4 + Math.sin(t * 2.2) * 1.4;
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.6) * 0.04 - 0.03); ctx.scale(1.25, 1.25);
    // vệt lấp lánh phía sau
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(255,215,90,${(1 - i / 26) * 0.9 * (0.6 + 0.4 * Math.sin(t * 9 + i * 1.7))})`;
      ctx.fillRect(-22 - i * 1.7, 7 + Math.sin(i * 0.8 + t * 4) * 1.3 + i * 0.12, 1.2, 1.2);
    }
    // thân xe trượt + càng vàng
    ctx.strokeStyle = '#f2c744'; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-21, 3.5); ctx.quadraticCurveTo(-23, 7, -19, 7.2); ctx.lineTo(1, 7.2); ctx.quadraticCurveTo(6, 7, 5.5, 2.5); ctx.stroke();
    ctx.lineWidth = 0.6; for (const sx of [-14, -8, -2]) { ctx.beginPath(); ctx.moveTo(sx, 4.4); ctx.lineTo(sx, 7.2); ctx.stroke(); }
    ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.moveTo(-20, -4); ctx.lineTo(-18, 3.6); ctx.quadraticCurveTo(-8, 6.2, 2.5, 3); ctx.lineTo(4.2, -3.4); ctx.quadraticCurveTo(-8, -1, -20, -4); ctx.fill();
    ctx.strokeStyle = '#f2c744'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-20, -4); ctx.quadraticCurveTo(-8, -1, 4.2, -3.4); ctx.stroke();
    // bao quà ở phía sau
    ctx.fillStyle = '#a86a2a'; ell(-19.5, -5.8, 4.6, 4.2); ctx.fill();
    for (const [gx, gy, gc] of [[-21.5, -9.6, '#3fbf5a'], [-18.5, -10.2, '#4f7be8'], [-16.5, -8.6, '#ff8fc0']]) { ctx.fillStyle = gc; ctx.fillRect(gx - 1, gy - 1, 2.2, 2.2); }
    // ông già Noel
    ctx.fillStyle = '#d42a2a'; ell(-8, -6.6, 4.3, 5); ctx.fill();
    ctx.fillStyle = '#2b1a14'; ctx.fillRect(-12, -4.8, 8.4, 1.1);
    ctx.fillStyle = '#f2c9a0'; ell(-8, -13.6, 2.9, 2.9); ctx.fill();
    ctx.fillStyle = '#fff'; ell(-7.4, -11.4, 3.1, 2.8); ctx.fill();
    ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.moveTo(-11.3, -15.2); ctx.lineTo(-4.6, -15.2); ctx.lineTo(-10.2, -22.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-11.6, -16.3, 7.4, 1.5); ell(-10.2, -22.8, 1.3, 1.3); ctx.fill();
    ctx.strokeStyle = '#d42a2a'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(3.4, -4.6); ctx.stroke();
    ctx.fillStyle = '#fff'; ell(3.8, -4.4, 1.2, 1.2); ctx.fill();
    // dây cương đỏ
    ctx.strokeStyle = '#e84a3a'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(10, -2.4); ctx.stroke();
    // tuần lộc (chân chạy theo nhịp)
    const sw = Math.sin(t * 6) * 2.2;
    ctx.strokeStyle = '#a8602a'; ctx.lineWidth = 1.1;
    for (const [lx, ph] of [[10, 0], [12.5, 1.6], [18, 3.1], [20, 4.6]]) { ctx.beginPath(); ctx.moveTo(lx, -0.5); ctx.lineTo(lx + Math.sin(t * 6 + ph) * 2.2 - 1.2, 4.4); ctx.stroke(); }
    ctx.fillStyle = '#c47a35'; ell(15, -3.2, 6.6, 3.2, -0.05); ctx.fill();
    ctx.fillStyle = '#fff1d6'; ell(19.4, -2.6, 2.4, 2.3); ctx.fill();
    ctx.fillStyle = '#c47a35'; ell(22.8, -7.2, 2.8, 2.2, 0.3); ctx.fill(); ctx.beginPath(); ctx.moveTo(20, -5.5); ctx.lineTo(21.6, -1.5); ctx.lineTo(23.6, -4.8); ctx.fill();
    ctx.fillStyle = '#ff3030'; ell(25.2, -6.6, 1, 1); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,60,60,${0.25 + 0.15 * Math.sin(t * 6)})`; ell(25.2, -6.6, 3, 3); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#f4f0e0'; ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.moveTo(22, -9); ctx.lineTo(20.6, -14.4); ctx.moveTo(21, -12.2); ctx.lineTo(18.6, -13.6); ctx.moveTo(20.6, -14.4); ctx.lineTo(22.4, -16.4);
    ctx.moveTo(23.4, -9); ctx.lineTo(24.4, -14); ctx.moveTo(24, -12); ctx.lineTo(26.2, -13.2); ctx.stroke();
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
    const g = ctx.createRadialGradient(50, 128, 2, 50, 132, 60);
    g.addColorStop(0, 'rgba(175,195,230,0.8)'); g.addColorStop(0.65, 'rgba(100,128,180,0.6)'); g.addColorStop(1, 'rgba(90,120,175,0)');
    ctx.fillStyle = g; ell(50, 133, 60 * m, 17 * m); ctx.fill();
    if (m > 0.8) for (const p of SNOWSPK) { const a = Math.pow(Math.max(0, Math.sin(t * 2 + p.p)), 4); if (a < 0.05) continue; ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(p.x, p.y, 1.3, 1.1); }
  }
  function drawTree(t) {
    const g = clamp((t - T_TREE) / 6.5); if (g <= 0) return;
    const rot = t * 0.5;
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(47.5, 119, 5, 8 * smooth(g * 4));
    const sc = TIERS.map((_, i) => easeOutBack(clamp((g * 8.8 - i) / 1.8)));
    for (const p of TP) { // tán lá: hàng nghìn điểm xoay quanh thân, mặt sau tối hơn mặt trước
      const s = sc[p.i]; if (s <= 0.02) continue;
      const ti = TIERS[p.i], a = p.th + rot, dep = Math.sin(a);
      const y0 = ti.yc - ti.hgt + p.f * ti.hgt + Math.pow(p.f, 3) * 2.6 * (0.5 + 0.5 * Math.sin(p.th * 5));
      ctx.fillStyle = TREE_COL[((p.sh * 15) | 0) * 8 + (((dep * 0.5 + 0.5) * 7) | 0)];
      ctx.fillRect(50 + Math.cos(a) * p.f * ti.hw * s - 0.7, ti.yc + (y0 - ti.yc) * s - 0.7, 1.5, 1.5);
    }
    const gp = clamp((t - (T_TREE + 5.5)) / 2.5); // dây kim tuyến xoắn quanh cây
    for (let u = 0; u <= gp; u += 0.004) {
      const y = 44 + u * 74, a = u * 24 + rot, dep = Math.sin(a);
      ctx.fillStyle = dep > 0 ? '#f8d870' : '#8c7430';
      ctx.fillRect(50 + Math.cos(a) * ((y - 40) * 0.27 + 1) - 0.7, y - 0.7, 1.5, 1.5);
    }
    ORN.forEach((o, i) => { // cầu trang trí
      const s = easeOutBack((t - T_ORN - i * 0.1) / 0.4); if (s <= 0) return;
      const y = 44 + o.u * 72, a = o.th + rot, x = 50 + Math.cos(a) * (y - 40) * 0.27;
      ctx.globalAlpha = Math.sin(a) < -0.3 ? 0.4 : 1;
      const rg = ctx.createRadialGradient(x - o.r * 0.3, y - o.r * 0.3, 0.2, x, y, o.r * 1.1);
      rg.addColorStop(0, '#fff'); rg.addColorStop(0.35, o.c); rg.addColorStop(1, '#3a0a10');
      ctx.fillStyle = rg; ell(x, y, o.r * s, o.r * s); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (t > T_ORN + 2) { // đèn nhấp nháy
      const fa = smooth((t - T_ORN - 2) / 1.5); ctx.globalCompositeOperation = 'lighter';
      for (const l of LIGHTS) {
        const y = 44 + l.u * 74, a = l.th + rot, x = 50 + Math.cos(a) * (y - 40) * 0.27, k = Math.sin(a) < -0.3 ? 0.4 : 1;
        const al = fa * k * (0.5 + 0.5 * Math.sin(t * 3 + l.ph));
        ctx.fillStyle = `rgba(255,236,170,${al})`; ctx.fillRect(x - 0.7, y - 0.7, 1.6, 1.6);
        ctx.fillStyle = `rgba(255,220,140,${al * 0.2})`; ell(x, y, 2.8, 2.8); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const ss = easeOutBack((t - T_STAR) / 0.6); // ngôi sao đỉnh cây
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
    const sz = Math.max(2.8, 2.7 / (S * CAM.z)); // đủ lớn để chiếm trọn một ô ký tự khi zoom ra xa
    const gap = 0.5, k1 = Math.floor((t - T_FW) / gap) + 1, k0 = Math.max(0, Math.floor((t - T_FW - 5) / gap));
    for (let k = k0; k <= k1; k++) {
      const r = rng(k * 7919 + 13);
      const x0 = -18 + r() * 136, y0 = T_FW + k * gap < T_TEXT - 1 ? -45 + r() * 95 : -2 + r() * 58, type = k % 4, col = FW[Math.floor(r() * FW.length)], col2 = FW[Math.floor(r() * FW.length)];
      const Rad = 32 + r() * 20, tb = T_FW + k * gap + 0.8, age = t - tb, life = type === 2 ? 3.4 : 2.4;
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
    const sz = CAM.z > 1.5 ? 2 : 1; // zoom gần thì bông tuyết to hơn
    scr(); ctx.fillStyle = '#d8e2ff';
    for (const f of FLAKES) { ctx.globalAlpha = f.a * fa; ctx.fillRect(((f.x + Math.sin(t * 0.7 + f.ph) * 0.02) * cols) | 0, (((f.y + t * f.v) % 1) * rows * A) | 0, sz, sz); }
    ctx.globalAlpha = 1;
  }
  function drawBokeh(t, zf) { // đốm sáng mờ từ đèn cây, lấp đầy nền khi zoom gần
    if (zf <= 0) return;
    scr(); ctx.globalCompositeOperation = 'lighter';
    for (const b of BOKEH) {
      const x = (b.x + Math.sin(t * 0.2 + b.p) * 0.02) * cols, y = b.y * rows * A, r = b.r * cols;
      ctx.fillStyle = `rgba(${b.c},${0.22 * zf * (0.6 + 0.4 * Math.sin(t * 1.5 + b.p))})`; ell(x, y, r, r); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawText(t) {
    const a = smooth((t - T_TEXT) / 1.4); if (a <= 0) return;
    const wrap = (str) => { const out = []; let cur = ''; for (const w of str.split(/\s+/)) { if (!w) continue; if (cur && (cur + ' ' + w).length > 9) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } if (cur) out.push(cur); return out; };
    const lines = [...wrap(L1), ...wrap(L2)];
    const font = (z) => `900 ${z}px "Arial Black", Impact, "Trebuchet MS", Verdana, sans-serif`;
    scr(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const sizes = lines.map((l) => { let z = cols * 0.16; ctx.font = font(z); const w = ctx.measureText(l).width; return w > cols * 0.9 ? z * cols * 0.9 / w : z; });
    const total = sizes.reduce((s, z) => s + z * 1.15, 0), y0 = rows * A * 0.05;
    ctx.globalAlpha = a * 0.38; ctx.fillStyle = '#000'; ctx.fillRect(cols * 0.03, y0 - 4, cols * 0.94, total + 8); // nền tối mờ cho chữ nổi
    ctx.globalAlpha = a; let y = y0;
    lines.forEach((l, i) => {
      const z = sizes[i]; y += z * 0.575; ctx.font = font(z);
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = z * 0.14; ctx.strokeText(l, cols / 2, y);
      const g = ctx.createLinearGradient(0, y - z / 2, 0, y + z / 2); g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#f0b840');
      ctx.fillStyle = g; ctx.fillText(l, cols / 2, y); y += z * 0.575;
    });
    ctx.globalAlpha = 1;
  }

  function drawCaption(t) { // lời dẫn gõ chữ dần ở đáy màn hình
    const c = CAPTIONS.find(([a, b]) => t >= a && t < b); if (!c) return;
    const [a, b, str] = c, fade = clamp((b - t) / 0.8);
    const lines = []; let cur = '';
    for (const w of str.split(/\s+/)) { if (cur && (cur + ' ' + w).length > 16) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
    if (cur) lines.push(cur);
    const font = (z) => `700 ${z}px "Trebuchet MS", Verdana, sans-serif`;
    scr(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let z = cols * 0.075; ctx.font = font(z);
    const wmax = Math.max(...lines.map((l) => ctx.measureText(l).width)); if (wmax > cols * 0.9) { z *= cols * 0.9 / wmax; ctx.font = font(z); }
    const h = lines.length * z * 1.25, yb = rows * A * 0.92; let left = Math.ceil((t - a) * 20);
    ctx.globalAlpha = 0.4 * fade; ctx.fillStyle = '#000'; ctx.fillRect(cols * 0.04, yb - h - 3, cols * 0.92, h + 6);
    ctx.globalAlpha = fade; ctx.lineJoin = 'round'; ctx.lineWidth = z * 0.16; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.fillStyle = '#fff6d8';
    lines.forEach((l, i) => {
      const s2 = l.slice(0, Math.max(0, left)); left -= l.length + 1;
      const y = yb - h + (i + 0.5) * z * 1.25; ctx.strokeText(s2, cols / 2, y); ctx.fillText(s2, cols / 2, y);
    });
    ctx.globalAlpha = 1;
  }
  function drawEnding(t) { // tim bay lên quanh chữ chúc mừng
    const a = smooth((t - T_TEXT - 3) / 2); if (a <= 0) return;
    scr();
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.06 + i / 12) % 1, x = cols * (0.08 + 0.84 * ((i * 0.37) % 1)) + Math.sin(t + i) * 3;
      heart(x, rows * A * (1 - u), 1.1 + (i % 3) * 0.4, i % 2 ? '#ffa3c0' : '#ff6f9c', a * Math.sin(u * Math.PI) * 0.85);
    }
  }

  // ---------- máy quay & dựng cảnh ----------
  function camera(t) {
    const zin = smooth((t - T_ZIN) / 3.5), zout = smooth((t - T_ZOUT) / 4.5);
    let lz = Math.log(4.0) * zin, cx = lerp(50 + Math.sin(t * 0.15) * 1.5, 50, zin), cy = lerp(76, 124, zin);
    lz = lerp(lz, Math.log(0.62), zout); cx = lerp(cx, 50, zout); cy = lerp(cy, 40, zout);
    return { z: Math.exp(lz), cx, cy };
  }
  function renderScene(t) {
    CAM = camera(t);
    const inten = smooth(t / 3) * (1 - 0.5 * smooth((t - T_TREE - 3) / 3) + 0.1 * smooth((t - T_ZOUT) / 4));
    drawSky(t); setCam();
    drawAurora(t, inten, false);
    drawSanta(t);
    drawHorizonLake(t, inten);
    drawMound(t); drawTree(t); drawSmallGifts(t);
    const zf = CAM.z > 1 ? smooth((CAM.z - 1) / 1.6) : 0;
    if (zf > 0) { // vignette: tối dần ra mép khi zoom gần, tập trung vào hộp quà
      ident(); const vg = ctx.createRadialGradient(cols / 2, rows * 0.55, rows * 0.12, cols / 2, rows * 0.55, rows * 0.75);
      vg.addColorStop(0, `rgba(0,0,0,${0.55 * zf})`); vg.addColorStop(1, `rgba(0,0,0,${0.9 * zf})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, cols, rows);
      drawBokeh(t, zf);
    }
    drawCatBox(t);
    setCam(); drawFireworks(t);
    drawFlakes(t); drawEnding(t); drawText(t); drawCaption(t);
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
  const bgm = document.getElementById('bgm'), hint = document.getElementById('hint'), muteBtn = document.getElementById('mute');
  let t0 = performance.now(), lastFrame = 0, started = q.has('t'), audioOn = false, noAudio = !bgm;
  if (q.has('t')) { t0 = performance.now() - (parseFloat(q.get('t')) || 0) * 1000; if (hint) hint.innerHTML = '🔊 Chạm để bật nhạc'; }
  const againEl = document.getElementById('again');
  if (TO && hint && hint.firstChild) hint.firstChild.nodeValue = `🎁 Quà dành cho ${TO} · Chạm để mở`;
  const animTime = () => (performance.now() - t0) / 1000;
  function playFrom(sec) { // nhạc chạy cùng nhịp với phim: nhạc nhẹ lúc cực quang, sôi lên đúng lúc cây thông mọc
    if (!bgm || noAudio) return;
    try { bgm.currentTime = Math.max(0, sec); } catch (e) {}
    const p = bgm.play(); if (p && p.catch) p.catch(() => {});
    audioOn = true; if (hint) hint.style.display = 'none'; if (muteBtn) muteBtn.style.display = 'block';
  }
  const replay = () => { t0 = performance.now(); playFrom(0); };
  function act() {
    if (!started) { started = true; t0 = performance.now(); playFrom(0); return; } // chạm lần đầu: bắt đầu phim + nhạc
    if (!audioOn && !noAudio) { playFrom(animTime()); return; } // mở bằng ?t=: chạm lần đầu chỉ bật nhạc
    replay();
  }
  const toggleMute = () => { bgm.muted = !bgm.muted; if (muteBtn) muteBtn.textContent = bgm.muted ? '🔇' : '🔊'; };
  if (bgm) bgm.addEventListener('error', () => { // không có file nhạc: phim vẫn chạy bình thường, không cần chạm
    noAudio = true; if (!started) { started = true; t0 = performance.now(); }
    if (hint) hint.style.display = 'none'; if (muteBtn) muteBtn.style.display = 'none';
  });
  if (muteBtn) muteBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });
  window.addEventListener('resize', resize);
  screen.addEventListener('click', act);
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'r') { e.preventDefault(); act(); } else if (k === 'm' && bgm) toggleMute();
  });
  resize();
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 1000 / FPS - 1) return;
    lastFrame = now; draw(started ? animTime() : 0);
    if (againEl) againEl.style.opacity = started && animTime() > T_TEXT + 8 ? 1 : 0;
  }
  requestAnimationFrame(frame);
})();
