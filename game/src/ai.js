// Harbor Cup Soccer — brains: teammate runs, opponent pressing and
// marking, goalkeepers, and the autopilot that plays both sides
// (used to stage the screenshots).
import { CONFIG } from './config.js';
import { goalTarget, nearestPlayer, teamOf, GOAL_MID_Y, GOAL_TOP, GOAL_BOTTOM } from './world.js';

const P = CONFIG.pitch;
const AI = CONFIG.ai;

function steerToward(p, x, y, sprint = false, arrive = 60) {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < arrive * 0.3) {
    p._steer = { x: 0, y: 0, sprint: false };
    return;
  }
  const s = Math.min(1, d / arrive);
  p._steer = { x: (dx / d) * s, y: (dy / d) * s, sprint };
}

function goalkeeper(p, world) {
  const b = world.ball;
  const ownGoalX = p.team === 'home' ? P.x : P.x + P.w;
  const dir = p.team === 'home' ? 1 : -1;
  // With the ball: hold it briefly, then distribute upfield.
  if (b.owner === p) {
    p._hold = (p._hold || 0) + 1;
    if (p._hold > 30) {
      world._aiPass = p;
      p._hold = 0;
    }
    p._steer = { x: 0, y: 0, sprint: false };
    return;
  }
  p._hold = 0;
  // Stand on the line between the ball and the centre of our goal.
  const gx = ownGoalX + dir * AI.gkLine;
  const t = Math.max(0.15, Math.min(0.85, (b.y - GOAL_TOP) / (GOAL_BOTTOM - GOAL_TOP)));
  const gy = GOAL_TOP + t * (GOAL_BOTTOM - GOAL_TOP);
  // Chase any loose ball drifting close to our goal — slow rollers included.
  const distToBall = Math.hypot(p.x - b.x, p.y - b.y);
  if (!b.owner && distToBall < 160 && b.z < 18) {
    steerToward(p, b.x, b.y, true, 30);
    return;
  }
  // Dive at a close, fast shot heading our way.
  const ballSpeed = Math.hypot(b.vx, b.vy);
  const comingAtUs = dir === 1 ? b.vx < -4 : b.vx > 4;
  if (!b.owner && ballSpeed > 5 && comingAtUs && distToBall < AI.gkDiveRange && b.z < 26) {
    steerToward(p, b.x, b.y, true, 30);
    return;
  }
  steerToward(p, gx, gy, false, 40);
}

function outfield(p, world, autopilot) {
  const b = world.ball;
  const myTeam = teamOf(world, p.team);
  const foes = teamOf(world, p.team === 'home' ? 'away' : 'home');
  const dir = CONFIG.teams[p.team].attackDir;
  const carrier = b.owner;
  const iHaveIt = carrier === p;
  const mateHasIt = carrier && carrier.team === p.team;
  const foeHasIt = carrier && carrier.team !== p.team;

  if (iHaveIt) {
    // With the ball: dribble upfield, shoot in range, pass when pressed.
    const target = goalTarget(p.team);
    const distGoal = Math.hypot(target.x - p.x, target.y - p.y);
    const presser = nearestPlayer(foes, p.x, p.y);
    const pressDist = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
    if (autopilot || p.team === 'away') {
      if (distGoal < AI.shootRange && world.rng.next() < AI.shootChance) {
        const aimY = GOAL_MID_Y + (world.rng.next() - 0.5) * 110;
        const aimX = target.x;
        world._aiShoot = { player: p, x: aimX, y: aimY, charge: 0.5 + world.rng.next() * 0.5 };
        return;
      }
      if (pressDist < 70 && world.rng.next() < 0.04) {
        world._aiPass = p;
        return;
      }
      // Build-up pass: a mate is open ahead and pressure is closing in.
      if (pressDist < 120 && world.rng.next() < 0.006) {
        world._aiPass = p;
        return;
      }
      // Mistakes keep it fair: sometimes the AI dawdles or mishits.
      if (world.rng.next() < AI.mistakeChance) {
        steerToward(p, p.x - dir * 40, p.y + (world.rng.next() - 0.5) * 120, false, 60);
        return;
      }
      steerToward(p, target.x, target.y + (world.rng.next() - 0.5) * 60, distGoal > 220, 90);
    } else {
      // Human teammate with the ball (shouldn't happen: control switches to
      // the carrier) — just hold shape and wait for a pass.
      steerToward(p, p.homeX + dir * 60, p.homeY, false, 80);
    }
    return;
  }

  if (mateHasIt) {
    // Make a run into space ahead of the ball.
    const aheadX = Math.max(P.x + 60, Math.min(P.x + P.w - 60, b.x + dir * 170 + (p.num - 3) * 46));
    const laneY = Math.max(P.y + 60, Math.min(P.y + P.h - 60, p.homeY + (b.y - p.homeY) * 0.25));
    steerToward(p, aheadX, laneY, false, 90);
    return;
  }

  if (foeHasIt) {
    // Nearest presses the carrier; the rest mark passing lanes / hold shape.
    const presser = nearestPlayer(myTeam.filter((q) => q.role !== 'gk'), carrier.x, carrier.y);
    if (p === presser) {
      // Sprint only once close; from far away, close down at a jog so the
      // carrier can actually beat a presser with a dribble or a pass.
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      steerToward(p, carrier.x, carrier.y, d < 220, 40);
    } else {
      // Sit between the carrier and the most dangerous mate.
      const mates = foes.filter((q) => q !== carrier);
      const danger = nearestPlayer(mates, goalTarget(p.team).x, GOAL_MID_Y) || mates[0];
      const mx = carrier.x + (danger ? (danger.x - carrier.x) * 0.45 : 0);
      const my = carrier.y + (danger ? (danger.y - carrier.y) * 0.45 : 0);
      steerToward(p, (mx + p.homeX) / 2, (my + p.homeY) / 2, false, 110);
    }
    return;
  }

  // Loose ball: nearest chases it, the rest hold shape.
  const chaser = nearestPlayer(myTeam.filter((q) => q.role !== 'gk'), b.x, b.y);
  if (p === chaser) steerToward(p, b.x, b.y, true, 40);
  else steerToward(p, p.homeX, p.homeY, false, 110);
}

export function stepAI(world, autopilot) {
  world._aiPass = null;
  world._aiShoot = null;
  for (const p of world.players) {
    if (p.role === 'gk') {
      goalkeeper(p, world);
      continue;
    }
    // The human's controlled player is driven by the keyboard, not the AI.
    if (!autopilot && p === world.controlled && world.screen === 'playing') {
      p._steer = null;
      continue;
    }
    outfield(p, world, autopilot);
  }
}
