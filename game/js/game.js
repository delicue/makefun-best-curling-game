import { aiWantsSweep, chooseAiShot } from "./ai.js";
import { createAudio } from "./audio.js";
import {
  HACK_Y,
  POWER_MAX_SPEED,
  POWER_MIN_SPEED,
  STATE,
  STONES_PER_TEAM,
  TEAM_NAME,
  TEAM_RED,
  TEAM_YEL,
  TEE_Y,
  TIME_SCALE,
} from "./constants.js";
import {
  anyMoving,
  makeStone,
  predictPath,
  resetIds,
  snapshotStones,
  speedOf,
  stepWorld,
  stopAll,
} from "./physics.js";
import {
  closestLiveId,
  drawHouseView,
  drawMiniMap,
  drawRink,
  fitCamera,
  makeIcePattern,
} from "./render.js";
import {
  applyRestRules,
  fgzActive,
  nextHammer,
  nextThrowTeam,
  scoreEnd,
  stonesThrown,
} from "./rules.js";

const rink = document.getElementById("rink");
const house = document.getElementById("house");
const minimap = document.getElementById("minimap");
const overlay = document.getElementById("overlay");
const titleCard = document.getElementById("title-card");
const endCard = document.getElementById("end-card");
const matchCard = document.getElementById("match-card");
const banner = document.getElementById("banner");
const audio = createAudio();
const ice = makeIcePattern();

const ui = {
  end: document.getElementById("hud-end"),
  score: document.getElementById("hud-score"),
  hammer: document.getElementById("hud-hammer"),
  mute: document.getElementById("btn-mute"),
  turn: document.getElementById("turn-line"),
  rule: document.getElementById("rule-line"),
  grid: document.getElementById("end-grid"),
  power: document.getElementById("power-fill"),
  sweep: document.getElementById("sweep-fill"),
  inBtn: document.getElementById("btn-in"),
  outBtn: document.getElementById("btn-out"),
};

const game = {
  state: STATE.TITLE,
  mode: "ai",
  ends: 4,
  end: 1,
  scoreRed: 0,
  scoreYel: 0,
  hammer: TEAM_YEL,
  toThrow: TEAM_RED,
  thrownRed: 0,
  thrownYel: 0,
  stones: [],
  delivered: null,
  snap: null,
  aim: 0,
  spin: 1,
  power: 0,
  charging: false,
  sweep: 0,
  sweepHold: false,
  lastClick: 0,
  plan: "draw",
  particles: [],
  history: [],
  message: "",
  settleWait: 0,
  aiTimer: 0,
  spaceArmed: true,
  time: 0,
};

function speedFromPower(p) {
  return POWER_MIN_SPEED + (POWER_MAX_SPEED - POWER_MIN_SPEED) * p;
}

function humanTurn() {
  if (game.mode === "hotseat") return true;
  return game.toThrow === TEAM_RED;
}

function showBanner(text, ms = 1600) {
  banner.textContent = text;
  banner.classList.remove("hidden");
  clearTimeout(showBanner.tid);
  showBanner.tid = setTimeout(() => banner.classList.add("hidden"), ms);
}

function setOverlay(which) {
  overlay.classList.toggle("hidden", which === null);
  titleCard.classList.toggle("hidden", which !== "title");
  endCard.classList.toggle("hidden", which !== "end");
  matchCard.classList.toggle("hidden", which !== "match");
}

function resize() {
  const wrap = rink.parentElement;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  rink.width = Math.floor(wrap.clientWidth * dpr);
  rink.height = Math.floor(wrap.clientHeight * dpr);
  rink.style.width = `${wrap.clientWidth}px`;
  rink.style.height = `${wrap.clientHeight}px`;
}

function newMatch() {
  resetIds();
  game.end = 1;
  game.scoreRed = 0;
  game.scoreYel = 0;
  game.hammer = Math.random() < 0.5 ? TEAM_RED : TEAM_YEL;
  game.history = [];
  startEnd();
}

function startEnd() {
  game.stones = [];
  game.thrownRed = 0;
  game.thrownYel = 0;
  game.delivered = null;
  game.snap = null;
  game.particles = [];
  game.sweep = 0;
  game.power = 0;
  game.toThrow = nextThrowTeam(game);
  game.state = humanTurn() ? STATE.AIM : STATE.AI_THINK;
  game.aiTimer = 0.7;
  setOverlay(null);
  showBanner(`End ${game.end} — ${TEAM_NAME[game.toThrow]} to throw`);
}

function preview() {
  const spd = speedFromPower(game.charging ? game.power : 0.36);
  return predictPath(0, HACK_Y, Math.sin(game.aim) * spd, Math.cos(game.aim) * spd, game.spin, 0);
}

