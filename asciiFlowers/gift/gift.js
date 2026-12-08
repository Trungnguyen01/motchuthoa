// ASCII Gift: hộp quà mở ra, chú mèo trồi lên, tim bay, chữ Merry Christmas.
// Cảnh được vẽ bằng canvas ở độ phân giải rất thấp (1 pixel = 1 ô ký tự),
// rồi mỗi pixel được đổi thành một ký tự ASCII có màu tương ứng.
(() => {
  'use strict';

  // ===================== CÁ NHÂN HOÁ Ở ĐÂY =====================
  // Hai dòng chữ hiện ra ở cuối. Đặt qua URL: ?l1=Chúc%20mừng&l2=Giáng%20sinh
  const LINE1 = 'Merry';
  const LINE2 = 'Christmas';
  // Bộ ký tự từ nhạt đến đậm.
  const RAMP = ' .:-=+*cxoaX#%&@';
  // Số cột ký tự theo chiều ngang (nhiều hơn = mịn hơn nhưng chữ nhỏ hơn).
  const COLS = 96;
  // Thời điểm (giây) của từng cảnh.
  const T_SHAKE = 1.6, T_POP = 2.8, T_RISE = 3.1, T_LOOK = 5.0, T_HAPPY = 8.2, T_MEOW = 10.4, T_TEXT = 11.2;
  // =============================================================

  const q = new URLSearchParams(location.search);
  const L1 = q.has('l1') ? q.get('l1').slice(0, 18) : LINE1;
  const L2 = q.has('l2') ? q.get('l2').slice(0, 18) : LINE2;

  const WORLD_W = 100, WORLD_H = 150;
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

  let dpr = 1, W = 0, H = 0, fw = 0, fx = 0, cols = COLS, rows = 0, cellW = 0, cellH = 0, fs = 0, A = 1.75;
  let S = 1, OX = 0, OY = 0; // phép biến đổi thế giới -> pixel

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    fw = Math.min(W, H * 0.72);
    fx = (W - fw) / 2;
    cellW = fw / COLS;
    fs = cellW / 0.6;
    cellH = fs * 1.05;
    cols = COLS;
    rows = Math.max(40, Math.floor(H / cellH));
    A = cellH / cellW;
    off.width = cols; off.height = rows;
    screen.width = Math.round(W * dpr); screen.height = Math.round(H * dpr);
    S = Math.min(cols / WORLD_W, (rows * A) / WORLD_H) * 0.98;
    OX = (cols - WORLD_W * S) / 2;
    OY = (rows - (WORLD_H * S) / A) / 2;
  }
  const world = () => ctx.setTransform(S, 0, 0, S / A, OX, OY);
  const ident = () => ctx.setTransform(1, 0, 0, 1, 0, 0);

  // ---------- dữ liệu cảnh ----------
  const R = rng(7);
  const BRANCHES = [
    { sx: 106, sy: 2, cx: 86, cy: 12, ex: 52, ey: 18 },
    { sx: 106, sy: 14, cx: 88, cy: 28, ex: 64, ey: 32 },
    { sx: 106, sy: 28, cx: 94, cy: 38, ex: 80, ey: 46 },
    { sx: -6, sy: 4, cx: 22, cy: 12, ex: 46, ey: 22 },
    { sx: 30, sy: -4, cx: 40, cy: 8, ex: 56, ey: 10 },
    { sx: 106, sy: 44, cx: 96, cy: 54, ex: 86, ey: 66 },
  ].map((b) => {
    b.needles = [];
    for (let i = 0; i < 70; i++) b.needles.push({ t: R(), side: R() < 0.5 ? -1 : 1, len: 3 + R() * 5, ang: 0.45 + R() * 0.75, g: R() });
    return b;
  });
  const BAUBLES = [
    { x: 62, y: 20, len: 16, r: 3.2, kind: 'red', ph: 0.2 },
    { x: 75, y: 16, len: 22, r: 2.8, kind: 'gold', ph: 1.3 },
    { x: 87, y: 14, len: 34, r: 2.6, kind: 'rainbow', ph: 2.1 },
    { x: 94, y: 30, len: 38, r: 3.2, kind: 'red', ph: 0.7 },
    { x: 34, y: 24, len: 16, r: 3, kind: 'navy', ph: 1.9 },
    { x: 46, y: 22, len: 22, r: 2.6, kind: 'gold', ph: 0.4 },
    { x: 78, y: 48, len: 20, r: 2.6, kind: 'navy', ph: 2.6 },
  ];
  const FLAKES = Array.from({ length: 46 }, () => ({ x: R() * 100, y: R() * 150, v: 4 + R() * 7, a: 0.25 + R() * 0.45, ph: R() * 6.28 }));
  const SPARKS = Array.from({ length: 40 }, () => { const a = -Math.PI * (0.15 + R() * 0.7); const v = 18 + R() * 40; return { vx: Math.cos(a) * v * 1.1, vy: Math.sin(a) * v, life: 1 + R() * 1.0, c: R() < 0.5 ? '#ffe08a' : '#ffb6c8' }; });

  // ---------- hàm vẽ ----------
  const ell = (x, y, rx, ry, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(rx, 0.001), Math.max(ry, 0.001), rot, 0, Math.PI * 2); };
  function heart(x, y, s, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.bezierCurveTo(-3.2, -0.6, -2.4, -3, 0, -1.6); ctx.bezierCurveTo(2.4, -3, 3.2, -0.6, 0, 1.6); ctx.fill(); ctx.restore();
  }

  function drawBackground(t) {
    ident();
    const g = ctx.createLinearGradient(0, 0, 0, rows);
    g.addColorStop(0, '#0a0d1a'); g.addColorStop(1, '#05060b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cols, rows);
    world();
    // cửa sổ
    ctx.fillStyle = '#233468'; ctx.fillRect(3, 12, 24, 48);
    const lights = [['#e9a24a', 20], ['#4f6fc0', 27], ['#d9574a', 34], ['#e9a24a', 41], ['#5d7ad0', 48]];
    for (const [c, y] of lights) { ctx.fillStyle = c; ctx.fillRect(5, y, 8, 4); ctx.fillRect(15, y + 1, 9, 3); }
    ctx.strokeStyle = '#b99a62'; ctx.lineWidth = 1.2; ctx.strokeRect(3, 12, 24, 48);
    ctx.beginPath(); ctx.moveTo(15, 12); ctx.lineTo(15, 60); ctx.moveTo(3, 36); ctx.lineTo(27, 36); ctx.stroke();
    ctx.fillStyle = '#8a6a3a'; ctx.fillRect(1, 60, 28, 3);
    // thanh gỗ dọc bên trái
    ctx.strokeStyle = 'rgba(190,140,70,0.55)'; ctx.lineWidth = 0.9;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(3 + i * 3.6, 82); ctx.lineTo(3 + i * 3.6, 136); ctx.stroke(); }
    // cành thông
    BRANCHES.forEach((b, bi) => {
      ctx.strokeStyle = '#27472c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.quadraticCurveTo(b.cx, b.cy, b.ex, b.ey); ctx.stroke();
      ctx.lineWidth = 1;
      for (const n of b.needles) {
        const u = n.t, mt = 1 - u;
        const px = mt * mt * b.sx + 2 * mt * u * b.cx + u * u * b.ex;
        const py = mt * mt * b.sy + 2 * mt * u * b.cy + u * u * b.ey;
        const tx = 2 * mt * (b.cx - b.sx) + 2 * u * (b.ex - b.cx);
        const ty = 2 * mt * (b.cy - b.sy) + 2 * u * (b.ey - b.cy);
        const a = Math.atan2(ty, tx) + n.side * n.ang + Math.sin(t * 0.8 + bi) * 0.05;
        ctx.strokeStyle = `rgb(${40 + n.g * 30 | 0},${110 + n.g * 60 | 0},${60 + n.g * 30 | 0})`;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * n.len, py + Math.sin(a) * n.len); ctx.stroke();
      }
    });
    // cầu treo
    for (const b of BAUBLES) {
      const sw = Math.sin(t * 1.1 + b.ph) * 1.6 * (b.len / 30 + 0.4);
      const x = b.x + sw, y = b.y + b.len;
      ctx.strokeStyle = '#d9c27a'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(x, y - b.r); ctx.stroke();
      ctx.fillStyle = '#d9c27a'; ctx.fillRect(x - 0.8, y - b.r - 1, 1.6, 1.4);
      if (b.kind === 'rainbow') {
        const rg = ctx.createLinearGradient(x, y - b.r * 2, x, y + b.r * 2);
        ['#ff4d4d', '#ffd24d', '#5fe06a', '#4da6ff', '#b36bff'].forEach((c, i) => rg.addColorStop(i / 4, c));
        ctx.fillStyle = rg; ell(x, y + 1, b.r * 0.95, b.r * 2); ctx.fill();
      } else {
        const col = { red: ['#ff6a6a', '#c01822'], gold: ['#ffe08a', '#c8901e'], navy: ['#6f86d8', '#17234f'] }[b.kind];
        const rg = ctx.createRadialGradient(x - b.r * 0.35, y - b.r * 0.35, 0.3, x, y, b.r * 1.2);
        rg.addColorStop(0, col[0]); rg.addColorStop(1, col[1]);
        ctx.fillStyle = rg; ell(x, y, b.r, b.r); ctx.fill();
      }
    }
  }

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
    const t0 = T_HAPPY - 0.3, gap = 0.85, life = 3.2;
    if (t < t0) return;
    const k1 = Math.floor((t - t0) / gap), k0 = Math.max(0, Math.floor((t - t0 - life) / gap));
    for (let k = k0; k <= k1; k++) {
      const age = t - (t0 + k * gap);
      if (age < 0 || age > life) continue;
      const x = 50 + Math.sin(k * 2.3) * 18 + Math.sin(age * 2) * 3;
      const y = 92 - age * 14;
      const al = Math.min(age / 0.3, 1) * Math.min((life - age) / 0.8, 1);
      heart(x, y, 2.6 + (k % 3) * 0.7, k % 2 ? '#ffa3c0' : '#ff6f9c', clamp(al));
    }
  }

  function drawText(t) {
    const a = smooth((t - T_TEXT) / 1.2);
    if (a <= 0) return;
    ctx.globalAlpha = a;
    const lines = [[L1, 52, 16], [L2, 67, 18]];
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [txt, y, size0] of lines) {
      if (!txt) continue;
      let size = size0;
      ctx.font = `italic bold ${size}px Georgia, "Times New Roman", serif`;
      const w = ctx.measureText(txt).width;
      if (w > 86) { size = size * 86 / w; ctx.font = `italic bold ${size}px Georgia, "Times New Roman", serif`; }
      ctx.fillStyle = 'rgba(255,200,110,0.08)'; ell(50, y, Math.min(w, 86) / 2 + 6, size * 0.7); ctx.fill();
      const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
      g.addColorStop(0, '#fff3b8'); g.addColorStop(1, '#e2ae44');
      ctx.fillStyle = g; ctx.fillText(txt, 50 + Math.sin(t * 1.5 + y) * 0.4, y);
    }
    ctx.globalAlpha = 1;
  }

  function drawFlakes(t, lit) {
    ctx.fillStyle = '#cfd8ff';
    for (const f of FLAKES) {
      const y = (f.y + t * f.v) % 150, x = f.x + Math.sin(t * 0.8 + f.ph) * 2;
      ctx.globalAlpha = f.a * (0.25 + 0.75 * lit);
      ctx.fillRect(x, y, 0.9, 0.9);
    }
    ctx.globalAlpha = 1;
  }

  function drawSparks(t) {
    const age = t - T_POP;
    if (age < 0) return;
    for (const s of SPARKS) {
      if (age > s.life) continue;
      const x = 50 + s.vx * age, y = 114 + s.vy * age + 34 * age * age;
      ctx.globalAlpha = clamp(1 - age / s.life); ctx.fillStyle = s.c;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  function renderScene(t) {
    const lit = 0.2 + 0.8 * smooth((t - T_POP) / 1.5);
    drawBackground(t);
    // tối lúc đầu, sáng dần khi hộp mở
    ident(); ctx.fillStyle = `rgba(0,0,0,${(1 - lit) * 0.86})`; ctx.fillRect(0, 0, cols, rows);
    world();
    // ánh sáng ấm từ hộp
    const gl = smooth((t - (T_SHAKE - 0.4)) / 1.4);
    const pulse = t > T_POP ? 0.8 + 0.2 * Math.sin(t * 2.4) : 1;
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(50, 112, 2, 50, 108, 20 + 60 * gl);
    rg.addColorStop(0, `rgba(255,205,170,${(0.1 + 0.3 * gl) * pulse})`); rg.addColorStop(1, 'rgba(255,205,170,0)');
    ctx.fillStyle = rg; ctx.fillRect(-10, 30, 120, 130);
    ctx.globalCompositeOperation = 'source-over';
    drawFlakes(t, lit);
    drawBoxBack();
    const rise = t < T_RISE ? 0 : easeOutBack((t - T_RISE) / 1.2);
    if (rise > 0) { // cắt phần thân lòi ra dưới đáy hộp khi mèo mới trồi lên
      ctx.save(); ctx.beginPath(); ctx.rect(-10, -10, 120, 154); ctx.clip();
      drawKitten(t, rise); ctx.restore();
    }
    drawBoxFront();
    drawPaws(rise);
    // nắp hộp
    ctx.save();
    let dx = 0, dy = 0, rot = 0, al = 1;
    if (t < T_POP) {
      const amp = smooth((t - T_SHAKE) / (T_POP - T_SHAKE));
      dx = Math.sin(t * 55) * 0.7 * amp; dy = Math.abs(Math.sin(t * 40)) * -0.8 * amp;
    } else {
      const u = clamp((t - T_POP) / 1.3);
      dx = 62 * u; dy = -110 * u + 160 * u * u; rot = 2.2 * u; al = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
    }
    if (al > 0) {
      ctx.globalAlpha = al; ctx.translate(50 + dx, 115 + dy); ctx.rotate(rot); ctx.translate(-50, -115);
      drawLid();
    }
    ctx.restore();
    drawSparks(t);
    drawHearts(t);
    drawText(t);
  }

  // ---------- chuyển pixel thành ký tự ----------
  const colorCache = new Map();
  const cssOf = (k, r, g, b) => { let c = colorCache.get(k); if (!c) { c = `rgb(${r},${g},${b})`; colorCache.set(k, c); } return c; };

  function draw(t) {
    renderScene(t);
    const img = ctx.getImageData(0, 0, cols, rows).data;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = '#000'; sctx.fillRect(0, 0, W, H);
    // lớp sáng mờ phía dưới
    sctx.imageSmoothingEnabled = true; sctx.globalAlpha = 0.35; sctx.globalCompositeOperation = 'lighter';
    sctx.drawImage(off, fx, 0, cols * cellW, rows * cellH);
    sctx.globalAlpha = 1; sctx.globalCompositeOperation = 'source-over';
    sctx.font = `${fs}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
    let last = -1;
    const n = RAMP.length;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = img[i], g = img[i + 1], b = img[i + 2];
        const m = Math.max(r, g, b);
        if (m < 14) continue;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const idx = Math.min(n - 1, (Math.pow(lum, 0.6) * n) | 0);
        if (!idx) continue;
        const sc = 1 + (Math.min(255 / m, 2.2) - 1) * 0.55;
        const rr = Math.min(255, r * sc) | 0, gg = Math.min(255, g * sc) | 0, bb = Math.min(255, b * sc) | 0;
        const key = ((rr >> 4) << 8) | ((gg >> 4) << 4) | (bb >> 4);
        if (key !== last) { sctx.fillStyle = cssOf(key, rr & 0xf0 | 8, gg & 0xf0 | 8, bb & 0xf0 | 8); last = key; }
        sctx.fillText(RAMP[idx], fx + (x + 0.5) * cellW, (y + 0.5) * cellH);
      }
    }
  }

  // ---------- vòng lặp & điều khiển ----------
  let t0 = performance.now(), lastFrame = 0;
  const replay = () => { t0 = performance.now(); };
  if (q.has('t')) t0 = performance.now() - (parseFloat(q.get('t')) || 0) * 1000;
  window.addEventListener('resize', resize);
  screen.addEventListener('click', replay);
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'r') { e.preventDefault(); replay(); }
  });
  resize();
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 1000 / FPS - 1) return;
    lastFrame = now;
    draw((now - t0) / 1000);
  }
  requestAnimationFrame(frame);
})();
