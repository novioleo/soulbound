/* ============================================================
   PIXEL ART, CANVAS RENDERER & BACKDROPS
   ============================================================ */

const dom = {};
let sprites = null;
let bgStars = [];
let bgSize = { w: 0, h: 0 };

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function spriteFromRows(rows, palette) {
  const width = rows[0].length;
  const height = rows.length;
  for (const row of rows) {
    if (row.length !== width) throw new Error('像素精灵行宽不一致');
  }
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const ch = rows[y][x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function initArt() {
  const humanPalette = {
    H: '#2b1b35', h: '#513652',
    S: '#f2c69b', s: '#c98f6f',
    E: '#1d1628',
    K: '#ffca6e', k: '#c37a43',
    C: '#d9784b', D: '#f2a360', c: '#9e4c3e',
    B: '#312a43', P: '#463d66', O: '#221c38'
  };

  const humanIdle = [
    '................',
    '.....HHHHHH.....',
    '....HHHHHHHH....',
    '....HHHhhHHH....',
    '....HSSSSSSH....',
    '....HSESSESH....',
    '....HSSSSSSH....',
    '.....SSSSSS.....',
    '.....KKKKKK.....',
    '....KKKKKKKK....',
    '...CCCCCCCCCC...',
    '...CDCCCCCCDC...',
    '...CCCCCCCCCC...',
    '..SCCCCCCCCCCS..',
    '..SCCCCCCCCCCS..',
    '...CCCCCCCCCC...',
    '...BBBBBBBBBB...',
    '...CCCCCCCCCC...',
    '....PP....PP....',
    '....PP....PP....',
    '....PP....PP....',
    '....PP....PP....',
    '...OOOO..OOOO...',
    '...OOOO..OOOO...'
  ];
  const humanDormant = humanIdle.slice();
  humanDormant[5] = '....HSSSSSSH....';
  const humanWalk = humanIdle.slice();
  humanWalk[18] = '...PP.....PP....';
  humanWalk[19] = '...PP.....PP....';
  humanWalk[20] = '...PP.....PP....';
  humanWalk[21] = '...PP.....PP....';
  humanWalk[22] = '..OOOO...OOOO...';
  humanWalk[23] = '..OOOO...OOOO...';

  const soulColors = {
    outline: '#15596b', main: '#63f1e4', bright: '#cefffb', eye: '#062d39', pale: '#2bb7c6'
  };
  const soulFrames = [];
  for (let frame = 0; frame < 4; frame += 1) {
    const canvas = makeCanvas(16, 18);
    const g = canvas.getContext('2d');
    const sway = [0, 1, 0, -1][frame];
    const R = (x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    // Outside silhouette
    R(7, 0, 2, 2, soulColors.outline);
    R(6, 2, 4, 2, soulColors.outline);
    R(5, 4, 6, 2, soulColors.outline);
    R(4, 6, 8, 3, soulColors.outline);
    R(5, 9, 6, 2, soulColors.outline);
    R(2 + sway, 7, 2, 2, soulColors.outline);
    R(12 - sway, 7, 2, 2, soulColors.outline);
    R(6 + sway, 11, 4, 2, soulColors.outline);
    R(7 + sway, 13, 3, 2, soulColors.outline);
    R(7 + sway, 15, 2, 2, soulColors.outline);

    // Bright body
    R(7, 1, 2, 1, soulColors.main);
    R(6, 2, 4, 2, soulColors.main);
    R(5, 4, 6, 3, soulColors.main);
    R(4, 6, 8, 3, soulColors.main);
    R(5, 9, 6, 2, soulColors.main);
    R(3 + sway, 7, 1, 1, soulColors.pale);
    R(12 - sway, 7, 1, 1, soulColors.pale);
    R(7 + sway, 11, 3, 1, soulColors.main);
    R(8 + sway, 12, 2, 2, soulColors.main);
    R(8 + sway, 14, 1, 2, soulColors.main);

    // Highlights
    R(5, 4, 2, 2, soulColors.bright);
    R(4, 6, 1, 2, soulColors.bright);
    R(6, 2, 1, 1, soulColors.bright);
    R(8 + sway, 12, 1, 1, soulColors.bright);

    // Eyes
    R(6, 6, 1, 2, soulColors.eye);
    R(10, 6, 1, 2, soulColors.eye);

    soulFrames.push(canvas);
  }

  sprites = {
    human: {
      idle: spriteFromRows(humanIdle, humanPalette),
      walk: spriteFromRows(humanWalk, humanPalette),
      dormant: spriteFromRows(humanDormant, humanPalette)
    },
    soul: soulFrames
  };
}

function resizeGameCanvas() {
  if (!dom.gameCanvas || !state.room) return;
  dom.gameCanvas.width = state.room.w * T;
  dom.gameCanvas.height = state.room.h * T;
  const ctx = dom.gameCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
}

/* ------------------------------------------------------------
   Backdrop star field
   ------------------------------------------------------------ */

function resizeBackdrop() {
  if (!dom.bgCanvas) return;
  const w = Math.max(160, Math.ceil(window.innerWidth / 4));
  const h = Math.max(120, Math.ceil(window.innerHeight / 4));
  bgSize = { w, h };
  dom.bgCanvas.width = w;
  dom.bgCanvas.height = h;
  const rng = mulberry32(0x50f1b0 + w * 13 + h * 7);
  bgStars = [];
  const count = Math.floor((w * h) / 620);
  for (let i = 0; i < count; i += 1) {
    bgStars.push({
      x: rng() * w,
      y: rng() * h,
      phase: rng() * TAU,
      speed: 0.35 + rng() * 1.1,
      size: rng() > 0.86 ? 2 : 1,
      color: rng() > 0.72 ? '#ffd58c' : rng() > 0.5 ? '#79f0e6' : '#a997ec',
      alpha: 0.2 + rng() * 0.45,
      drift: (rng() - 0.5) * 0.06
    });
  }
}

function drawBackdrop(clock) {
  if (!dom.bgCanvas) return;
  const ctx = dom.bgCanvas.getContext('2d');
  const { w, h } = bgSize;
  if (!w || !h) return;
  ctx.clearRect(0, 0, w, h);
  for (const star of bgStars) {
    const y = ((star.y - clock * star.speed * 0.25) % h + h) % h;
    const x = ((star.x + clock * star.drift) % w + w) % w;
    const twinkle = 0.55 + 0.45 * Math.sin(clock * star.speed + star.phase);
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.color;
    ctx.fillRect(Math.round(x), Math.round(y), star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------
   Small drawing helpers
   ------------------------------------------------------------ */

function fillPx(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelDiamond(ctx, cx, cy, radius, color) {
  ctx.beginPath();
  ctx.moveTo(Math.round(cx), Math.round(cy - radius));
  ctx.lineTo(Math.round(cx + radius), Math.round(cy));
  ctx.lineTo(Math.round(cx), Math.round(cy + radius));
  ctx.lineTo(Math.round(cx - radius), Math.round(cy));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawFocusRing(ctx, cx, cy, radius, color, clock) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.72 + 0.2 * Math.sin(clock * 5);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -clock * 12;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------
   Environment drawing
   ------------------------------------------------------------ */

function drawRoomBackground(ctx, room, clock) {
  const w = room.w * T;
  const h = room.h * T;
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#191534');
  gradient.addColorStop(0.55, '#0f0c24');
  gradient.addColorStop(1, '#090818');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // Distant masonry rhythm:
  ctx.strokeStyle = 'rgba(151, 134, 205, 0.045)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += T * 2) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
    for (let x = (Math.floor(y / (T * 2)) % 2) * T; x < w; x += T * 2) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y + 0.5);
      ctx.lineTo(x + 0.5, y + T * 2 + 0.5);
      ctx.stroke();
    }
  }

  // Soft pools of ambient light, tinted by which form is active.
  const center = bodyCenter();
  const accent = state.control === 'soul' ? '99, 241, 228' : '255, 180, 94';
  const light = ctx.createRadialGradient(
    center.x * T, center.y * T, T * 0.8,
    center.x * T, center.y * T, T * 6.5
  );
  light.addColorStop(0, `rgba(${accent}, 0.07)`);
  light.addColorStop(1, `rgba(${accent}, 0)`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
}

function drawDust(ctx, room, clock) {
  for (const mote of state.dust) {
    const x = (((mote.x + clock * mote.drift * 0.1) % room.w) + room.w) % room.w;
    const y = (((mote.y - clock * mote.rise * 0.16) % room.h) + room.h) % room.h;
    const alpha = 0.06 + 0.13 * (0.5 + 0.5 * Math.sin(clock * 0.8 + mote.phase));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = mote.color;
    ctx.fillRect(Math.round(x * T), Math.round(y * T), mote.size, mote.size);
  }
  ctx.globalAlpha = 1;
}

function drawWalls(ctx, room) {
  const rows = room.rows;
  for (let y = 0; y < room.h; y += 1) {
    for (let x = 0; x < room.w; x += 1) {
      if (rows[y][x] !== '#') continue;
      const px = x * T;
      const py = y * T;
      const h1 = hash2(x * 7 + 11, y * 13 + 5);
      ctx.fillStyle = h1 > 0.5 ? '#251f42' : '#231c3e';
      ctx.fillRect(px, py, T, T);
      ctx.fillStyle = 'rgba(7, 6, 19, 0.26)';
      ctx.fillRect(px, py + 11, T, 1);
      const seam = Math.floor(h1 * 16) + 3;
      ctx.fillRect(px + seam, py + 1, 1, 10);
      ctx.fillRect(px + ((seam + 9) % T), py + 12, 1, 12);
      ctx.fillStyle = 'rgba(129, 111, 187, 0.08)';
      ctx.fillRect(px + 2, py + 2, Math.max(2, seam - 3), 1);

      const aboveSolid = y > 0 && rows[y - 1][x] === '#';
      const belowSolid = y < room.h - 1 && rows[y + 1][x] === '#';
      if (!aboveSolid) {
        ctx.fillStyle = '#65568f';
        ctx.fillRect(px, py, T, 2);
        ctx.fillStyle = '#a092ca';
        ctx.fillRect(px, py, T, 1);
      } else {
        ctx.fillStyle = 'rgba(153, 136, 210, 0.08)';
        ctx.fillRect(px, py, T, 1);
      }
      if (!belowSolid) {
        ctx.fillStyle = '#0e0b1d';
        ctx.fillRect(px, py + T - 2, T, 2);
      }
      if (x === 0 || rows[y][x - 1] !== '#') {
        ctx.fillStyle = 'rgba(160, 144, 213, 0.18)';
        ctx.fillRect(px, py + 2, 1, T - 4);
      }
      if (!aboveSolid && h1 > 0.76) {
        ctx.fillStyle = h1 > 0.9 ? 'rgba(255, 208, 129, 0.35)' : 'rgba(110, 232, 222, 0.28)';
        ctx.fillRect(px + 4 + Math.floor(h1 * 12), py - 2, 1, 2);
      }
    }
  }
}

function drawExit(ctx, exit, clock, locked = false) {
  const cx = (exit.x + 0.5) * T;
  const bottom = (exit.y + 1) * T;
  const pulse = 0.5 + 0.5 * Math.sin(clock * 2.6 + exit.x * 0.7);
  const glow = ctx.createRadialGradient(cx, bottom - 14, 1, cx, bottom - 14, 32 + pulse * 5);
  if (locked) {
    glow.addColorStop(0, 'rgba(146, 134, 205, 0.22)');
    glow.addColorStop(0.45, 'rgba(110, 98, 173, 0.08)');
    glow.addColorStop(1, 'rgba(110, 98, 173, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 226, 164, 0.48)');
    glow.addColorStop(0.45, 'rgba(255, 180, 94, 0.16)');
    glow.addColorStop(1, 'rgba(255, 180, 94, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 42, bottom - 54, 84, 74);

  // Doorway silhouette
  ctx.fillStyle = '#0c0a1d';
  ctx.fillRect(cx - 8, bottom - 28, 16, 24);
  ctx.fillStyle = locked ? '#29233f' : '#2c2144';
  ctx.fillRect(cx - 11, bottom - 30, 22, 3);
  ctx.fillRect(cx - 9, bottom - 33, 18, 3);
  ctx.fillRect(cx - 7, bottom - 37, 14, 4);
  ctx.fillStyle = locked ? '#665a8b' : '#8d78ba';
  ctx.fillRect(cx - 8, bottom - 33, 16, 1);
  ctx.fillStyle = locked ? '#746489' : '#b28b5d';
  ctx.fillRect(cx - 10, bottom - 27, 2, 23);
  ctx.fillRect(cx + 8, bottom - 27, 2, 23);

  // The glow you walk into (or the sealed dark of a locked door).
  const inner = ctx.createLinearGradient(0, bottom - 28, 0, bottom);
  if (locked) {
    inner.addColorStop(0, '#69628f');
    inner.addColorStop(0.45, '#3d3a63');
    inner.addColorStop(1, '#1c1b38');
  } else {
    inner.addColorStop(0, '#fff0c4');
    inner.addColorStop(0.38, '#ffc06f');
    inner.addColorStop(1, '#9d4c46');
  }
  ctx.save();
  ctx.globalAlpha = locked ? 0.82 : 0.72 + pulse * 0.25;
  ctx.fillStyle = inner;
  ctx.fillRect(cx - 5, bottom - 26, 10, 23);
  ctx.fillStyle = locked ? 'rgba(185, 177, 227, 0.32)' : 'rgba(255, 246, 214, 0.8)';
  ctx.fillRect(cx - 3, bottom - 23, 2, 15);
  ctx.restore();
  ctx.fillStyle = locked ? '#5b527c' : '#ffdf9d';
  ctx.fillRect(cx - 7, bottom - 2, 14, 2);

  if (locked) {
    // A heavy little coin-lock hanging in the doorway.
    ctx.fillStyle = '#7f82ae';
    ctx.fillRect(cx - 4, bottom - 20, 2, 5);
    ctx.fillRect(cx + 2, bottom - 20, 2, 5);
    ctx.fillRect(cx - 3, bottom - 22, 6, 2);
    ctx.fillStyle = '#17152d';
    ctx.fillRect(cx - 6, bottom - 16, 12, 10);
    ctx.fillStyle = '#f0bd56';
    ctx.fillRect(cx - 5, bottom - 15, 10, 8);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(cx - 4, bottom - 14, 4, 2);
    ctx.fillStyle = '#845428';
    ctx.fillRect(cx - 1, bottom - 12, 2, 4);
    ctx.fillRect(cx - 2, bottom - 10, 4, 1);
    return;
  }

  for (let i = 0; i < 4; i += 1) {
    const sx = cx + Math.sin(clock * 1.8 + i * 1.7 + exit.x) * (5 + i);
    const sy = bottom - 5 - ((clock * (8 + i * 2) + i * 7) % 24);
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(clock * 3 + i);
    ctx.fillStyle = '#ffe3a8';
    ctx.fillRect(Math.round(sx), Math.round(sy), i % 2 ? 2 : 1, 1);
  }
  ctx.globalAlpha = 1;
}

function drawCoins(ctx, room, clock) {
  for (const coin of room.coins) {
    if (coin.collected) continue;
    const cx = Math.round((coin.x + 0.5) * T);
    const cy = Math.round((coin.y + 0.5) * T + Math.sin(clock * 2.5 + coin.x * 1.3 + coin.y * 0.7) * 2.2);
    const pulse = 0.5 + 0.5 * Math.sin(clock * 3.2 + coin.x * 0.8);
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 20);
    glow.addColorStop(0, `rgba(255, 214, 108, ${0.22 + pulse * 0.12})`);
    glow.addColorStop(1, 'rgba(255, 214, 108, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 22, cy - 22, 44, 44);

    // Coin silhouette, rim, face and shine.
    ctx.fillStyle = '#6e4428';
    ctx.beginPath();
    ctx.arc(cx, cy, 7.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffc957';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, 4.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff8d1';
    ctx.fillRect(cx - 3, cy - 4, 2, 4);
    ctx.fillRect(cx - 4, cy - 2, 1, 2);
    drawPixelDiamond(ctx, cx + 1, cy + 1, 2, '#b8762f');

    // A little cross-shaped sparkle that breathes with the pulse.
    if (pulse > 0.52) {
      ctx.fillStyle = 'rgba(255, 247, 205, 0.9)';
      ctx.fillRect(cx + 9, cy - 10, 1, 4);
      ctx.fillRect(cx + 7, cy - 8, 5, 1);
      ctx.fillStyle = 'rgba(255, 227, 136, 0.65)';
      ctx.fillRect(cx - 11, cy + 6, 1, 3);
      ctx.fillRect(cx - 12, cy + 7, 3, 1);
    }
  }
}

function drawPortal(ctx, portal, clock) {
  const cx = (portal.x + 0.5) * T;
  const cy = (portal.y + 0.5) * T;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 31);
  glow.addColorStop(0, 'rgba(190, 162, 255, 0.42)');
  glow.addColorStop(0.5, 'rgba(129, 100, 255, 0.14)');
  glow.addColorStop(1, 'rgba(129, 100, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 42, cy - 44, 84, 84);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0d0b20';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 17, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6c58b2';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#b6a0ff';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.rotate(clock * 1.6 + portal.x * 0.2);
  ctx.strokeStyle = 'rgba(186, 245, 255, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.5, 11, 0, 0.25, 2.3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(202, 175, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.5, 11, 0, Math.PI + 0.25, Math.PI + 2.3);
  ctx.stroke();
  ctx.restore();

  // Direction chevrons above the portal.
  const dir = portal.to === 1 ? -1 : 1;
  for (let i = 0; i < 2; i += 1) {
    const alpha = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(clock * 4 - i * 1.2));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#d8c6ff';
    const y = cy - 23 - i * 4 - Math.sin(clock * 2.4 + i) * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 3, y - 3);
    ctx.lineTo(cx + dir * 6, y);
    ctx.lineTo(cx + dir * 3, y + 3);
    ctx.strokeStyle = '#d8c6ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawBridges(ctx, room) {
  for (const bridge of room.bridges) {
    const visible = clamp(bridge.vis, 0, 1);
    if (visible <= 0.01) continue;
    const px = bridge.x * T;
    const py = bridge.y * T;
    const totalW = bridge.w * T;
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py - 1, Math.ceil(totalW * visible) + 1, T + 2);
    ctx.clip();
    ctx.fillStyle = '#332132';
    ctx.fillRect(px, py + 2, totalW, T - 2);
    ctx.fillStyle = '#9e684b';
    ctx.fillRect(px, py, totalW, 5);
    ctx.fillStyle = '#d19a65';
    ctx.fillRect(px, py, totalW, 1);
    ctx.fillStyle = '#4e2f30';
    ctx.fillRect(px, py + T - 4, totalW, 4);
    for (let x = px; x < px + totalW; x += 8) {
      ctx.fillStyle = 'rgba(20, 12, 24, 0.42)';
      ctx.fillRect(x, py + 2, 1, T - 5);
    }
    for (let x = px + 4; x < px + totalW; x += 16) {
      ctx.fillStyle = '#e7bd8e';
      ctx.fillRect(x, py + 4, 1, 1);
    }
    if (bridge.latch) {
      ctx.fillStyle = 'rgba(103, 248, 234, 0.7)';
      ctx.fillRect(px + totalW / 2 - 8, py + 7, 16, 1);
      drawPixelDiamond(ctx, px + totalW / 2, py + 12, 3, '#8dfff4');
    }
    ctx.restore();
  }
}

function drawPlates(ctx, room) {
  for (const plate of room.plates) {
    const px = plate.x * T;
    const py = plate.y * T;
    const pressed = bodyOnPlate(plate);
    ctx.fillStyle = '#312338';
    ctx.fillRect(px + 2, py + 1, T - 4, 6);
    ctx.fillStyle = pressed ? '#ffd188' : '#b4744e';
    ctx.fillRect(px + 4, py + (pressed ? 3 : 1), T - 8, 3);
    ctx.fillStyle = pressed ? '#a55c38' : '#e7b37c';
    ctx.fillRect(px + 4, py + (pressed ? 3 : 1), T - 8, 1);
    ctx.fillStyle = '#241a2c';
    ctx.fillRect(px + 8, py + 4, T - 16, 1);
    if (pressed) {
      ctx.globalAlpha = 0.3 + 0.15 * Math.sin(state.clock * 5 + plate.x);
      ctx.fillStyle = '#ffd188';
      ctx.fillRect(px + 1, py, T - 2, 1);
      ctx.globalAlpha = 1;
    }
  }
}

function drawGates(ctx, room, clock) {
  for (const gate of room.gates) {
    const px = gate.x * T;
    const py = gate.y * T;
    const anim = clamp(gate.anim, 0, 1);
    const isBody = gate.kind === 'body';
    // Sockets in the floor
    ctx.fillStyle = isBody ? '#7b5848' : '#246377';
    ctx.fillRect(px + 1, py + T - 3, 4, 3);
    ctx.fillRect(px + T - 5, py + T - 3, 4, 3);
    if (anim >= 0.995) {
      ctx.fillStyle = isBody ? 'rgba(255, 202, 121, 0.2)' : 'rgba(104, 240, 230, 0.18)';
      ctx.fillRect(px + 5, py + T - 3, T - 10, 1);
      continue;
    }
    const shift = easeInOut(anim) * T;
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, T, T);
    ctx.clip();
    ctx.translate(0, -shift);
    ctx.fillStyle = isBody ? '#312338' : '#0e2133';
    ctx.fillRect(px + 4, py + 1, T - 8, T - 2);
    ctx.fillStyle = isBody ? '#9d684c' : '#196c80';
    ctx.fillRect(px + 6, py + 3, T - 12, T - 5);
    ctx.fillStyle = isBody ? '#e8b372' : '#56d8d7';
    ctx.fillRect(px + 6, py + 3, T - 12, 2);
    for (const bar of [8, 12, 16]) {
      ctx.fillStyle = isBody ? '#4a3039' : '#0c374a';
      ctx.fillRect(px + bar, py + 5, 2, T - 9);
      ctx.fillStyle = isBody ? '#ffd18a' : '#c1fffa';
      ctx.fillRect(px + bar, py + 6, 1, T - 11);
    }
    // a little lock rune in the middle
    drawPixelDiamond(ctx, px + 12.5, py + 11, 4, isBody ? '#fff0be' : '#d2fffb');
    drawPixelDiamond(ctx, px + 12.5, py + 11, 2, isBody ? '#a3603d' : '#1d7586');
    ctx.restore();
  }
}

function drawLevers(ctx, room, clock) {
  const target = state.target && state.target.kind === 'lever' ? state.target.obj : null;
  for (const lever of room.levers) {
    const cx = (lever.x + 0.5) * T;
    const floorY = (lever.y + 1) * T;
    const dead = lever.mode === 'oneshot' && lever.state;
    const isTarget = target === lever;
    if (isTarget) drawFocusRing(ctx, cx, floorY - 12, 17, '#ffd38e', clock);

    ctx.fillStyle = '#111022';
    ctx.fillRect(cx - 9, floorY - 5, 18, 5);
    ctx.fillStyle = '#7c5545';
    ctx.fillRect(cx - 7, floorY - 6, 14, 2);
    ctx.fillStyle = '#d39159';
    ctx.fillRect(cx - 5, floorY - 7, 10, 1);
    ctx.save();
    ctx.translate(cx, floorY - 6);
    ctx.rotate(lever.state ? 0.55 : -0.55);
    ctx.fillStyle = dead ? '#5e566a' : '#f2ad69';
    ctx.fillRect(-1.5, -16, 3, 17);
    ctx.fillStyle = dead ? '#8b8299' : '#ffe4a9';
    ctx.fillRect(-3, -19, 6, 5);
    ctx.fillStyle = dead ? '#4e4858' : '#b96b42';
    ctx.fillRect(-3, -16, 6, 1);
    ctx.restore();
    if (isTarget) {
      ctx.globalAlpha = 0.45 + 0.25 * Math.sin(clock * 4);
      ctx.fillStyle = '#ffd28b';
      ctx.fillRect(cx - 2, floorY - 33, 4, 1);
      ctx.fillRect(cx - 2, floorY - 36, 4, 1);
      ctx.globalAlpha = 1;
    }
  }
}

function drawSoulSwitches(ctx, room, clock) {
  const target = state.target && state.target.kind === 'soul' ? state.target.obj : null;
  for (const sw of room.soulSwitches) {
    const unavailable = isSoulSwitchDead(sw);
    const lit = !!sw.orderGroup && !!sw.state;
    const dead = unavailable && !lit;
    const cx = (sw.x + 0.5) * T;
    const cy = (sw.y + 0.5) * T + Math.sin(clock * 2.3 + sw.x * 0.9) * 1.3;
    if (!dead) {
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
      if (lit) {
        glow.addColorStop(0, 'rgba(255, 222, 138, 0.38)');
        glow.addColorStop(1, 'rgba(255, 210, 111, 0)');
      } else {
        glow.addColorStop(0, sw.state ? 'rgba(147, 255, 246, 0.32)' : 'rgba(99, 241, 228, 0.22)');
        glow.addColorStop(1, 'rgba(99, 241, 228, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 25, cy - 25, 50, 50);
    }
    if (target === sw) drawFocusRing(ctx, cx, cy, 16, '#8dfff4', clock);
    drawPixelDiamond(ctx, cx, cy, 10, dead ? '#29253d' : lit ? '#7f5d28' : '#15586b');
    drawPixelDiamond(ctx, cx, cy, 7, dead ? '#1c1930' : lit ? '#ffd36e' : '#63f1e4');
    drawPixelDiamond(ctx, cx, cy, 3.5, dead ? '#2b263f' : lit ? '#fff5cd' : sw.state ? '#e8fffd' : '#b5fffa');
    ctx.strokeStyle = dead ? '#443c61' : lit ? '#ffeab1' : '#b9fffa';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(cx - 14), Math.round(cy - 10), 4, 1);
    ctx.strokeRect(Math.round(cx + 10), Math.round(cy + 9), 4, 1);
    if (dead) {
      ctx.strokeStyle = 'rgba(170, 156, 192, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 9);
      ctx.lineTo(cx + 9, cy - 9);
      ctx.stroke();
    } else {
      for (let i = 0; i < 2; i += 1) {
        const a = clock * (1.4 + i * 0.2) + sw.x * 0.6 + i * Math.PI;
        const sx = cx + Math.cos(a) * 13;
        const sy = cy + Math.sin(a) * 11;
        ctx.fillStyle = i ? '#d9fffc' : '#62d8df';
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    }
    if (sw.orderGroup && Number.isFinite(sw.order)) {
      const pipCount = Math.max(1, sw.order);
      const startX = cx - (pipCount * 5 - 2) / 2;
      for (let i = 0; i < pipCount; i += 1) {
        ctx.fillStyle = lit ? '#ffd77d' : dead ? '#554a71' : '#bafff9';
        ctx.fillRect(Math.round(startX + i * 5), Math.round(cy - 20), 3, 3);
      }
    }
  }
}

function drawLifts(ctx, room, clock) {
  for (const lift of room.lifts) {
    const px = lift.x * T;
    const py = lift.y * T;
    const pw = lift.w * T;
    const topRail = Math.min(lift.upY, lift.downY) * T;
    const bottomRail = (Math.max(lift.upY, lift.downY) + 1) * T;
    // Rails behind the slab.
    ctx.fillStyle = 'rgba(130, 121, 177, 0.18)';
    ctx.fillRect(px + 5, topRail, 1, bottomRail - topRail);
    ctx.fillRect(px + pw - 6, topRail, 1, bottomRail - topRail);
    for (let y = topRail + 7; y < bottomRail; y += 13) {
      ctx.fillStyle = 'rgba(180, 167, 224, 0.2)';
      ctx.fillRect(px + 3, y, 5, 1);
      ctx.fillRect(px + pw - 8, y, 5, 1);
    }
    const lx = Math.round(px);
    const ly = Math.round(py);
    ctx.fillStyle = '#0d0b1d';
    ctx.fillRect(lx - 2, ly - 2, pw + 4, T + 4);
    ctx.fillStyle = '#3d4562';
    ctx.fillRect(lx, ly, pw, T);
    ctx.fillStyle = '#aab5d1';
    ctx.fillRect(lx, ly, pw, 3);
    ctx.fillStyle = '#dfe8fb';
    ctx.fillRect(lx + 2, ly, pw - 4, 1);
    ctx.fillStyle = '#242740';
    ctx.fillRect(lx, ly + T - 5, pw, 5);
    ctx.fillStyle = '#4d5777';
    ctx.fillRect(lx + 4, ly + 6, pw - 8, 1);
    for (const rx of [lx + 5, lx + pw - 8]) {
      ctx.fillStyle = '#f2c276';
      ctx.fillRect(rx, ly + 5, 3, 3);
      ctx.fillStyle = '#9b6845';
      ctx.fillRect(rx + 1, ly + 6, 1, 1);
    }
    const middle = lx + pw / 2;
    drawPixelDiamond(ctx, middle, ly + T / 2 + 1, 6, lift.moving ? '#b7fffa' : '#66d5d5');
    drawPixelDiamond(ctx, middle, ly + T / 2 + 1, 3, '#1c4057');
    ctx.fillStyle = 'rgba(255, 212, 137, 0.8)';
    ctx.fillRect(lx + 12, ly + T - 9, 4, 1);
    ctx.fillRect(lx + pw - 16, ly + T - 9, 4, 1);
  }
}

function drawElevators(ctx, room, clock) {
  for (const elevator of room.elevators) {
    const px = elevator.x * T;
    const pw = elevator.w * T;
    const py = elevator.y * T;
    const topRail = elevator.stops[0] * T;
    const bottomRail = (elevator.stops[elevator.stops.length - 1] + 1) * T;

    // Rails, rungs and floor pips for every stop.
    ctx.fillStyle = 'rgba(112, 190, 214, 0.2)';
    ctx.fillRect(px + 4, topRail, 1, bottomRail - topRail);
    ctx.fillRect(px + pw - 5, topRail, 1, bottomRail - topRail);
    for (let y = topRail + 6; y < bottomRail; y += 10) {
      ctx.fillStyle = 'rgba(158, 223, 237, 0.2)';
      ctx.fillRect(px + 2, y, 5, 1);
      ctx.fillRect(px + pw - 7, y, 5, 1);
    }
    const activeStop = elevator.moving ? elevator.targetIndex : elevator.index;
    elevator.stops.forEach((stop, index) => {
      const lit = index === activeStop;
      ctx.fillStyle = lit ? '#ffdc85' : '#393354';
      ctx.fillRect(px - 4, stop * T + T - 6, 3, 4);
      ctx.fillRect(px + pw + 1, stop * T + T - 6, 3, 4);
      if (lit) {
        ctx.fillStyle = 'rgba(255, 220, 133, 0.3)';
        ctx.fillRect(px - 5, stop * T + T - 7, 5, 1);
        ctx.fillRect(px + pw, stop * T + T - 7, 5, 1);
      }
    });

    const lx = Math.round(px);
    const ly = Math.round(py);
    ctx.fillStyle = '#0a0c1c';
    ctx.fillRect(lx - 2, ly - 2, pw + 4, T + 4);
    ctx.fillStyle = '#32405c';
    ctx.fillRect(lx, ly, pw, T);
    ctx.fillStyle = '#a4bdd8';
    ctx.fillRect(lx, ly, pw, 3);
    ctx.fillStyle = '#e0f2ff';
    ctx.fillRect(lx + 2, ly, pw - 4, 1);
    ctx.fillStyle = '#1d2b43';
    ctx.fillRect(lx, ly + T - 6, pw, 6);
    ctx.fillStyle = '#497293';
    ctx.fillRect(lx + 4, ly + 6, pw - 8, 1);
    for (const rx of [lx + 5, lx + pw - 8]) {
      ctx.fillStyle = '#6bdac7';
      ctx.fillRect(rx, ly + 5, 3, 3);
      ctx.fillStyle = '#d2fffa';
      ctx.fillRect(rx + 1, ly + 6, 1, 1);
    }
    // Little floor lights across the cab face.
    const lampCount = elevator.stops.length;
    const lampStart = lx + pw / 2 - (lampCount * 5 - 2) / 2;
    for (let i = 0; i < lampCount; i += 1) {
      ctx.fillStyle = i === activeStop ? '#ffe08f' : '#233955';
      ctx.fillRect(Math.round(lampStart + i * 5), ly + T - 12, 3, 2);
    }
    const middle = lx + pw / 2;
    drawPixelDiamond(ctx, middle, ly + T / 2, 6, elevator.moving ? '#e6fffd' : '#5edbd7');
    drawPixelDiamond(ctx, middle, ly + T / 2, 3, '#143a55');
  }
}

const WARP_PALETTES = {
  A: { ring: '#bfa4ff', bright: '#78fff2', core: '#2b2c6a' },
  B: { ring: '#ffd28a', bright: '#ff9c82', core: '#633425' },
  C: { ring: '#8df8ff', bright: '#dcfffb', core: '#1e5264' }
};

function drawWarps(ctx, room, clock) {
  for (const warp of room.warps) {
    const palette = WARP_PALETTES[warp.pair] || WARP_PALETTES.A;
    const cx = (warp.x + 0.5) * T;
    const cy = (warp.y + 0.5) * T + Math.sin(clock * 2.1 + warp.x * 0.8) * 1.3;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 25);
    glow.addColorStop(0, warp.pair === 'B' ? 'rgba(255, 195, 123, 0.3)' : 'rgba(179, 157, 255, 0.32)');
    glow.addColorStop(0.5, 'rgba(125, 241, 230, 0.1)');
    glow.addColorStop(1, 'rgba(125, 241, 230, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 27, cy - 27, 54, 54);
    drawPixelDiamond(ctx, cx, cy, 11, palette.core);
    drawPixelDiamond(ctx, cx, cy, 8, palette.ring);
    drawPixelDiamond(ctx, cx, cy, 4.5, palette.bright);
    drawPixelDiamond(ctx, cx, cy, 2, '#0b0b1c');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(clock * 1.7 + warp.x * 0.5);
    for (let i = 0; i < 3; i += 1) {
      const angle = i * (TAU / 3);
      ctx.fillStyle = i === 0 ? palette.bright : palette.ring;
      ctx.fillRect(Math.round(Math.cos(angle) * 14) - 1, Math.round(Math.sin(angle) * 14) - 1, 3, 3);
    }
    ctx.restore();
  }
}

function drawNestGate(ctx, x, y, clock, returning) {
  const cx = (x + 0.5) * T;
  const cy = (y + 0.5) * T;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  glow.addColorStop(0, returning ? 'rgba(255, 214, 145, 0.28)' : 'rgba(189, 151, 255, 0.34)');
  glow.addColorStop(0.5, 'rgba(119, 238, 234, 0.09)');
  glow.addColorStop(1, 'rgba(119, 238, 234, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 32, cy - 32, 64, 64);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0d0b22';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 16, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = returning ? '#ffd07e' : '#c4a4ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = returning ? '#b8fff5' : '#8afff0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.2, 10.5, 0, clock * 1.6, clock * 1.6 + 3.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.2, 10.5, 0, clock * 1.6 + Math.PI, clock * 1.6 + Math.PI + 3.1);
  ctx.stroke();
  if (returning) {
    ctx.fillStyle = '#fff0b4';
    ctx.fillRect(2, -1, 5, 1);
    ctx.fillRect(2, -3, 1, 5);
    ctx.fillRect(3, -2, 1, 3);
  } else {
    // a little nested frame inside the frame
    ctx.strokeStyle = '#ffe4a2';
    ctx.lineWidth = 1;
    ctx.strokeRect(-3.5, -4.5, 7, 8);
    ctx.fillStyle = '#d6bdff';
    ctx.fillRect(-1, -1, 2, 2);
  }
  ctx.restore();
}

function drawNestMarkers(ctx, room, clock) {
  for (const entrance of room.nestEntrances) drawNestGate(ctx, entrance.x, entrance.y, clock, false);
  for (const exit of room.nestExits) drawNestGate(ctx, exit.x, exit.y, clock, true);
}

function drawNestedFrame(ctx, room, clock) {
  if (!state.roomStack.length) return;
  const w = room.w * T;
  const h = room.h * T;
  ctx.save();
  ctx.strokeStyle = 'rgba(209, 169, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.lineDashOffset = -clock * 7;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 213, 135, 0.42)';
  ctx.lineWidth = 1;
  const corner = 15;
  for (const [x, y, dx, dy] of [
    [8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * corner, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * corner);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------
   Player & spirit drawing
   ------------------------------------------------------------ */

function drawBody(ctx) {
  if (!state.body) return;
  let sprite = sprites.human.idle;
  if (state.control === 'soul') sprite = sprites.human.dormant;
  else if (state.body.moving) sprite = Math.floor(state.body.walkClock) % 2 ? sprites.human.walk : sprites.human.idle;
  const sx = Math.round(state.body.x * T);
  const sy = Math.round(state.body.y * T);

  // Grounding shadow.
  if (state.body.onGround) {
    ctx.fillStyle = 'rgba(3, 3, 14, 0.3)';
    ctx.fillRect(sx - 9, sy - 2, 18, 2);
  }

  ctx.save();
  ctx.translate(sx, sy);
  if (state.body.facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(sprite, -8, -24);
  ctx.restore();

  if (state.control === 'soul') {
    const z = (state.clock * 0.8) % 1;
    ctx.globalAlpha = 0.55 * (1 - z);
    ctx.fillStyle = '#b5fffa';
    ctx.fillRect(sx + 8, sy - 29 - Math.floor(z * 8), 5, 1);
    ctx.fillRect(sx + 10, sy - 30 - Math.floor(z * 8), 1, 2);
    ctx.fillRect(sx + 10, sy - 33 - Math.floor(z * 8), 4, 1);
    ctx.globalAlpha = 1;
  }
}

function drawSoul(ctx, soul) {
  if (!soul) return;
  const sx = Math.round(soul.x * T);
  const sy = Math.round(soul.y * T);
  const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 33);
  glow.addColorStop(0, 'rgba(118, 252, 241, 0.4)');
  glow.addColorStop(0.45, 'rgba(99, 241, 228, 0.12)');
  glow.addColorStop(1, 'rgba(99, 241, 228, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 36, sy - 36, 72, 72);
  const frame = Math.floor(state.clock * 5.5) % 4;
  const bob = Math.sin(state.clock * 2.6) * 1.5;
  ctx.drawImage(sprites.soul[frame], sx - 8, Math.round(sy - 9 + bob));
}

function drawRange(ctx, room, clock) {
  if (state.control !== 'soul' || !state.soul) return;
  const center = bodyCenter();
  const cx = center.x * T;
  const cy = center.y * T;
  const radius = RANGE * T;
  const out = isSoulOutOfRange();
  const color = out ? '255, 122, 152' : '99, 241, 228';

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fillStyle = `rgba(${color}, 0.035)`;
  ctx.fill();
  ctx.strokeStyle = `rgba(${color}, ${out ? 0.55 : 0.38})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.lineDashOffset = -clock * 12;
  ctx.stroke();
  ctx.setLineDash([2, 9]);
  ctx.strokeStyle = `rgba(${color}, 0.18)`;
  ctx.lineWidth = 1;
  ctx.lineDashOffset = clock * 6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 5, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tether between the body's heart and the soul.
  const sx = state.soul.x * T;
  const sy = state.soul.y * T;
  ctx.strokeStyle = `rgba(${color}, 0.28)`;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 6]);
  ctx.lineDashOffset = -clock * 14;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(${color}, 0.38)`;
  ctx.fillRect(sx - 1, sy - 1, 2, 2);
  ctx.restore();
}

function drawTargetLink(ctx, target, clock) {
  if (!target) return;
  const obj = target.obj;
  if (obj.parentGate) return;
  const source = target.kind === 'lever'
    ? { x: obj.x + 0.5, y: obj.y + 0.5 }
    : { x: obj.x + 0.5, y: obj.y + 0.5 };
  const endpoint = switchTargetPoint(target.kind, obj);
  if (!endpoint) return;
  const color = target.kind === 'lever' ? '255, 206, 132' : '129, 255, 243';
  const sx = source.x * T;
  const sy = source.y * T;
  const ex = endpoint.x * T;
  const ey = endpoint.y * T;
  ctx.save();
  ctx.strokeStyle = `rgba(${color}, 0.34)`;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 5]);
  ctx.lineDashOffset = -clock * 15;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  const t = (clock * 0.6) % 1;
  ctx.fillStyle = `rgba(${color}, 0.7)`;
  ctx.fillRect(Math.round(lerp(sx, ex, t)) - 1, Math.round(lerp(sy, ey, t)) - 1, 2, 2);
  const ring = 9 + Math.sin(clock * 4) * 1.5;
  ctx.strokeStyle = `rgba(${color}, 0.5)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ex, ey, ring, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx) {
  for (const p of state.particles) {
    const progress = p.life / p.maxLife;
    ctx.globalAlpha = clamp(progress * p.alpha, 0, 1);
    ctx.fillStyle = p.color;
    const size = Math.max(1, Math.round(p.size * (p.shrink ? (0.4 + progress * 0.6) : 1)));
    ctx.fillRect(Math.round(p.x * T - size / 2), Math.round(p.y * T - size / 2), size, size);
  }
  ctx.globalAlpha = 1;
}

function renderGame() {
  if (!dom.gameCanvas || !state.room) return;
  const ctx = dom.gameCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const room = state.room;
  const w = dom.gameCanvas.width;
  const h = dom.gameCanvas.height;
  ctx.clearRect(0, 0, w, h);
  const clock = state.clock;

  drawRoomBackground(ctx, room, clock);
  drawDust(ctx, room, clock);
  const exitUnlocked = coinsCollectedCount() >= coinGoalForLevel();
  for (const exit of room.exits) drawExit(ctx, exit, clock, !exitUnlocked);
  for (const portal of room.portals) drawPortal(ctx, portal, clock);
  drawWalls(ctx, room);
  drawCoins(ctx, room, clock);
  drawBridges(ctx, room);
  drawPlates(ctx, room);
  drawGates(ctx, room, clock);
  drawLevers(ctx, room, clock);
  drawWarps(ctx, room, clock);
  drawNestMarkers(ctx, room, clock);
  if (state.control === 'soul') drawSoulSwitches(ctx, room, clock);
  drawLifts(ctx, room, clock);
  drawElevators(ctx, room, clock);
  if (state.control === 'soul' && state.soul) drawRange(ctx, room, clock);
  if (state.target) drawTargetLink(ctx, state.target, clock);
  drawBody(ctx);
  if (state.control === 'soul' && state.soul) drawSoul(ctx, state.soul);
  drawParticles(ctx);
  drawNestedFrame(ctx, room, clock);
}

/* ------------------------------------------------------------
   Title illustration
   ------------------------------------------------------------ */

function drawHero(clock) {
  const canvas = dom.heroCanvas;
  if (!canvas || !sprites) return;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const W = canvas.width;
  const H = canvas.height;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1a1537');
  grad.addColorStop(0.65, '#100e25');
  grad.addColorStop(1, '#080815');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Faint far wall blocks.
  for (let y = 0; y < H; y += 24) {
    for (let x = (Math.floor(y / 24) % 2) * 24; x < W; x += 48) {
      g.fillStyle = 'rgba(138, 119, 197, 0.035)';
      g.fillRect(x, y, 1, 24);
    }
    g.fillStyle = 'rgba(138, 119, 197, 0.035)';
    g.fillRect(0, y, W, 1);
  }

  // Floor.
  g.fillStyle = '#17132d';
  g.fillRect(0, 214, W, H - 214);
  g.fillStyle = '#5d4f8b';
  g.fillRect(0, 211, W, 3);
  g.fillStyle = '#998ac4';
  g.fillRect(0, 211, W, 1);
  for (let x = -8; x < W; x += 36) {
    g.fillStyle = 'rgba(4, 4, 15, 0.3)';
    g.fillRect(x, 214, 1, H - 214);
    g.fillRect(x + 24, 226, 1, H - 226);
    g.fillStyle = 'rgba(255, 216, 147, 0.06)';
    g.fillRect(x + 6, 224, 12, 1);
  }

  // Pillar that the flesh cannot cross.
  g.fillStyle = '#211b3e';
  g.fillRect(122, 44, 34, 167);
  g.fillStyle = '#655590';
  g.fillRect(122, 44, 34, 2);
  g.fillStyle = 'rgba(126, 108, 184, 0.2)';
  for (let y = 54; y < 210; y += 18) {
    g.fillRect(122, y, 34, 1);
    g.fillRect(136 + ((y / 18) % 2) * 7, y, 1, 18);
  }
  g.fillStyle = '#0c0a1e';
  g.fillRect(155, 44, 3, 167);

  // Range circle centered on the body.
  const bx = 72;
  const by = 211;
  const cy = by - 19;
  const radius = 139;
  const ringGrad = g.createRadialGradient(bx, cy, 10, bx, cy, radius);
  ringGrad.addColorStop(0, 'rgba(99, 241, 228, 0.035)');
  ringGrad.addColorStop(0.8, 'rgba(99, 241, 228, 0.045)');
  ringGrad.addColorStop(1, 'rgba(99, 241, 228, 0)');
  g.fillStyle = ringGrad;
  g.beginPath();
  g.arc(bx, cy, radius, 0, TAU);
  g.fill();

  const soulX = 207 + Math.sin(clock * 0.9) * 7;
  const soulY = 136 + Math.sin(clock * 2.0) * 4;
  g.save();
  g.strokeStyle = 'rgba(99, 241, 228, 0.36)';
  g.lineWidth = 1.5;
  g.setLineDash([4, 5]);
  g.lineDashOffset = -clock * 10;
  g.beginPath();
  g.arc(bx, cy, radius, 0, TAU);
  g.stroke();
  g.setLineDash([3, 6]);
  g.strokeStyle = 'rgba(99, 241, 228, 0.23)';
  g.beginPath();
  g.moveTo(bx, cy);
  g.lineTo(soulX, soulY);
  g.stroke();
  g.restore();

  // Soul glow + sprite (drawn before the body).
  const sg = g.createRadialGradient(soulX, soulY, 3, soulX, soulY, 50);
  sg.addColorStop(0, 'rgba(99, 241, 228, 0.38)');
  sg.addColorStop(1, 'rgba(99, 241, 228, 0)');
  g.fillStyle = sg;
  g.fillRect(soulX - 54, soulY - 54, 108, 108);
  const soulFrame = sprites.soul[Math.floor(clock * 5) % 4];
  g.drawImage(soulFrame, Math.round(soulX - 16), Math.round(soulY - 18 + Math.sin(clock * 2.6) * 2), 32, 36);

  // Body sprite (2x).
  g.drawImage(sprites.human.idle, bx - 16, by - 48, 32, 48);
  g.fillStyle = 'rgba(3, 3, 15, 0.3)';
  g.fillRect(bx - 13, by - 2, 26, 2);

  // Small sparkle pixels.
  for (let i = 0; i < 15; i += 1) {
    const sx = 28 + ((i * 73 + 19) % (W - 56));
    const sy = 22 + ((i * 47 + 11) % 168);
    const a = 0.14 + 0.3 * (0.5 + 0.5 * Math.sin(clock * (0.8 + i * 0.06) + i * 1.7));
    g.globalAlpha = a;
    g.fillStyle = i % 3 === 0 ? '#ffd58c' : '#83f2e8';
    g.fillRect(sx, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }
  g.globalAlpha = 1;
}
