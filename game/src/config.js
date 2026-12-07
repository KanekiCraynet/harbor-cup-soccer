// Harbor Cup Soccer — tuning and layout constants.
// One job: every number the rest of the game agrees on lives here.
export const CONFIG = {
  canvas: { width: 1280, height: 800 },

  // The pitch rectangle on the canvas. Goals sit outside it, left and right.
  pitch: { x: 90, y: 90, w: 1100, h: 620 },
  goal: { mouth: 176, depth: 34, postRadius: 5, crossbarHeight: 30 },

  matchSeconds: 120, // a 2-minute match
  halfSeconds: 60,

  teams: {
    home: { name: 'Harbor FC', short: 'HAR', color: '#2563eb', trim: '#bfdbfe', keeper: '#0891b2', attackDir: 1 },
    away: { name: 'Ember FC', short: 'EMB', color: '#dc2626', trim: '#fecaca', keeper: '#ea580c', attackDir: -1 },
  },

  ball: {
    radius: 9,
    friction: 0.985, // rolling friction per step at 60 steps/second
    wallBounce: 0.55,
    postBounce: 0.7,
    gravity: 0.22, // pulls the ball's height (z) back down
    maxSpeed: 16,
  },

  player: {
    radius: 15,
    walkSpeed: 3.1,
    sprintSpeed: 4.7,
    accel: 0.55,
    friction: 0.82,
    staminaMax: 100,
    staminaDrain: 0.55, // per step while sprinting
    staminaRefill: 0.32, // per step while not sprinting
    tiredBelow: 25, // under this, slower and weaker passes
    controlRadius: 24, // how close the ball must be to be dribbled
    stealRadius: 15, // defender this close can poke the ball loose
    stealChance: 0.006, // per step while in steal range
    passSpeed: 9.5,
    passLead: 0.55, // seconds of receiver motion to lead by
    firstTouchBoost: 1.35, // speed multiplier right after a clean pass
    firstTouchSteps: 18,
    shootBase: 7,
    shootMax: 16,
    chargeSteps: 42, // hold this long for a full-power shot
    shotHeight: 2.2,
  },

  ai: {
    pressRadius: 320, // nearest opponent presses inside this range
    shootRange: 300, // AI shoots inside this range of the goal
    shootChance: 0.06, // per step while in range with the ball
    mistakeChance: 0.004, // per step, AI fluffs a pass or touch
    gkLine: 46, // how far off the goal line the keeper stands
    gkDiveRange: 230, // keeper dives at shots inside this range
    gkDiveSpeed: 6.5,
  },

  crowd: { count: 260, excitementDecay: 0.004 },
  goalCelebrateSteps: 150, // ~2.5 s of GOAL! banner before kickoff
};