function deliver(aim, power, spin) {
  const stone = makeStone(game.toThrow, 0, HACK_Y);
  const spd = speedFromPower(power);
  stone.vx = Math.sin(aim) * spd;
  stone.vy = Math.cos(aim) * spd;
  stone.spin = spin;
  stone.moving = true;
  game.snap = snapshotStones(game.stones);
  game.stones.push(stone);
  game.delivered = stone;
  if (game.toThrow === TEAM_RED) game.thrownRed++;
  else game.thrownYel++;
  game.state = STATE.SLIDE;
  game.sweep = 0;
  game.spaceArmed = false;
  audio.setSlide(spd);
}

function finishSlide() {
  stopAll(game.stones);
  audio.stopSlide();
  audio.stopSweep();
  const notes = applyRestRules(game, game.snap || [], game.delivered);
  if (notes.length) showBanner(notes[0], 2000);
  game.delivered = null;
  game.sweep = 0;
  if (stonesThrown(game) >= STONES_PER_TEAM * 2) {
    finishEnd();
    return;
  }
  game.toThrow = nextThrowTeam(game);
  if (humanTurn()) game.state = STATE.AIM;
  else {
    game.state = STATE.AI_THINK;
    game.aiTimer = 0.85;
  }
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  game.scoreRed += result.red;
  game.scoreYel += result.yel;
  game.history.push({ red: result.red, yel: result.yel });
  audio.chime();
  const last = game.end >= game.ends && game.scoreRed !== game.scoreYel;
  if (last) {
    showMatchOver();
    return;
  }
  game.state = STATE.END;
  const title = result.blank
    ? "Blank end"
    : `${TEAM_NAME[result.winner]} scores ${result.red + result.yel}`;
  document.getElementById("end-kicker").textContent = `End ${game.end} complete`;
  document.getElementById("end-title").textContent = title;
  document.getElementById("end-detail").textContent = result.blank
    ? "No stone finished in the house. Hammer stays."
    : `Red ${game.scoreRed}  ·  Yellow ${game.scoreYel}`;
  setOverlay("end");
  game._lastResult = result;
}

function showMatchOver() {
  game.state = STATE.MATCH;
  const redWins = game.scoreRed > game.scoreYel;
  document.getElementById("match-title").textContent = redWins ? "Red wins the match" : "Yellow wins the match";
  document.getElementById("match-detail").textContent = `Final  ${game.scoreRed} – ${game.scoreYel}`;
  setOverlay("match");
}

function advanceEnd() {
  const result = game._lastResult || { blank: true, winner: null };
  game.hammer = nextHammer(game.hammer, result);
  game.end += 1;
  if (game.end > game.ends && game.scoreRed === game.scoreYel) {
    game.ends += 1;
    showBanner("Extra end");
  }
  startEnd();
}

function spawnSpray(stone, sweep) {
  if (!stone || sweep < 0.15) return;
  for (let i = 0; i < 3; i++) {
    game.particles.push({
      x: stone.x + (Math.random() - 0.5) * 0.35,
      y: stone.y + 0.2 + Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 0.4 + Math.random() * 0.5,
      life: 0.7 + Math.random() * 0.3,
      r: 1.2 + Math.random() * 1.8,
    });
  }
}

function updateParticles(dt) {
  for (const q of game.particles) {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.life -= dt * 1.4;
  }
  game.particles = game.particles.filter((q) => q.life > 0);
}

function updateHud() {
  ui.end.textContent = `End ${Math.min(game.end, game.ends)} / ${game.ends}`;
  ui.score.innerHTML = `<span class="red">RED ${game.scoreRed}</span><span class="yel">YEL ${game.scoreYel}</span>`;
  ui.hammer.textContent = `Hammer: ${TEAM_NAME[game.hammer]}`;
  ui.turn.textContent = game.state === STATE.TITLE
    ? "Choose a match"
    : `${TEAM_NAME[game.toThrow]} to throw · ${humanTurn() ? "You" : "AI"}`;
  ui.rule.textContent = fgzActive(game) ? "Free Guard Zone in effect" : "Free Guard Zone lifted";
  ui.power.style.width = `${Math.round(game.power * 100)}%`;
  ui.sweep.style.width = `${Math.round(game.sweep * 100)}%`;
  ui.inBtn.classList.toggle("active", game.spin > 0);
  ui.outBtn.classList.toggle("active", game.spin < 0);
  ui.mute.textContent = audio.isMuted() ? "Sound Off" : "Sound On";
  const cells = [];
  for (let i = 0; i < game.ends; i++) {
    const h = game.history[i];
    cells.push(`<div class="end-cell"><b>E${i + 1}</b>${h ? `${h.red}-${h.yel}` : "–"}</div>`);
  }
  ui.grid.innerHTML = cells.join("");
}

