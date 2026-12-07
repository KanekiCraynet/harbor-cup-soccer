// Harbor Cup Soccer — the world: teams, players, ball, physics, goals, clock.
// Pure simulation: no DOM, no rendering here. One fixed step = 1/60 s.
import { CONFIG } from './config.js';
import { makeRandom } from './random.js';

const P = CONFIG.pitch;
const G = CONFIG.goal;
const PL = CONFIG.player;
const B = CONFIG.ball;

export const GOAL_TOP = P.y + (P.h - G.mouth) / 2;
export const GOAL_BOTTOM = P.y + (P.h + G.mouth) / 2;
export const GOAL_MID_Y = P.y + P.h / 2;

function makePlayer(team, role, num, x, y) {
  return {
    team, role, num,
    x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    stamina: PL.staminaMax,
    sprinting: false,
    firstTouch: 0, // steps of boosted speed left after a clean pass
    kickCooldown: 0,
    hasBall: false,
  };
}

// 5-a-side formation, relative to the team's own half.
// Home attacks right (dir +1), away attacks left (dir -1).
function formation(teamKey, dir) {
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  const gx = dir === 1 ? P.x + 44 : P.x + P.w - 44;
  const back = dir === 1 ? P.x + 300 : P.x + P.w - 300;
  const mid = dir === 1 ? P.x + 480 : P.x + P.w - 480;
  const fwd = dir === 1 ? P.x + 640 : P.x + P.w - 640;
  return [
    makePlayer(teamKey, 'gk', 1, gx, cy),
    makePlayer(teamKey, 'df', 2, back, cy - 130),
    makePlayer(teamKey, 'df', 3, back, cy + 130),
    makePlayer(teamKey, 'mf', 4, mid, cy - 90),
    makePlayer(teamKey, 'fw', 5, fwd, cy + 40),
  ];
}

export function createWorld(seed = 7) {
  const rng = makeRandom(seed);
  const home = formation('home', 1);
  const away = formation('away', -1);
  const world = {
    seed,
    rng,
    screen: 'title', // title | playing | paused | goal | fulltime
    autopilot: false, // true while staging screenshots: the AI drives both teams
    showHelp: false,
    clock: CONFIG.matchSeconds,
    clockSteps: 0, // steps of live play elapsed
    scoreHome: 0,
    scoreAway: 0,
    shotsHome: 0,
    shotsAway: 0,
    passesHome: 0,
    passesAway: 0,
    goalTimer: 0,
    lastScorer: null, // 'home' | 'away'
    excitement: 0, // crowd energy 0..1
    controlled: home[4], // the blue forward starts on the ball
    charge: 0, // shot charge 0..1 while holding shoot
    charging: false,
    chargeFrom: null, // {x,y} mouse point the shot is aimed at
    message: '',
    players: [...home, ...away],
    home,
    away,
    ball: {
      x: P.x + P.w / 2, y: GOAL_MID_Y, z: 0,
      vx: 0, vy: 0, vz: 0,
      owner: home[4],
      lastTouch: 'home',
      passTarget: null,
    },
    crowd: [],
    events: [], // sound/event requests consumed by main.js each step
  };
  // A ring of supporters around the pitch, each a coloured dot.
  const palette = ['#f59e0b', '#ec4899', '#22c55e', '#a855f7', '#f97316', '#06b6d4', '#eab308'];
  for (let i = 0; i < CONFIG.crowd.count; i++) {
    const side = i % 4;
    let x, y;
    if (side === 0) { x = rng.range(P.x - 70, P.x + P.w + 70); y = rng.range(P.y - 62, P.y - 18); }
    else if (side === 1) { x = rng.range(P.x - 70, P.x + P.w + 70); y = rng.range(P.y + P.h + 18, P.y + P.h + 62); }
    else if (side === 2) { x = rng.range(P.x - 70, P.x - 18); y = rng.range(P.y, P.y + P.h); }
    else { x = rng.range(P.x + P.w + 18, P.x + P.w + 70); y = rng.range(P.y, P.y + P.h); }
    world.crowd.push({ x, y, color: rng.pick(palette), phase: rng.range(0, Math.PI * 2), size: rng.range(3, 5.5) });
  }
  resetKickoff(world, 'home');
  return world;
}

export function teamOf(world, key) {
  return key === 'home' ? world.home : world.away;
}

export function goalTarget(teamKey) {
  // The goal the team attacks: its centre, just inside the mouth.
  return teamKey === 'home'
    ? { x: P.x + P.w + 6, y: GOAL_MID_Y }
    : { x: P.x - 6, y: GOAL_MID_Y };
}

