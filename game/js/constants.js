export const SHEET_HALF = 2.375;
export const SHEET_LEN = 39.2;
export const HACK_Y = 0.85;
export const NEAR_HOG = 10.06;
export const FAR_HOG = 28.35;
export const TEE_Y = 34.75;
export const BACK_Y = 36.58;
export const BOARD_Y = 38.15;

export const HOUSE_R = 1.829;
export const RING8_R = 1.219;
export const RING4_R = 0.610;
export const BUTTON_R = 0.152;
export const STONE_R = 0.1455;
export const STONE_D = STONE_R * 2;

export const HOUSE_BITE = HOUSE_R + STONE_R;

export const ICE_DECEL = 0.214;
export const SWEEP_DECEL = 0.192;
export const CURL_BASE = 0.0058;
export const CURL_SLOW = 0.0085;
export const SWEEP_CURL = 0.38;
export const STOP_SPEED = 0.028;
export const RESTITUTION = 0.90;
export const WALL_BOUNCE = 0.18;
export const TIME_SCALE = 2.45;
export const SUBSTEPS = 4;

export const POWER_MIN_SPEED = 3.38;
export const POWER_MAX_SPEED = 4.62;

export const TEAM_RED = 0;
export const TEAM_YEL = 1;
export const TEAM_NAME = ["Red", "Yellow"];
export const TEAM_COLOR = ["#d7263d", "#e6b422"];
export const TEAM_HANDLE = ["#ff4d5e", "#ffd84a"];

export const STONES_PER_TEAM = 8;
export const FGZ_STONES = 5;

export const STATE = {
  TITLE: "title",
  AIM: "aim",
  CHARGE: "charge",
  SLIDE: "slide",
  SETTLE: "settle",
  AI_THINK: "ai_think",
  END: "end",
  MATCH: "match",
};