function cameraFocus() {
  if (game.state === STATE.SLIDE && game.delivered) {
    return Math.max(7, Math.min(TEE_Y + 0.4, game.delivered.y + 3.2));
  }
  if (game.state === STATE.AIM || game.state === STATE.CHARGE || game.state === STATE.AI_THINK) {
    return 9.3;
  }
  if (game.state === STATE.TITLE) return 18;
  return TEE_Y - 1.2;
}

function draw() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const ctx = rink.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = rink.width / dpr;
  const h = rink.height / dpr;
  const zoom = game.state === STATE.SLIDE ? 12.8 : 21.5;
  const cam = fitCamera(w, h, cameraFocus(), zoom);
  const showAim = game.state === STATE.AIM || game.state === STATE.CHARGE;
  drawRink(ctx, w, h, ice, cam, game.stones, {
    preview: showAim ? preview() : null,
    aim: game.aim,
    showAim,
    sweepStone: game.state === STATE.SLIDE ? game.delivered : null,
    sweep: game.sweep,
    time: game.time,
    particles: game.particles,
    highlightId: closestLiveId(game.stones),
    hackStone: showAim ? { id: 0, team: game.toThrow, x: 0, y: 0.85, angle: game.spin * 0.4, inPlay: true } : null,
  });

  const hctx = house.getContext("2d");
  drawHouseView(hctx, house.width, house.height, ice, game.stones, closestLiveId(game.stones));
  const mctx = minimap.getContext("2d");
  drawMiniMap(mctx, minimap.width, minimap.height, game.stones, game.delivered);
}

function tick(now) {
  const dtRaw = Math.min(0.033, (now - tick.prev) / 1000 || 0.016);
  tick.prev = now;
  game.time += dtRaw;
  const dt = dtRaw * TIME_SCALE;

  if (game.state === STATE.CHARGE && game.charging) {
    game.power = Math.min(1, game.power + dtRaw * 0.72);
  }

  if (game.state === STATE.AI_THINK) {
    game.aiTimer -= dtRaw;
    if (game.aiTimer <= 0) {
      const shot = chooseAiShot(game);
      game.aim = shot.aim;
      game.spin = shot.spin;
      game.power = shot.power;
      game.plan = shot.plan;
      deliver(shot.aim, shot.power, shot.spin);
    }
  }

  if (game.state === STATE.SLIDE) {
    if (!humanTurn() && game.delivered) {
      game.sweep = aiWantsSweep(game.delivered, game.plan);
    } else if (game.sweepHold) {
      game.sweep = Math.min(1, game.sweep + dtRaw * 1.8);
    } else {
      game.sweep = Math.max(0, game.sweep - dtRaw * 1.1);
    }
    const sweepUse = humanTurn() ? game.sweep : game.sweep;
    stepWorld(game.stones, dt, sweepUse, (hit) => {
      const now = performance.now();
      if (now - (game._clackAt || 0) > 70) {
        audio.clack(hit.closing);
        game._clackAt = now;
      }
    });
    if (game.delivered) {
      audio.setSlide(speedOf(game.delivered));
      audio.setSweep(game.sweep);
      spawnSpray(game.delivered, game.sweep);
    }
    updateParticles(dtRaw);
    if (!anyMoving(game.stones)) {
      game.settleWait += dtRaw;
      if (game.settleWait > 0.28) {
        game.settleWait = 0;
        finishSlide();
      }
    } else {
      game.settleWait = 0;
    }
  }

  updateHud();
  draw();
  requestAnimationFrame(tick);
}

function canvasAim(ev) {
  const rect = rink.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const w = rect.width;
  const nx = (x / w - 0.5) * 2;
  game.aim = Math.max(-0.12, Math.min(0.12, nx * 0.11));
}

function beginCharge() {
  if (game.state !== STATE.AIM || !humanTurn()) return;
  audio.unlock();
  game.charging = true;
  game.power = 0.08;
  game.state = STATE.CHARGE;
}

function releaseCharge() {
  if (game.state !== STATE.CHARGE) return;
  game.charging = false;
  deliver(game.aim, Math.max(0.28, game.power), game.spin);
}

rink.addEventListener("mousemove", (ev) => {
  if (game.state === STATE.AIM || game.state === STATE.CHARGE) canvasAim(ev);
});
rink.addEventListener("mousedown", (ev) => {
  audio.unlock();
  if (game.state === STATE.SLIDE && humanTurn()) {
    const now = performance.now();
    game.sweep = Math.min(1, game.sweep + (now - game.lastClick < 220 ? 0.28 : 0.16));
    game.lastClick = now;
    return;
  }
  beginCharge();
});
window.addEventListener("mouseup", () => releaseCharge());