export function nearestPlayer(players, x, y, excludeGk = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (excludeGk && p.role === 'gk') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function resetKickoff(world, possessingTeam) {
  // Everyone back to formation; the possessing team's forward takes the ball at centre.
  for (const p of world.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
    p.hasBall = false; p.firstTouch = 0; p.kickCooldown = 0;
    p.stamina = Math.max(p.stamina, 55);
  }
  const taker = possessingTeam === 'home' ? world.home[4] : world.away[4];
  world.ball.x = P.x + P.w / 2;
  world.ball.y = GOAL_MID_Y;
  world.ball.z = 0;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.owner = taker;
  world.ball.lastTouch = possessingTeam;
  world.ball.passTarget = null;
  taker.hasBall = true;
  world.controlled = possessingTeam === 'home' ? world.home[4] : world.home[3];
  world.charge = 0;
  world.charging = false;
}

export function halfLabel(world) {
  return world.clock > CONFIG.halfSeconds ? '1st Half' : '2nd Half';
}

export function clockText(world) {
  const s = Math.max(0, Math.ceil(world.clock));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function winnerText(world) {
  if (world.scoreHome > world.scoreAway) return 'Harbor FC win the Harbor Cup!';
  if (world.scoreAway > world.scoreHome) return 'Ember FC win the Harbor Cup!';
  return 'A draw — honours even at the Harbor Cup.';
}

// --- actions ---------------------------------------------------------------

export function doPass(world) {
  const carrier = world.ball.owner;
  if (!carrier || world.screen !== 'playing') return false;
  if (carrier.kickCooldown > 0) return false;
  const mates = teamOf(world, carrier.team).filter((p) => p !== carrier);
  const dir = CONFIG.teams[carrier.team].attackDir;
  const foes = teamOf(world, carrier.team === 'home' ? 'away' : 'home');
  // Prefer a mate ahead of the carrier. A backwards pass is a last resort:
  // only consider mates behind the carrier when nobody ahead is reachable.
  let candidates = mates.filter((m) => (m.x - carrier.x) * dir >= -60);
  if (candidates.length === 0) candidates = mates;
  let best = null;
  let bestScore = -Infinity;
  for (const m of candidates) {
    const dx = m.x - carrier.x;
    const dy = m.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    // Prefer mates ahead of the carrier, in space, and reachable.
    const forward = dx * dir;
    let openness = Infinity;
    for (const opp of foes) openness = Math.min(openness, Math.hypot(opp.x - m.x, opp.y - m.y));
    const score = forward * 1.6 + Math.min(openness, 350) * 0.9 - dist * 0.45;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  // Lead the receiver along its motion.
  const lead = PL.passLead * 60;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const dist = Math.hypot(dx, dy);
  const tired = carrier.stamina < PL.tiredBelow ? 0.8 : 1;
  const speed = PL.passSpeed * tired;
  world.ball.vx = (dx / dist) * speed;
  world.ball.vy = (dy / dist) * speed;
  world.ball.vz = 0.6;
  world.ball.owner = null;
  world.ball.passTarget = best;
  carrier.hasBall = false;
  carrier.kickCooldown = 14;
  best.firstTouch = PL.firstTouchSteps;
  if (carrier.team === 'home') world.passesHome++;
  else world.passesAway++;
  world.events.push({ type: 'kick', power: 0.6 });
  return true;
}

export function doShoot(world, targetX, targetY, charge) {
  const carrier = world.ball.owner;
  if (!carrier || world.screen !== 'playing') return false;
  if (carrier.kickCooldown > 0) return false;
  const power = PL.shootBase + (PL.shootMax - PL.shootBase) * charge;
  const tired = carrier.stamina < PL.tiredBelow ? 0.85 : 1;
  const dx = targetX - world.ball.x;
  const dy = targetY - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  // A little spread so not every shot is perfect.
  const spread = (world.rng.next() - 0.5) * 0.14 * (1 - charge * 0.5);
  const ang = Math.atan2(dy, dx) + spread;
  world.ball.vx = Math.cos(ang) * power * tired;
  world.ball.vy = Math.sin(ang) * power * tired;
  world.ball.vz = 0.8 + PL.shotHeight * charge;
  world.ball.owner = null;
  world.ball.passTarget = null;
  carrier.hasBall = false;
  carrier.kickCooldown = 16;
  if (carrier.team === 'home') world.shotsHome++;
  else world.shotsAway++;
  world.events.push({ type: 'kick', power: 0.6 + charge * 0.4 });
  return true;
}

// --- physics ----------------------------------------------------------------

function bounceOffWalls(world) {
  const b = world.ball;
  const top = P.y;
  const bottom = P.y + P.h;
  const left = P.x;
  const right = P.x + P.w;
  const inMouth = b.y > GOAL_TOP && b.y < GOAL_BOTTOM && b.z < G.crossbarHeight;
  // Top / bottom touchlines always bounce.
  if (b.y - B.radius < top) { b.y = top + B.radius; b.vy = Math.abs(b.vy) * B.wallBounce; }
  if (b.y + B.radius > bottom) { b.y = bottom - B.radius; b.vy = -Math.abs(b.vy) * B.wallBounce; }
  // Goal lines bounce except inside the mouth (a goal or a goal-kick area).
  if (b.x - B.radius < left && !inMouth) { b.x = left + B.radius; b.vx = Math.abs(b.vx) * B.wallBounce; }
  if (b.x + B.radius > right && !inMouth) { b.x = right - B.radius; b.vx = -Math.abs(b.vx) * B.wallBounce; }
  // Posts: small circles at the mouth corners; the ball pings off them.
  const posts = [
    { x: left, y: GOAL_TOP }, { x: left, y: GOAL_BOTTOM },
    { x: right, y: GOAL_TOP }, { x: right, y: GOAL_BOTTOM },
  ];
  for (const post of posts) {
    const dx = b.x - post.x;
    const dy = b.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = B.radius + G.postRadius;
    if (d > 0 && d < min && b.z < G.crossbarHeight) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = post.x + nx * min;
      b.y = post.y + ny * min;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx = (b.vx - 2 * dot * nx) * B.postBounce;
        b.vy = (b.vy - 2 * dot * ny) * B.postBounce;
        world.events.push({ type: 'post' });
      }
    }
  }
}

function checkGoal(world) {
  // Only a live ball can score — never during the celebration that follows.
  if (world.screen !== 'playing') return;
  const b = world.ball;
  if (b.z >= G.crossbarHeight) return;
  if (b.y <= GOAL_TOP || b.y >= GOAL_BOTTOM) return;
  if (b.x < P.x - 2) {
    // Into the left goal: away's goal is on the left, so home scores... no:
    // home attacks right, away attacks left. Ball in the left net = away scored.
    scoreGoal(world, 'away');
  } else if (b.x > P.x + P.w + 2) {
    scoreGoal(world, 'home');
  }
}

function scoreGoal(world, team) {
  if (team === 'home') world.scoreHome++;
  else world.scoreAway++;
  world.lastScorer = team;
  world.screen = 'goal';
  world.goalTimer = CONFIG.goalCelebrateSteps;
  world.excitement = 1;
  // Stop the ball dead in the net so the celebration cannot re-score it.
  const b = world.ball;
  b.owner = null;
  b.passTarget = null;
  b.vx = 0; b.vy = 0; b.vz = 0;
  b.x = team === 'home'
    ? Math.min(b.x, P.x + P.w + G.depth - B.radius)
    : Math.max(b.x, P.x - G.depth + B.radius);
  world.events.push({ type: 'goal' });
}

function stepBall(world) {
  const b = world.ball;
  if (b.owner) {
    // Dribbled ball rides just ahead of its carrier.
    const o = b.owner;
    const mx = Math.hypot(o.vx, o.vy);
    const nx = mx > 0.3 ? o.vx / mx : CONFIG.teams[o.team].attackDir;
    const ny = mx > 0.3 ? o.vy / mx : 0;
    b.x = o.x + nx * (PL.radius + B.radius - 2);
    b.y = o.y + ny * (PL.radius + B.radius - 2);
    b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    return;
  }
  b.x += b.vx;
  b.y += b.vy;
  b.z += b.vz;
  b.vz -= B.gravity;
  if (b.z < 0) { b.z = 0; b.vz = 0; }
  b.vx *= B.friction;
  b.vy *= B.friction;
  if (Math.hypot(b.vx, b.vy) > B.maxSpeed) {
    const s = B.maxSpeed / Math.hypot(b.vx, b.vy);
    b.vx *= s; b.vy *= s;
  }
  bounceOffWalls(world);
  checkGoal(world);
  // Loose ball: the first player to reach it takes it.
  if (world.screen === 'playing' && !b.owner) {
    const speed = Math.hypot(b.vx, b.vy);
    for (const p of world.players) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      // A goalkeeper smothers even a fast ball; anyone else needs it slow,
      // unless it is a pass meant for them.
      const canTrap = speed < 7
        || (b.passTarget === p && d < PL.controlRadius + 14)
        || (p.role === 'gk' && d < PL.controlRadius + 4);
      if (d < PL.controlRadius && b.z < 18 && canTrap) {
        // Interception: a defender crossing the pass lane wins it.
        b.owner = p;
        p.hasBall = true;
        b.lastTouch = p.team;
        b.passTarget = null;
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        break;
      }
    }
  }
}

