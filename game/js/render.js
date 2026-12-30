import {
  BACK_Y,
  BOARD_Y,
  BUTTON_R,
  FAR_HOG,
  HACK_Y,
  HOUSE_R,
  NEAR_HOG,
  RING4_R,
  RING8_R,
  SHEET_HALF,
  SHEET_LEN,
  STONE_R,
  TEAM_HANDLE,
  TEE_Y,
} from "./constants.js";
import { distToButton } from "./physics.js";

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function makeIcePattern(size = 512) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = "#e4f3f9";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2800; i++) {
    const x = hash(i * 3.1) * size;
    const y = hash(i * 7.7) * size;
    const r = 0.5 + hash(i * 1.9) * 1.5;
    g.fillStyle = hash(i) > 0.5 ? "rgba(255,255,255,0.62)" : "rgba(150,186,206,0.30)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (x < 3) { g.beginPath(); g.arc(x + size, y, r, 0, Math.PI * 2); g.fill(); }
    if (y < 3) { g.beginPath(); g.arc(x, y + size, r, 0, Math.PI * 2); g.fill(); }
    if (x > size - 3) { g.beginPath(); g.arc(x - size, y, r, 0, Math.PI * 2); g.fill(); }
    if (y > size - 3) { g.beginPath(); g.arc(x, y - size, r, 0, Math.PI * 2); g.fill(); }
  }
  return c;
}

function worldToScreen(cam, x, y) {
  return {
    x: cam.cx + (x - cam.x) * cam.scale,
    y: cam.cy - (y - cam.y) * cam.scale,
  };
}

function drawSheetBase(ctx, cam, ice) {
  const tl = worldToScreen(cam, -SHEET_HALF - 0.35, BOARD_Y + 0.4);
  const br = worldToScreen(cam, SHEET_HALF + 0.35, -0.6);
  ctx.save();
  ctx.beginPath();
  ctx.rect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  ctx.clip();
  ctx.fillStyle = "#e4f3f9";
  ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  const iceW = br.x - tl.x;
  const iceH = br.y - tl.y;
  for (let i = 0; i < 900; i++) {
    const px = tl.x + ((i * 97) % Math.max(1, iceW));
    const py = tl.y + ((i * 53) % Math.max(1, iceH));
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.5)" : "rgba(150,186,206,0.26)";
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  ctx.fillStyle = "#4a2c1a";
  const left = worldToScreen(cam, -SHEET_HALF - 0.35, BOARD_Y + 0.4);
  const rightIn = worldToScreen(cam, -SHEET_HALF, BOARD_Y + 0.4);
  ctx.fillRect(left.x, left.y, rightIn.x - left.x, br.y - tl.y);
  const r0 = worldToScreen(cam, SHEET_HALF, BOARD_Y + 0.4);
  const r1 = worldToScreen(cam, SHEET_HALF + 0.35, BOARD_Y + 0.4);
  ctx.fillRect(r0.x, r0.y, r1.x - r0.x, br.y - tl.y);

  drawHouse(ctx, cam, 0, TEE_Y);
  drawLine(ctx, cam, FAR_HOG, "#c0392b", 0.07);
  drawLine(ctx, cam, NEAR_HOG, "#c0392b", 0.05);
  drawLine(ctx, cam, TEE_Y, "#1c2833", 0.035);
  drawLine(ctx, cam, BACK_Y, "#1c2833", 0.045);
  drawCenterLine(ctx, cam);
  drawHack(ctx, cam);
  ctx.restore();
}