const powerTrack = document.getElementById("power-track");
powerTrack.addEventListener("mousedown", (ev) => {
  ev.preventDefault();
  beginCharge();
});

window.addEventListener("keydown", (ev) => {
  if (ev.repeat && ev.code !== "ArrowLeft" && ev.code !== "ArrowRight") return;
  if (ev.code === "ArrowLeft") game.aim = Math.max(-0.12, game.aim - 0.006);
  if (ev.code === "ArrowRight") game.aim = Math.min(0.12, game.aim + 0.006);
  if (ev.code === "KeyQ") game.spin = 1;
  if (ev.code === "KeyE") game.spin = -1;
  if (ev.code === "KeyM") audio.toggle();
  if (ev.code === "Space") {
    ev.preventDefault();
    audio.unlock();
    if (game.state === STATE.SLIDE && humanTurn()) {
      game.sweepHold = true;
      return;
    }
    if (game.spaceArmed) beginCharge();
  }
});
window.addEventListener("keyup", (ev) => {
  if (ev.code === "Space") {
    game.sweepHold = false;
    game.spaceArmed = true;
    releaseCharge();
  }
});

ui.inBtn.addEventListener("click", () => { game.spin = 1; audio.ui(); });
ui.outBtn.addEventListener("click", () => { game.spin = -1; audio.ui(); });
ui.mute.addEventListener("click", () => {
  audio.unlock();
  audio.toggle();
});

document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.mode = btn.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b === btn));
    audio.ui();
  });
});
document.querySelectorAll("[data-ends]").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.ends = Number(btn.dataset.ends);
    document.querySelectorAll("[data-ends]").forEach((b) => b.classList.toggle("active", b === btn));
    audio.ui();
  });
});
document.getElementById("btn-start").addEventListener("click", () => {
  audio.unlock();
  audio.ui();
  newMatch();
});
document.getElementById("btn-next-end").addEventListener("click", () => advanceEnd());
document.getElementById("btn-rematch").addEventListener("click", () => newMatch());
document.getElementById("btn-menu").addEventListener("click", () => {
  game.state = STATE.TITLE;
  setOverlay("title");
});

window.addEventListener("resize", resize);

window.curling = {
  game,
  start(opts = {}) {
    if (opts.mode) game.mode = opts.mode;
    if (opts.ends) game.ends = opts.ends;
    newMatch();
  },
  throwShot(aim, power, spin) {
    if (game.state === STATE.AIM || game.state === STATE.AI_THINK) deliver(aim, power, spin);
  },
  setSweep(v) {
    game.sweepHold = !!v;
    if (v) game.sweep = 1;
  },
  skipSettle() {
    if (game.state === STATE.SLIDE) {
      stopAll(game.stones);
      finishSlide();
    }
  },
  forceEnd() {
    finishEnd();
  },
  setupPlayShot() {
    game.mode = "hotseat";
    game.ends = 8;
    newMatch();
    const spots = [
      [TEAM_RED, 0.12, TEE_Y - 0.18],
      [TEAM_YEL, -0.28, TEE_Y + 0.22],
      [TEAM_RED, 0.42, TEE_Y + 0.55],
      [TEAM_YEL, -0.08, TEE_Y - 1.85],
      [TEAM_RED, 0.05, TEE_Y - 2.4],
    ];
    for (const [team, x, y] of spots) {
      const s = makeStone(team, x, y);
      game.stones.push(s);
    }
    game.thrownRed = 3;
    game.thrownYel = 2;
    game.toThrow = TEAM_YEL;
    game.scoreRed = 2;
    game.scoreYel = 1;
    game.end = 3;
    game.history = [{ red: 1, yel: 0 }, { red: 1, yel: 1 }];
    deliver(0.012, 0.33, 1);
    game.sweep = 0.85;
    game.sweepHold = true;
  },
  setupEndBoard() {
    game.mode = "ai";
    game.ends = 4;
    newMatch();
    game.scoreRed = 3;
    game.scoreYel = 2;
    game.end = 3;
    game.history = [{ red: 2, yel: 0 }, { red: 0, yel: 1 }, { red: 1, yel: 1 }];
    const spots = [
      [TEAM_RED, 0.08, TEE_Y - 0.12],
      [TEAM_RED, -0.22, TEE_Y + 0.28],
      [TEAM_YEL, 0.36, TEE_Y + 0.18],
      [TEAM_YEL, -0.4, TEE_Y - 0.5],
    ];
    game.stones = spots.map(([team, x, y]) => makeStone(team, x, y));
    game.thrownRed = 8;
    game.thrownYel = 8;
    finishEnd();
  },
};

resize();
setOverlay("title");
requestAnimationFrame(tick);
