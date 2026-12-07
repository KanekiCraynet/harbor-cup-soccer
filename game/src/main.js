// Harbor Cup Soccer — boot, fixed-step loop, screen flow, ?seed= and ?shot=
// handling. The only module that touches the DOM.
import { CONFIG } from './config.js';
import { createWorld, stepWorld, doPass, doShoot, goalTarget, resetKickoff } from './world.js';
import { stepAI } from './ai.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { draw, UI } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');
const input = createInput(canvas);
const audio = createAudio();

let world;
let lastStatus = '';

if (shot) {
  // Staged screenshot mode: play the scene forward, paint it twice, signal ready.
  world = stageShot(shot, seed);
  draw(ctx, world);
  requestAnimationFrame(() => {
    draw(ctx, world);
    window.__shotReady = true;
  });
} else {
  world = createWorld(seed);
  requestAnimationFrame(frame);
}

function inside(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function startMatch() {
  audio.unlock();
  world.screen = 'playing';
  audio.whistle();
}

function restartMatch() {
  world = createWorld(seed);
  world.screen = 'playing';
  audio.whistle();
}

function consumeEvents() {
  for (const ev of world.events) {
    if (ev.type === 'kick') audio.kick(ev.power);
    else if (ev.type === 'post') audio.post();
    else if (ev.type === 'goal') { audio.cheer(); audio.whistle(); }
    else if (ev.type === 'whistle') audio.whistle(ev.long);
  }
  world.events.length = 0;
}

function stepOnce() {
  // Global keys.
  if (input.mutePressed()) {
    const muted = audio.toggleMute();
    statusEl.textContent = muted ? 'Harbor Cup Soccer — muted (M to unmute)' : 'Harbor Cup Soccer — Harbor FC vs Ember FC';
  }

  if (world.screen === 'title') {
    if (input.mouse.clicked) {
      const { x, y } = input.mouse;
      audio.unlock();
      if (inside(x, y, UI.kickOff)) startMatch();
      else if (inside(x, y, UI.howTo)) world.showHelp = !world.showHelp;
    } else if (input.passPressed() || input.shootKeyPressed()) {
      startMatch();
    }
    input.endStep();
    return;
  }

  if (world.screen === 'paused') {
    if (input.pausePressed()) world.screen = 'playing';
    else if (input.restartPressed()) restartMatch();
    input.endStep();
    return;
  }

  if (world.screen === 'fulltime') {
    if (input.restartPressed()) restartMatch();
    input.endStep();
    return;
  }

  if (world.screen === 'playing' && input.pausePressed()) {
    world.screen = 'paused';
    input.endStep();
    return;
  }

  // Live play.
  if (world.screen === 'playing') {
    // Pass.
    if (input.passPressed() && world.ball.owner && world.ball.owner.team === 'home') {
      doPass(world);
    }
    // Shoot: hold mouse or J to charge, release to shoot.
    const carrier = world.ball.owner;
    const mouse = input.mouse;
    const holding = (mouse.down || input.shootKeyHeld()) && carrier && carrier.team === 'home';
    if (holding && !world.charging) {
      world.charging = true;
      world.charge = 0;
      world.chargeFrom = mouse.down ? { x: mouse.x, y: mouse.y } : null;
    }
    if (world.charging) {
      if (holding) {
        world.charge = Math.min(1, world.charge + 1 / CONFIG.player.chargeSteps);
        if (mouse.down) world.chargeFrom = { x: mouse.x, y: mouse.y };
      } else {
        const target = world.chargeFrom || goalTarget('home');
        doShoot(world, target.x, target.y, world.charge);
        world.charging = false;
        world.charge = 0;
      }
    }
    stepAI(world, false);
    if (world._aiPass) doPass(world);
    if (world._aiShoot) {
      const s = world._aiShoot;
      doShoot(world, s.x, s.y, s.charge);
    }
  }

  stepWorld(world, input);
  consumeEvents();
  input.endStep();
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= 1000 / 60 && steps < 5) {
    stepOnce();
    acc -= 1000 / 60;
    steps++;
  }
  if (steps === 5) acc = 0;
  draw(ctx, world);
  updateStatus();
}

function updateStatus() {
  let text;
  if (world.screen === 'title') text = 'Harbor Cup Soccer — click KICK OFF or press Space';
  else if (world.screen === 'paused') text = 'Paused — P to resume · R to restart';
  else if (world.screen === 'fulltime') text = `Full time: Harbor FC ${world.scoreHome} – ${world.scoreAway} Ember FC — press R for rematch`;
  else if (world.screen === 'goal') text = `GOAL! Harbor FC ${world.scoreHome} – ${world.scoreAway} Ember FC`;
  else text = `Harbor FC ${world.scoreHome} – ${world.scoreAway} Ember FC · WASD move · Space pass · Click shoot · Shift sprint`;
  if (audio.isMuted()) text += ' · muted';
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}
