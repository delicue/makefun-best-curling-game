import {
  BACK_Y,
  CURL_BASE,
  CURL_SLOW,
  FAR_HOG,
  HOUSE_BITE,
  ICE_DECEL,
  RESTITUTION,
  SHEET_HALF,
  STONE_D,
  STONE_R,
  STOP_SPEED,
  SUBSTEPS,
  SWEEP_CURL,
  SWEEP_DECEL,
  TEE_Y,
  WALL_BOUNCE,
} from "./constants.js";

let nextId = 1;

export function resetIds() {
  nextId = 1;
}

export function makeStone(team, x, y) {
  return {
    id: nextId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    omega: 0,
    angle: 0,
    inPlay: true,
    moving: false,
  };
}

export function snapshotStones(stones) {
  return stones.map((s) => ({
    id: s.id,
    team: s.team,
    x: s.x,
    y: s.y,
    vx: s.vx,
    vy: s.vy,
    spin: s.spin,
    omega: s.omega,
    angle: s.angle,
    inPlay: s.inPlay,
  }));
}

export function restoreStones(stones, snap) {
  const byId = new Map(snap.map((s) => [s.id, s]));
  for (const s of stones) {
    const p = byId.get(s.id);
    if (!p) continue;
    s.x = p.x;
    s.y = p.y;
    s.vx = 0;
    s.vy = 0;
    s.spin = p.spin;
    s.omega = 0;
    s.angle = p.angle;
    s.inPlay = p.inPlay;
    s.moving = false;
  }
}

export function speedOf(s) {
  return Math.hypot(s.vx, s.vy);
}

export function anyMoving(stones) {
  for (const s of stones) {
    if (s.inPlay && speedOf(s) > STOP_SPEED) return true;
  }
  return false;
}

export function stopAll(stones) {
  for (const s of stones) {
    s.vx = 0;
    s.vy = 0;
    s.omega *= 0.2;
    s.moving = false;
  }
}

function iceDecel(sweep) {
  return ICE_DECEL + (SWEEP_DECEL - ICE_DECEL) * sweep;
}

function curlAccel(speed, spin, sweep) {
  const slow = CURL_SLOW / Math.max(speed, 0.35);
  const mag = (CURL_BASE + slow) * Math.abs(spin) * (1 - (1 - SWEEP_CURL) * sweep);
  return mag * Math.sign(spin || 1);
}

export function integrateStone(s, dt, sweep) {
  if (!s.inPlay) return;
  const spd = speedOf(s);
  if (spd <= STOP_SPEED) {
    s.vx = 0;
    s.vy = 0;
    s.moving = false;
    s.omega *= Math.max(0, 1 - 3.2 * dt);
    s.angle += s.omega * dt;
    return;
  }
  s.moving = true;
  const decel = iceDecel(sweep);
  const nx = s.vx / spd;
  const ny = s.vy / spd;
  const px = -ny;
  const py = nx;
  const curl = curlAccel(spd, s.spin, sweep);
  s.vx += (-nx * decel + px * curl) * dt;
  s.vy += (-ny * decel + py * curl) * dt;
  const nspd = speedOf(s);
  if (nspd < STOP_SPEED) {
    s.vx = 0;
    s.vy = 0;
    s.moving = false;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.omega = s.spin * (1.8 + nspd * 0.55);
  s.angle += s.omega * dt;
}

function collidePair(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE_D;
  if (dist <= 1e-8 || dist >= min) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = min - dist;
  a.x -= nx * overlap * 0.5;
  a.y -= ny * overlap * 0.5;
  b.x += nx * overlap * 0.5;
  b.y += ny * overlap * 0.5;
  const rvx = a.vx - b.vx;
  const rvy = a.vy - b.vy;
  const closing = rvx * nx + rvy * ny;
  if (closing <= 0) return 0;
  const impulse = closing * (1 + RESTITUTION) * 0.5;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  const tangent = rvx * -ny + rvy * nx;
  a.spin += tangent * 0.08;
  b.spin -= tangent * 0.08;
  a.spin = Math.max(-1.4, Math.min(1.4, a.spin));
  b.spin = Math.max(-1.4, Math.min(1.4, b.spin));
  return closing;
}

function keepOnSheet(s) {
  if (!s.inPlay) return;
  const limit = SHEET_HALF - STONE_R * 0.15;
  if (s.x < -limit) {
    s.x = -limit;
    if (s.vx < 0) s.vx = -s.vx * WALL_BOUNCE;
  } else if (s.x > limit) {
    s.x = limit;
    if (s.vx > 0) s.vx = -s.vx * WALL_BOUNCE;
  }
  if (s.y < -0.4) {
    s.y = -0.4;
    if (s.vy < 0) s.vy = 0;
  }
}

export function stepWorld(stones, dt, sweep, onHit) {
  const h = dt / SUBSTEPS;
  const hits = [];
  for (let k = 0; k < SUBSTEPS; k++) {
    for (const s of stones) integrateStone(s, h, sweep);
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.inPlay) continue;
        const closing = collidePair(a, b);
        if (closing > 0.18) hits.push({ a, b, closing });
      }
    }
    for (const s of stones) keepOnSheet(s);
  }
  if (onHit) {
    for (const hit of hits) onHit(hit);
  }
  return hits;
}

export function predictPath(x, y, vx, vy, spin, sweep, steps = 520, dt = 0.045) {
  const ghost = makeStone(0, x, y);
  ghost.vx = vx;
  ghost.vy = vy;
  ghost.spin = spin;
  const pts = [{ x, y }];
  for (let i = 0; i < steps; i++) {
    integrateStone(ghost, dt, sweep);
    if (i % 3 === 0) pts.push({ x: ghost.x, y: ghost.y });
    if (speedOf(ghost) <= STOP_SPEED) break;
    if (ghost.y > BACK_Y + 1.2) break;
  }
  pts.push({ x: ghost.x, y: ghost.y });
  return pts;
}

export function stoneFullyPastHog(s) {
  return s.y - STONE_R > FAR_HOG;
}

export function stoneFullyPastBack(s) {
  return s.y - STONE_R > BACK_Y;
}

export function stoneOutWide(s) {
  return Math.abs(s.x) - STONE_R > SHEET_HALF;
}

export function distToButton(s) {
  return Math.hypot(s.x, s.y - TEE_Y);
}

export function inHouse(s) {
  return s.inPlay && distToButton(s) <= HOUSE_BITE;
}

export function inFreeGuardZone(s) {
  if (!s.inPlay) return false;
  if (!stoneFullyPastHog(s)) return false;
  if (s.y >= TEE_Y) return false;
  return distToButton(s) > HOUSE_BITE;
}
