import { FGZ_STONES, STONE_R, STONES_PER_TEAM, TEAM_RED, TEAM_YEL } from "./constants.js";
import {
  distToButton,
  inFreeGuardZone,
  inHouse,
  restoreStones,
  stoneFullyPastBack,
  stoneFullyPastHog,
  stoneOutWide,
} from "./physics.js";

export function stonesThrown(state) {
  return state.thrownRed + state.thrownYel;
}

export function fgzActive(state) {
  return stonesThrown(state) <= FGZ_STONES;
}

export function nextThrowTeam(state) {
  if (state.thrownRed === state.thrownYel) return state.hammer === TEAM_RED ? TEAM_YEL : TEAM_RED;
  return state.thrownRed < state.thrownYel ? TEAM_RED : TEAM_YEL;
}

export function remaining(state, team) {
  return STONES_PER_TEAM - (team === TEAM_RED ? state.thrownRed : state.thrownYel);
}

export function applyRestRules(state, snap, delivered) {
  const notes = [];
  let fgzBreak = false;

  if (delivered && delivered.inPlay) {
    if (!stoneFullyPastHog(delivered)) {
      delivered.inPlay = false;
      notes.push("Hog line — stone removed");
    } else if (stoneFullyPastBack(delivered) || stoneOutWide(delivered)) {
      delivered.inPlay = false;
      notes.push(stoneOutWide(delivered) ? "Wide — stone removed" : "Through the back — stone removed");
    }
  }

  for (const s of state.stones) {
    if (!s.inPlay) continue;
    if (stoneFullyPastBack(s) || stoneOutWide(s) || s.y + STONE_R < 0) {
      s.inPlay = false;
    }
  }

  if (fgzActive({ ...state, thrownRed: state.thrownRed, thrownYel: state.thrownYel })) {
    const before = snap.filter((p) => p.inPlay);
    for (const prev of before) {
      const now = state.stones.find((s) => s.id === prev.id);
      const wasGuard = inFreeGuardZone({
        inPlay: true,
        x: prev.x,
        y: prev.y,
      });
      if (!wasGuard) continue;
      if (prev.team === delivered.team) continue;
      if (!now || !now.inPlay) {
        fgzBreak = true;
        break;
      }
    }
  }

  if (fgzBreak) {
    restoreStones(state.stones, snap);
    if (delivered) delivered.inPlay = false;
    notes.length = 0;
    notes.push("Free Guard Zone — stone replaced, delivery removed");
  }

  return notes;
}

export function scoreEnd(stones) {
  const live = stones.filter((s) => s.inPlay && inHouse(s));
  if (live.length === 0) {
    return { red: 0, yel: 0, blank: true, winner: null, ranked: [] };
  }
  const ranked = live
    .map((s) => ({ stone: s, dist: distToButton(s) }))
    .sort((a, b) => a.dist - b.dist);
  const winner = ranked[0].stone.team;
  let n = 0;
  for (const row of ranked) {
    if (row.stone.team !== winner) break;
    n++;
  }
  return {
    red: winner === TEAM_RED ? n : 0,
    yel: winner === TEAM_YEL ? n : 0,
    blank: false,
    winner,
    ranked,
  };
}

export function nextHammer(prevHammer, result) {
  if (result.blank) return prevHammer;
  return result.winner === TEAM_RED ? TEAM_YEL : TEAM_RED;
}

export function houseOccupancy(stones) {
  return stones.filter((s) => s.inPlay && inHouse(s));
}

export function closestStone(stones, team) {
  let best = null;
  let bestD = Infinity;
  for (const s of stones) {
    if (!s.inPlay || (team !== undefined && s.team !== team)) continue;
    const d = distToButton(s);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? { stone: best, dist: bestD } : null;
}

export function buttonPoint() {
  return { x: 0, y: TEE_Y };
}
