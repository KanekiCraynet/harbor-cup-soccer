// Harbor Cup Soccer — everything on screen: pitch, goals, players, ball,
// crowd, scoreboard, clock, banners, and the title / pause / full-time screens.
import { CONFIG } from './config.js';
import { GOAL_TOP, GOAL_BOTTOM, GOAL_MID_Y, clockText, halfLabel, winnerText } from './world.js';

const P = CONFIG.pitch;
const G = CONFIG.goal;

// Button rectangles the title screen leaves here for main.js click handling.
export const UI = {
  kickOff: { x: 0, y: 0, w: 0, h: 0 },
  howTo: { x: 0, y: 0, w: 0, h: 0 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect(P.x + (i * P.w) / stripes, P.y, P.w / stripes, P.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(P.x + P.w / 2, P.y);
  ctx.lineTo(P.x + P.w / 2, P.y + P.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const bx = side === 0 ? P.x : P.x + P.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), P.y + 130, 150, P.h - 260);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), P.y + 210, 62, P.h - 420);
    ctx.beginPath();
    ctx.arc(bx + dir * 108, P.y + P.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? P.x : P.x + P.w;
    for (const cy of [P.y, P.y + P.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? P.x - G.depth : P.x + P.w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, GOAL_TOP, G.depth, GOAL_BOTTOM - GOAL_TOP);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let x = gx + 6; x < gx + G.depth; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, GOAL_TOP); ctx.lineTo(x, GOAL_BOTTOM); ctx.stroke();
    }
    for (let y = GOAL_TOP + 8; y < GOAL_BOTTOM; y += 10) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + G.depth, y); ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, GOAL_TOP, G.depth, GOAL_BOTTOM - GOAL_TOP);
    ctx.fillStyle = '#f8fafc';
    for (const py of [GOAL_TOP, GOAL_BOTTOM]) {
      ctx.beginPath();
      ctx.arc(side === 0 ? P.x : P.x + P.w, py, G.postRadius + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrowd(ctx, world) {
  for (const fan of world.crowd) {
    const jump = world.excitement > 0 ? Math.sin(world.clockSteps * 0.5 + fan.phase) * 9 * world.excitement : 0;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stands backdrop: a soft dark band so the dots read as a crowd.
  // (Drawn first in practice: this pass only adds the front row rail.)
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(P.x - 74, P.y - 66, P.w + 148, P.h + 132);
}

function drawPlayers(ctx, world) {
  for (const p of world.players) {
    const team = CONFIG.teams[p.team];
    const color = p.role === 'gk' ? team.keeper : team.color;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit circle + trim ring.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Controlled-player ring.
    if (p === world.controlled && world.screen === 'playing') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina bar under the controlled player.
      const w = 36;
      const frac = p.stamina / CONFIG.player.staminaMax;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, p.y + 24, w, 6);
      ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#ef4444';
      ctx.fillRect(p.x - w / 2 + 1, p.y + 25, (w - 2) * frac, 4);
    }
    // Shirt number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const lift = b.z;
  // Shadow shrinks as the ball rises.
  const shR = Math.max(3, 9 - lift * 0.25);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, shR, shR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself grows while airborne.
  const r = 9 + lift * 0.28;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, 3, 0, Math.PI * 2);
  ctx.fill();
  // Shot-charge arc around the ball while the player holds a shot.
  if (world.charging && world.ball.owner && world.ball.owner.team === 'home') {
    ctx.strokeStyle = world.charge > 0.66 ? '#ef4444' : world.charge > 0.33 ? '#facc15' : '#4ade80';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, 17, -Math.PI / 2, -Math.PI / 2 + world.charge * Math.PI * 2);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, world) {
  const home = CONFIG.teams.home;
  const away = CONFIG.teams.away;
  const cx = 640;
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  rr(ctx, cx - 250, 6, 500, 56, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  rr(ctx, cx - 250, 6, 500, 56, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = home.color;
  ctx.fillText(home.name.toUpperCase(), cx - 158, 24);
  ctx.fillStyle = away.color;
  ctx.fillText(away.name.toUpperCase(), cx + 158, 24);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${world.scoreHome}  –  ${world.scoreAway}`, cx, 24);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`${clockText(world)}  ·  ${halfLabel(world)}`, cx, 48);
}

function drawBanner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  rr(ctx, 390, 300, 500, 120, 16);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  rr(ctx, 390, 300, 500, 120, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(text, 640, 342);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(sub, 640, 388);
  }
}

function drawHelpLine(ctx, world) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Space pass · Click / J shoot (hold to charge) · Shift sprint · P pause · M mute', 640, 786);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,15,30,0.62)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOR CUP', 640, 210);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('SOCCER', 640, 262);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('Five-a-side street soccer · Harbor FC vs Ember FC · 2-minute match', 640, 308);
  // Buttons.
  const bw = 260;
  const bh = 58;
  UI.kickOff = { x: 640 - bw / 2, y: 350, w: bw, h: bh };
  UI.howTo = { x: 640 - bw / 2, y: 424, w: bw, h: bh };
  ctx.fillStyle = '#2563eb';
  rr(ctx, UI.kickOff.x, UI.kickOff.y, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('KICK OFF', 640, 386);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, UI.howTo.x, UI.howTo.y, bw, bh, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  rr(ctx, UI.howTo.x, UI.howTo.y, bw, bh, 12);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText('HOW TO PLAY', 640, 460);
  if (world.showHelp) {
    ctx.fillStyle = 'rgba(15,23,42,0.95)';
    rr(ctx, 340, 510, 600, 190, 14);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      'Move ......... WASD or arrow keys (nearest blue player)',
      'Pass ......... Space or K — to the best-placed mate',
      'Shoot ........ Left click or J — hold to charge power',
      'Sprint ....... Hold Shift (drains stamina)',
      'Pause ........ P      Mute ........ M      Rematch ........ R',
      'First to the final whistle wins. Good luck, Harbor!',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 370, 544 + i * 26));
    ctx.textAlign = 'center';
  }
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,15,30,0.6)';
  ctx.fillRect(0, 0, 1280, 800);
  drawBanner(ctx, 'PAUSED', 'P to resume · R to restart the match');
}

function drawFulltime(ctx, world) {
  ctx.fillStyle = 'rgba(10,15,30,0.68)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(15,23,42,0.96)';
  rr(ctx, 340, 190, 600, 380, 18);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  rr(ctx, 340, 190, 600, 380, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 248);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Harbor FC  ${world.scoreHome} – ${world.scoreAway}  Ember FC`, 640, 316);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(winnerText(world), 640, 362);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`Shots: Harbor ${world.shotsHome} · Ember ${world.shotsAway}`, 640, 412);
  ctx.fillText(`Passes: Harbor ${world.passesHome} · Ember ${world.passesAway}`, 640, 444);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R for rematch', 640, 508);
}

export function draw(ctx, world) {
  // Outer ground + stands.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 1280, 800);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world);
  if (world.screen === 'paused') drawPause(ctx);
  if (world.screen === 'goal') {
    const scorer = world.lastScorer === 'home' ? 'Harbor FC' : 'Ember FC';
    drawBanner(ctx, 'GOAL!', `${scorer} score — ${world.scoreHome} : ${world.scoreAway}`);
  }
  if (world.screen === 'fulltime') drawFulltime(ctx, world);
  if (world.screen === 'playing') drawHelpLine(ctx, world);
}
