import {
  HACK_Y,
  HOUSE_R,
  POWER_MAX_SPEED,
  POWER_MIN_SPEED,
  STONE_R,
  TEAM_RED,
  TEE_Y,
} from "./constants.js";
import { closestStone, houseOccupancy } from "./rules.js";
import { distToButton, inHouse, predictPath } from "./physics.js";

function speedFromPower(power) {
  return POWER_MIN_SPEED + (POWER_MAX_SPEED - POWER_MIN_SPEED) * power;
}

function landingOf(aim, power, spin) {
  const spd = speedFromPower(power);
  const vx = Math.sin(aim) * spd;
  const vy = Math.cos(aim) * spd;
  const path = predictPath(0, HACK_Y, vx, vy, spin, 0.15, 520, 0.045);
  return path[path.length - 1];
}

function searchShot(targetX, targetY, spinPref) {
  let best = { aim: 0, power: 0.52, spin: spinPref, err: Infinity };
  const spins = spinPref === 0 ? [-1, 1] : [spinPref, -spinPref];
  for (const spin of spins) {
    for (let p = 0.22; p <= 0.48; p += 0.026) {
      for (let a = -0.08; a <= 0.08; a += 0.01) {
        const land = landingOf(a, p, spin);
        const err = Math.hypot(land.x - targetX, land.y - targetY) + (p > 0.78 ? 0.15 : 0);
        if (err < best.err) best = { aim: a, power: p, spin, err };
      }
    }
  }
  return best;
}

function takeoutShot(target) {
  let best = { aim: 0, power: 0.86, spin: 1, err: Infinity };
  for (const spin of [-1, 1]) {
    for (let p = 0.70; p <= 0.98; p += 0.035) {
      for (let a = -0.07; a <= 0.07; a += 0.01) {
        const land = landingOf(a, p, spin);
        const err = Math.hypot(land.x - target.x, land.y - target.y);
        if (err < best.err) best = { aim: a, power: p, spin, err };
      }
    }
  }
  return best;
}

export function chooseAiShot(state) {
  const me = state.toThrow;
  const opp = me === TEAM_RED ? 1 : 0;
  const house = houseOccupancy(state.stones);
  const myClose = closestStone(state.stones, me);
  const oppClose = closestStone(state.stones, opp);
  const thrown = state.thrownRed + state.thrownYel;
  const late = thrown >= 10;
  const behind = (me === TEAM_RED ? state.scoreRed : state.scoreYel) < (me === TEAM_RED ? state.scoreYel : state.scoreRed);

  const oppHasShot = oppClose && inHouse(oppClose.stone) && (!myClose || oppClose.dist < myClose.dist);
  const iHaveShot = myClose && inHouse(myClose.stone) && (!oppClose || myClose.dist < oppClose.dist);

  let plan = "draw";
  let targetX = 0;
  let targetY = TEE_Y;
  let spin = Math.random() < 0.5 ? -1 : 1;

  if (house.length === 0 && thrown < 4) {
    plan = "guard";
    targetX = (Math.random() - 0.5) * 0.35;
    targetY = TEE_Y - 2.35 - Math.random() * 0.4;
  } else if (oppHasShot && (late || behind || thrown >= 6)) {
    plan = "takeout";
    const shot = takeoutShot(oppClose.stone);
    return jitter(shot, 0.006, 0.018);
  } else if (iHaveShot && thrown < 14) {
    plan = "guard";
    targetX = myClose.stone.x * 0.4;
    targetY = Math.min(myClose.stone.y - 1.55, TEE_Y - 1.9);
  } else if (oppHasShot && oppClose.dist < 0.55) {
    plan = "freeze";
    targetX = oppClose.stone.x;
    targetY = oppClose.stone.y - STONE_R * 2.05;
  } else if (oppHasShot) {
    plan = "draw";
    targetX = (Math.random() - 0.5) * 0.25;
    targetY = TEE_Y + (Math.random() - 0.5) * 0.2;
  } else {
    plan = "draw";
    targetX = (Math.random() - 0.5) * 0.18;
    targetY = TEE_Y;
  }

  const found = searchShot(targetX, targetY, spin);
  found.plan = plan;
  return jitter(found, plan === "guard" ? 0.008 : 0.005, 0.016);
}

function jitter(shot, aimJ, powJ) {
  return {
    aim: shot.aim + (Math.random() - 0.5) * aimJ * 2,
    power: Math.max(0.34, Math.min(0.98, shot.power + (Math.random() - 0.5) * powJ * 2)),
    spin: shot.spin,
    plan: shot.plan || "draw",
  };
}

export function aiWantsSweep(stone, plan) {
  if (!stone) return 0;
  const spd = Math.hypot(stone.vx, stone.vy);
  if (spd < 0.12) return 0;
  if (plan === "takeout") return spd > 1.6 ? 0.15 : 0;
  const short = stone.y < TEE_Y - HOUSE_R - 0.4 && spd < 1.15;
  const wide = Math.abs(stone.x) > 0.55;
  if (short || wide) return 0.85;
  if (spd < 1.4) return 0.45;
  return 0.2;
}