function stepPlayers(world, controls) {
  const b = world.ball;
  for (const p of world.players) {
    if (p.kickCooldown > 0) p.kickCooldown--;
    if (p.firstTouch > 0) p.firstTouch--;
    // Stamina: sprint drains, rest refills.
    if (p.sprinting && p.stamina > 0) p.stamina = Math.max(0, p.stamina - PL.staminaDrain);
    else p.stamina = Math.min(PL.staminaMax, p.stamina + PL.staminaRefill);
    p.sprinting = false;
  }
  // The human's controlled player (keyboard), unless the autopilot drives it.
  const c = world.controlled;
  if (c && world.screen === 'playing' && !world.autopilot) {
    const mv = controls.moveVector();
    const tired = c.stamina < PL.tiredBelow ? 0.78 : 1;
    const wantSprint = controls.sprinting() && c.stamina > 0 && (mv.x !== 0 || mv.y !== 0);
    const top = (wantSprint ? PL.sprintSpeed : PL.walkSpeed) * tired * (c.firstTouch > 0 ? PL.firstTouchBoost : 1);
    c.sprinting = wantSprint;
    c.vx += mv.x * PL.accel;
    c.vy += mv.y * PL.accel;
    c.vx *= PL.friction;
    c.vy *= PL.friction;
    const sp = Math.hypot(c.vx, c.vy);
    if (sp > top) { c.vx = (c.vx / sp) * top; c.vy = (c.vy / sp) * top; }
  }
  // Everyone else moves by their AI steering (set on p._steer by ai.js).
  // In autopilot mode the controlled player steers too.
  for (const p of world.players) {
    if (p === world.controlled && world.screen === 'playing' && !world.autopilot) continue;
    const s = p._steer;
    if (s) {
      const tired = p.stamina < PL.tiredBelow ? 0.8 : 1;
      const top = (s.sprint ? PL.sprintSpeed : PL.walkSpeed) * tired * (p.firstTouch > 0 ? PL.firstTouchBoost : 1);
      p.sprinting = !!s.sprint;
      p.vx += s.x * PL.accel;
      p.vy += s.y * PL.accel;
      p.vx *= PL.friction;
      p.vy *= PL.friction;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > top) { p.vx = (p.vx / sp) * top; p.vy = (p.vy / sp) * top; }
    }
  }
  for (const p of world.players) {
    p.x += p.vx;
    p.y += p.vy;
    // Keep players on the pitch (keepers may step a little into the goal).
    const m = p.role === 'gk' ? 26 : 6;
    p.x = Math.max(P.x - m, Math.min(P.x + P.w + m, p.x));
    p.y = Math.max(P.y + PL.radius, Math.min(P.y + P.h - PL.radius, p.y));
  }
  // Defenders poke the ball loose from a carrier they crowd.
  if (world.screen === 'playing' && b.owner) {
    const carrier = b.owner;
    for (const p of world.players) {
      if (p.team === carrier.team || p === carrier) continue;
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      if (d < PL.stealRadius && world.rng.next() < PL.stealChance) {
        carrier.hasBall = false;
        b.owner = null;
        const a = Math.atan2(p.y - carrier.y, p.x - carrier.x) + Math.PI;
        b.vx = Math.cos(a) * 3.2;
        b.vy = Math.sin(a) * 3.2;
        b.vz = 0.8;
        b.lastTouch = p.team;
        world.events.push({ type: 'kick', power: 0.35 });
        break;
      }
    }
  }
  // Switch control to the teammate nearest the ball when possession changes.
  if (world.screen === 'playing' && b.owner && b.owner.team === 'home') {
    world.controlled = b.owner.role === 'gk' ? nearestPlayer(world.home, b.x, b.y, true) : b.owner;
  } else if (world.screen === 'playing' && !b.owner) {
    const near = nearestPlayer(world.home, b.x, b.y, true);
    if (near && Math.hypot(near.x - b.x, near.y - b.y) < 260) world.controlled = near;
  }
}

// --- the step ----------------------------------------------------------------

export function stepWorld(world, controls) {
  if (world.screen === 'goal') {
    world.goalTimer--;
    world.clockSteps++; // keeps the crowd jumping through the celebration
    world.excitement = Math.max(0, world.excitement - CONFIG.crowd.excitementDecay);
    stepBall(world);
    if (world.goalTimer <= 0) {
      // Kickoff goes to the team that conceded.
      resetKickoff(world, world.lastScorer === 'home' ? 'away' : 'home');
      world.screen = 'playing';
    }
    return;
  }
  if (world.screen !== 'playing') return;
  // Clock runs only while the ball is live.
  world.clock -= 1 / 60;
  world.clockSteps++;
  if (world.clock <= 0) {
    world.clock = 0;
    world.screen = 'fulltime';
    world.events.push({ type: 'whistle', long: true });
    return;
  }
  stepPlayers(world, controls);
  stepBall(world);
  world.excitement = Math.max(0, world.excitement - CONFIG.crowd.excitementDecay);
}
