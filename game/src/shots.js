// Harbor Cup Soccer — the four staged screenshot scenes behind
// ?shot=kickoff|play|goal|fulltime. Each plays the real rules forward
// from a fresh world with a fixed seed, steered by the autopilot, so the
// frame is what a short game really looks like — the same seed always
// gives the same frame.
import { createWorld, stepWorld, doPass, doShoot, resetKickoff } from './world.js';
import { stepAI } from './ai.js';
import { CONFIG } from './config.js';

const STEPS_PER_SECOND = 60;

function dummyControls() {
  return {
    moveVector: () => ({ x: 0, y: 0 }),
    sprinting: () => false,
  };
}

// One simulation step with both teams on autopilot.
function simStep(world) {
  stepAI(world, true);
  if (world._aiPass) doPass(world);
  if (world._aiShoot) {
    const s = world._aiShoot;
    doShoot(world, s.x, s.y, s.charge);
  }
  stepWorld(world, dummyControls());
  world.events.length = 0; // staging is silent
}

function runUntil(world, predicate, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    simStep(world);
    if (predicate(world)) return true;
  }
  return false;
}

function stageKickoff(world) {
  // Title screen over the kickoff formation: 0-0, clock 2:00, KICK OFF prompt.
  world.screen = 'title';
  world.showHelp = false;
}

function stagePlay(world) {
  world.screen = 'playing';
  world.autopilot = true;
  // Play until Harbor score, or 45 simulated seconds, whichever first.
  const scored = runUntil(world, (w) => w.scoreHome >= 1, 45 * STEPS_PER_SECOND);
  if (!scored) {
    // Staging fallback: the scoreboard must read 1-0 for this shot.
    world.scoreHome = 1;
  }
  // Keep playing until the clock is mid-match.
  runUntil(world, (w) => w.clock <= 70, 25 * STEPS_PER_SECOND);
  if (world.screen !== 'playing') {
    // A goal celebration or full time interrupted us; get back to live play.
    if (world.screen === 'goal') runUntil(world, (w) => w.screen === 'playing', 300);
    if (world.screen !== 'playing') resetKickoff(world, 'home');
    world.screen = 'playing';
  }
  // Force a pass so the ball is travelling between two blue players,
  // with red pressing, when the frame is taken. Wait for Harbor to have
  // the ball first — otherwise there is no pass to stage.
  runUntil(world, (w) => w.ball.owner && w.ball.owner.team === 'home', 600);
  const carrier = world.ball.owner;
  if (carrier && carrier.team === 'home') {
    if (doPass(world)) {
      // Catch the ball mid-flight, roughly halfway between passer and
      // receiver, so the pass reads clearly in the frame.
      const target = world.ball.passTarget;
      const sx = world.ball.x;
      const sy = world.ball.y;
      const tx = target ? target.x : sx;
      const ty = target ? target.y : sy;
      const total = Math.hypot(tx - sx, ty - sy);
      for (let i = 0; i < 40; i++) {
        simStep(world);
        const covered = Math.hypot(world.ball.x - sx, world.ball.y - sy);
        if (covered >= total * 0.45 || world.ball.owner) break;
      }
    }
  }
  // Make sure the controlled player shows a stamina bar mid-sprint.
  const c = world.controlled;
  if (c) c.stamina = 62;
  world.screen = 'playing';
}

function stageGoal(world) {
  world.screen = 'playing';
  world.autopilot = true;
  // Play until somebody scores, or 60 simulated seconds.
  const scored = runUntil(
    world,
    (w) => w.screen === 'goal' || w.scoreHome + w.scoreAway >= 1,
    60 * STEPS_PER_SECOND,
  );
  if (!scored) {
    // Staging fallback: walk the ball into the right-hand net by hand.
    // Start it a stride from the line and fast, so the keeper — who
    // smothers slow balls — cannot reach it before it crosses.
    resetKickoff(world, 'home');
    world.screen = 'playing';
    const b = world.ball;
    b.owner = null;
    b.x = 1180;
    b.y = 400;
    b.z = 0;
    b.vx = 14;
    b.vy = 0;
    b.vz = 0;
    runUntil(world, (w) => w.screen === 'goal', 120);
  }
  // Freeze mid-celebration: the GOAL! banner is up, the crowd is jumping.
  if (world.screen === 'goal') world.goalTimer = Math.max(world.goalTimer, 90);
  world.clock = Math.min(world.clock, 47);
}

function stageFulltime(world) {
  world.screen = 'playing';
  world.autopilot = true;
  // Play a whole match, fast-forwarded: the final score is a real one.
  runUntil(world, (w) => w.screen === 'fulltime', CONFIG.matchSeconds * STEPS_PER_SECOND + 600);
  if (world.screen !== 'fulltime') {
    world.clock = 0;
    world.screen = 'fulltime';
  }
}

export function stageShot(name, seed) {
  const world = createWorld(seed);
  world.autopilot = true;
  if (name === 'kickoff') stageKickoff(world);
  else if (name === 'play') stagePlay(world);
  else if (name === 'goal') stageGoal(world);
  else if (name === 'fulltime') stageFulltime(world);
  else stageKickoff(world);
  return world;
}