function drawLine(ctx, cam, y, color, thick) {
  const a = worldToScreen(cam, -SHEET_HALF, y);
  const b = worldToScreen(cam, SHEET_HALF, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, thick * cam.scale);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawCenterLine(ctx, cam) {
  const a = worldToScreen(cam, 0, 0.2);
  const b = worldToScreen(cam, 0, BACK_Y);
  ctx.strokeStyle = "rgba(40,60,80,0.35)";
  ctx.lineWidth = Math.max(1, 0.02 * cam.scale);
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHack(ctx, cam) {
  const p = worldToScreen(cam, 0, HACK_Y);
  ctx.fillStyle = "#2c3e50";
  ctx.fillRect(p.x - 10, p.y - 4, 20, 8);
  ctx.fillStyle = "#95a5a6";
  ctx.fillRect(p.x - 3, p.y - 10, 6, 14);
}

export function drawHouse(ctx, cam, hx, hy) {
  const rings = [
    [HOUSE_R, "#c0392b"],
    [RING8_R, "#f4f7fb"],
    [RING4_R, "#1f6feb"],
    [BUTTON_R, "#f4f7fb"],
    [BUTTON_R * 0.38, "#c0392b"],
  ];
  for (const [r, color] of rings) {
    const c = worldToScreen(cam, hx, hy);
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(c.x, c.y, r * cam.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  const c = worldToScreen(cam, hx, hy);
  ctx.strokeStyle = "rgba(20,30,40,0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(c.x, c.y, HOUSE_R * cam.scale, 0, Math.PI * 2);
  ctx.stroke();
}

function graniteColor(id) {
  const t = hash(id * 9.2);
  const r = 118 + t * 28;
  const g = 112 + hash(id * 2.2) * 22;
  const b = 104 + hash(id * 4.4) * 18;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawStone(ctx, cam, s, highlight) {
  if (!s.inPlay) return;
  const p = worldToScreen(cam, s.x, s.y);
  const r = STONE_R * cam.scale;
  ctx.save();
  ctx.beginPath();
  ctx.fillStyle = "rgba(20,40,60,0.22)";
  ctx.ellipse(p.x + r * 0.12, p.y + r * 0.18, r * 1.02, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  body.addColorStop(0, "#d9d3c7");
  body.addColorStop(0.45, graniteColor(s.id));
  body.addColorStop(1, "#5c564c");
  ctx.beginPath();
  ctx.fillStyle = body;
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 18; i++) {
    const a = hash(s.id * 13 + i) * Math.PI * 2;
    const d = hash(s.id * 7 + i * 3) * r * 0.85;
    ctx.fillStyle = hash(s.id + i) > 0.5 ? "rgba(255,255,255,0.18)" : "rgba(40,30,20,0.16)";
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0.8 + hash(i + s.id) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(30,24,18,0.55)";
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.98, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = TEAM_HANDLE[s.team];
  roundRect(ctx, -r * 0.18, -r * 0.78, r * 0.36, r * 1.56, r * 0.16);
  ctx.fill();
  const metal = ctx.createLinearGradient(-r * 0.5, 0, r * 0.5, 0);
  metal.addColorStop(0, "#8d99a6");
  metal.addColorStop(0.45, "#f2f5f8");
  metal.addColorStop(1, "#6b7680");
  ctx.fillStyle = metal;
  roundRect(ctx, -r * 0.52, -r * 0.16, r * 1.04, r * 0.32, r * 0.12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, -0.4, 0.9);
  ctx.stroke();
  ctx.fillStyle = "#1b1b1b";
  ctx.beginPath();
  ctx.moveTo(r * 0.55, 0);
  ctx.lineTo(r * 0.28, -r * 0.12);
  ctx.lineTo(r * 0.28, r * 0.12);
  ctx.fill();
  ctx.restore();

  if (highlight) {
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBrooms(ctx, cam, stone, sweep, t) {
  if (!stone || !stone.inPlay) return;
  const p = worldToScreen(cam, stone.x, stone.y);
  const swing = Math.sin(t * 22) * (10 + sweep * 16);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(p.x + side * 28, p.y + 6);
    ctx.rotate(side * 0.42 + swing * 0.012);
    ctx.fillStyle = "#1f4e79";
    ctx.beginPath();
    ctx.ellipse(0, -34, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath();
    ctx.arc(0, -44, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6b4226";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(side * 6, 16);
    ctx.stroke();
    ctx.fillStyle = sweep > 0.2 ? "#f6e2b0" : "#d7c39a";
    ctx.beginPath();
    ctx.ellipse(side * 6, 20, 11, 6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,60,30,0.45)";
    ctx.stroke();
    ctx.restore();
  }
}

export function drawParticles(ctx, cam, particles) {
  for (const q of particles) {
    const p = worldToScreen(cam, q.x, q.y);
    ctx.fillStyle = `rgba(230,245,255,${q.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, q.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPreview(ctx, cam, pts) {
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  for (let i = 1; i < pts.length; i++) {
    const a = worldToScreen(cam, pts[i - 1].x, pts[i - 1].y);
    const b = worldToScreen(cam, pts[i].x, pts[i].y);
    const t = i / pts.length;
    ctx.strokeStyle = `rgba(214, 132, 12, ${0.95 - t * 0.4})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const last = pts[pts.length - 1];
  const e = worldToScreen(cam, last.x, last.y);
  ctx.strokeStyle = "rgba(255,214,90,0.9)";
  ctx.beginPath();
  ctx.arc(e.x, e.y, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawAimLine(ctx, cam, aim) {
  const a = worldToScreen(cam, 0, HACK_Y);
  const b = worldToScreen(cam, Math.sin(aim) * 8, HACK_Y + Math.cos(aim) * 8);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function fitCamera(viewW, viewH, focusY, zoom) {
  const sheetW = SHEET_HALF * 2 + 0.85;
  const widthScale = (viewW * 0.74) / sheetW;
  const heightScale = viewH / zoom;
  const scale = Math.min(widthScale, heightScale * 1.15);
    const halfVis = viewH / (2 * scale);
  const minY = Math.min(halfVis - 0.2, 8);
  const maxY = BOARD_Y - halfVis + 0.5;
  const y = Math.max(0.6, Math.min(Math.max(minY, maxY), focusY));
  return {
    x: 0,
    y,
    scale,
    cx: viewW / 2,
    cy: viewH / 2,
  };
}

export function drawRink(ctx, viewW, viewH, ice, cam, stones, extra) {
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.fillStyle = "#0b1a28";
  ctx.fillRect(0, 0, viewW, viewH);
  drawSheetBase(ctx, cam, ice);
  if (extra.preview) drawPreview(ctx, cam, extra.preview);
  if (extra.aim !== undefined && extra.showAim) drawAimLine(ctx, cam, extra.aim);
  const ordered = stones.filter((s) => s.inPlay).slice().sort((a, b) => a.y - b.y);
  for (const s of ordered) drawStone(ctx, cam, s, extra.highlightId === s.id);
  if (extra.hackStone) drawStone(ctx, cam, extra.hackStone, false);
  if (extra.sweepStone) drawBrooms(ctx, cam, extra.sweepStone, extra.sweep, extra.time);
  if (extra.particles) drawParticles(ctx, cam, extra.particles);
}

export function drawHouseView(ctx, w, h, ice, stones, closestId) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#102433";
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w, h) / (HOUSE_R * 2.55);
  const cam = { x: 0, y: TEE_Y, scale, cx: w / 2, cy: h / 2 };
  ctx.fillStyle = "#e4f3f9";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const px = ((i * 73) % w);
    const py = ((i * 41) % h);
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.55)" : "rgba(150,186,206,0.28)";
    ctx.fillRect(px, py, 1.4, 1.4);
  }
  drawHouse(ctx, cam, 0, TEE_Y);
  drawLine(ctx, cam, TEE_Y, "#1c2833", 0.03);
  drawLine(ctx, cam, BACK_Y, "#1c2833", 0.04);
  const ordered = stones.filter((s) => s.inPlay).slice().sort((a, b) => a.y - b.y);
  for (const s of ordered) {
    if (Math.abs(s.y - TEE_Y) > HOUSE_R + 1.3) continue;
    drawStone(ctx, cam, s, s.id === closestId);
  }
}

export function drawMiniMap(ctx, w, h, stones, moving) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#d7eaf4";
  ctx.fillRect(0, 0, w, h);
  const pad = 8;
  const sx = (w - pad * 2) / (SHEET_HALF * 2);
  const sy = (h - pad * 2) / SHEET_LEN;
  const scale = Math.min(sx, sy);
  const ox = w / 2;
  const oy = h - pad;
  const X = (x) => ox + x * scale;
  const Y = (y) => oy - y * scale;
  ctx.strokeStyle = "#c0392b";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(X(-SHEET_HALF), Y(FAR_HOG));
  ctx.lineTo(X(SHEET_HALF), Y(FAR_HOG));
  ctx.stroke();
  ctx.fillStyle = "rgba(192,57,43,0.85)";
  ctx.beginPath();
  ctx.arc(X(0), Y(TEE_Y), HOUSE_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1f6feb";
  ctx.beginPath();
  ctx.arc(X(0), Y(TEE_Y), RING4_R * scale, 0, Math.PI * 2);
  ctx.fill();
  for (const s of stones) {
    if (!s.inPlay) continue;
    ctx.fillStyle = s.team === 0 ? "#d7263d" : "#e6b422";
    ctx.beginPath();
    ctx.arc(X(s.x), Y(s.y), Math.max(2.2, STONE_R * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  if (moving && moving.inPlay) {
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.arc(X(moving.x), Y(moving.y), 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function closestLiveId(stones) {
  let id = null;
  let best = Infinity;
  for (const s of stones) {
    if (!s.inPlay) continue;
    const d = distToButton(s);
    if (d < best) {
      best = d;
      id = s.id;
    }
  }
  return id;
}
