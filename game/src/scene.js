// scene.js — painting the lake: sky that follows the clock, a jetty, the
// angler, a rod that bends under load, and water you can see into.
// The rules live in main.js; this file only turns state into pixels.

import { VIEW } from './config.js';
import { drawFish } from './fish-art.js';

export const DOCK = { deckY: VIEW.waterY - 26, handX: 198, handY: VIEW.waterY - 78 };

// Where the rod tip sits: aim angle while casting, dragged down by tension
// while a fish is on. The line always starts here.
export function rodTip(state) {
  const bend = state.tension * 0.55;
  const angle = state.aimAngle + bend * 0.9;
  const len = 168 - bend * 34;
  return {
    x: DOCK.handX + Math.cos(angle) * len,
    y: DOCK.handY + Math.sin(angle) * len,
    angle,
  };
}

export function drawScene(ctx, state, t) {
  drawSky(ctx, state, t);
  drawFarShore(ctx, state, t);
  drawWater(ctx, state, t);
  drawUnderwater(ctx, state, t);
  drawJetty(ctx, state, t);
  drawAngler(ctx, state, t);
  drawLineAndBobber(ctx, state, t);
  drawParticles(ctx, state);
  if (state.mode === 'charging' || state.mode === 'aim') drawCastGuide(ctx, state, t);
  if (state.mode === 'bite') drawBiteMarker(ctx, state, t);
  if (state.mode === 'fight') drawTensionMeter(ctx, state, t);
  if (state.mode === 'charging') drawPowerMeter(ctx, state);
}

function drawSky(ctx, state, t) {
  const [top, mid, low] = state.phase.sky;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.waterY);
  grad.addColorStop(0, top);
  grad.addColorStop(0.62, mid);
  grad.addColorStop(1, low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.waterY + 2);

  // Sun travelling its arc; at the day's ends it kisses the water.
  const dayFrac = (state.clock - 5.5) / 14;
  const sunX = 120 + dayFrac * (VIEW.width - 240);
  const sunY = VIEW.waterY - 24 - Math.sin(Math.PI * Math.min(1, Math.max(0, dayFrac))) * 210;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,236,190,0.95)');
  glow.addColorStop(0.25, 'rgba(255,205,140,0.45)');
  glow.addColorStop(1, 'rgba(255,205,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98f';
  ctx.beginPath(); ctx.arc(sunX, sunY, 21, 0, Math.PI * 2); ctx.fill();
  state.sunX = sunX;

  // Clouds: slow rounded banks, tinted by the hour.
  ctx.fillStyle = 'rgba(255,244,230,0.5)';
  const clouds = [[150, 62, 1], [430, 40, 0.75], [700, 78, 1.15], [850, 44, 0.6]];
  for (const [cx, cy, s] of clouds) {
    const drift = ((t * 4 * s + cx) % (VIEW.width + 260)) - 130;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(drift + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Birds heading home, more of them at last light.
  ctx.strokeStyle = 'rgba(30,38,58,0.75)';
  ctx.lineWidth = 2;
  const birds = state.phase.id === 'dusk' || state.phase.id === 'dawn' ? 6 : 3;
  for (let i = 0; i < birds; i++) {
    const bx = ((t * 22 + i * 170) % (VIEW.width + 120)) - 60;
    const by = 58 + (i % 3) * 26 + Math.sin(t * 1.4 + i) * 5;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
    ctx.stroke();
  }
}

function drawFarShore(ctx, state, t) {
  // Two ridges of hills, then a pine treeline, then mist on the water.
  ridge(ctx, VIEW.waterY - 96, 46, 'rgba(64,84,110,0.55)', 0.7);
  ridge(ctx, VIEW.waterY - 58, 34, 'rgba(46,72,78,0.8)', 1.7);
  ctx.fillStyle = '#274b46';
  for (let x = -10; x < VIEW.width + 20; x += 26) {
    const h = 34 + 22 * Math.abs(Math.sin(x * 0.37));
    pine(ctx, x + Math.sin(x) * 4, VIEW.waterY - 4, h);
  }
  ctx.fillStyle = 'rgba(240,238,228,0.16)';
  for (let i = 0; i < 3; i++) {
    const my = VIEW.waterY - 16 + i * 9;
    const off = Math.sin(t * 0.12 + i * 2.1) * 40;
    ctx.beginPath();
    ctx.ellipse(VIEW.width / 2 + off, my, VIEW.width * 0.55, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function ridge(ctx, baseY, amp, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.waterY);
  for (let x = 0; x <= VIEW.width; x += 24) {
    const y = baseY - Math.abs(Math.sin(x * 0.006 + seed)) * amp - Math.sin(x * 0.021 + seed * 3) * 9;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width, VIEW.waterY);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + h * 0.3, baseY);
  ctx.lineTo(x - h * 0.3, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, baseY - h * 1.18);
  ctx.lineTo(x + h * 0.2, baseY - h * 0.45);
  ctx.lineTo(x - h * 0.2, baseY - h * 0.45);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, VIEW.waterY, 0, VIEW.height);
  const dusk = state.phase.id === 'dusk' || state.phase.id === 'dawn';
  grad.addColorStop(0, dusk ? '#3d6a7d' : '#4d8aa5');
  grad.addColorStop(0.35, dusk ? '#2c5468' : '#35708c');
  grad.addColorStop(1, '#173d52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIEW.waterY, VIEW.width, VIEW.height - VIEW.waterY);

  // The sun's glitter path.
  const sx = state.sunX ?? VIEW.width * 0.7;
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = VIEW.waterY + 6 + row * 150;
    const spread = 14 + row * 120;
    const wob = Math.sin(t * 2.2 + i * 1.9) * spread * 0.35;
    const w = 12 + row * 46 + Math.sin(t * 3 + i) * 8;
    ctx.fillStyle = `rgba(255,${205 + Math.floor(row * 30)},150,${0.34 - row * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(sx + wob, y, w, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Surface ripples, two speeds.
  ctx.strokeStyle = 'rgba(235,248,250,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const y = VIEW.waterY + 8 + (i * 37) % 210;
    const x = ((i * 173 + t * (9 + (i % 4) * 5)) % (VIEW.width + 90)) - 45;
    const len = 22 + (i % 5) * 11;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 2.4, x + len, y);
    ctx.stroke();
  }
}

function drawUnderwater(ctx, state, t) {
  // Light shafts slanting down.
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffeec4';
  for (let i = 0; i < 5; i++) {
    const x = 260 + i * 150 + Math.sin(t * 0.3 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.waterY);
    ctx.lineTo(x + 54, VIEW.waterY);
    ctx.lineTo(x + 130, VIEW.height);
    ctx.lineTo(x + 30, VIEW.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Lake bed: sand shelf, stones, weed beds that sway.
  ctx.fillStyle = '#27505c';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= VIEW.width; x += 32) {
    ctx.lineTo(x, VIEW.height - 26 - Math.sin(x * 0.012) * 14 - (x > 620 ? (x - 620) * 0.03 : 0));
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d6570';
  for (const [rx, ry, rr] of [[330, 606, 26], [560, 618, 34], [790, 600, 22], [150, 620, 30]]) {
    ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(74,140,102,0.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const bx = 40 + i * 42 + Math.sin(i * 7.3) * 12;
    const bh = 44 + (i % 5) * 15;
    const sway = Math.sin(t * 0.9 + i * 1.3) * 9;
    ctx.beginPath();
    ctx.moveTo(bx, VIEW.height - 18);
    ctx.quadraticCurveTo(bx + sway * 0.4, VIEW.height - 18 - bh * 0.6, bx + sway, VIEW.height - 18 - bh);
    ctx.stroke();
  }

  // Ambient fish cruising their depths — shadows until one takes the bait.
  for (const fish of state.ambient) {
    drawFish(ctx, fish.species, fish.x, fish.y, fish.len, fish.facing, t, {
      alpha: fish.interested ? 0.92 : 0.55, phase: fish.phase,
      swimSpeed: fish.interested ? 9 : 5,
    });
  }
  // The hooked fish, fully lit, fighting at the end of the line.
  if (state.hooked) {
    const h = state.hooked;
    drawFish(ctx, h.species, h.x, h.y, h.len, h.facing, t, {
      hooked: true, swimSpeed: 13, tilt: h.tilt, phase: 1.3,
    });
  }

  // Reeds and lily pads at the near shore.
  ctx.strokeStyle = '#3f7a52';
  ctx.lineWidth = 3.4;
  for (let i = 0; i < 12; i++) {
    const bx = 6 + i * 9;
    const bh = 66 + (i % 4) * 17;
    const sway = Math.sin(t * 0.8 + i) * 4;
    ctx.beginPath();
    ctx.moveTo(bx, VIEW.waterY + 34);
    ctx.quadraticCurveTo(bx + sway, VIEW.waterY + 34 - bh * 0.6, bx + sway * 1.6, VIEW.waterY + 34 - bh);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#7a5230';
      ctx.beginPath();
      ctx.ellipse(bx + sway * 1.6, VIEW.waterY + 30 - bh, 3.4, 10, sway * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const [lx, ly, lr] of [[858, VIEW.waterY + 26, 26], [812, VIEW.waterY + 44, 18], [896, VIEW.waterY + 52, 15]]) {
    ctx.fillStyle = '#4d8a5c';
    ctx.beginPath(); ctx.ellipse(lx, ly, lr, lr * 0.34, 0, 0.25, Math.PI * 2 - 0.25); ctx.fill();
    ctx.fillStyle = '#f2b8c6';
    ctx.beginPath(); ctx.arc(lx + 4, ly - 4, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawJetty(ctx, state, t) {
  const y = DOCK.deckY;
  // Posts going into the water.
  ctx.fillStyle = '#4c3826';
  for (const px of [36, 118, 200, 262]) ctx.fillRect(px, y + 6, 11, 74);
  // Planks with grain and gaps.
  for (let i = 0; i < 9; i++) {
    const px = 8 + i * 32;
    ctx.fillStyle = i % 2 ? '#7d5a38' : '#8a653f';
    ctx.fillRect(px, y, 30, 13);
    ctx.strokeStyle = 'rgba(60,40,22,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 3, y + 4 + (i % 3)); ctx.lineTo(px + 27, y + 5 + (i % 3));
    ctx.moveTo(px + 3, y + 9); ctx.lineTo(px + 27, y + 8 + (i % 2));
    ctx.stroke();
  }
  ctx.fillStyle = '#5d422a';
  ctx.fillRect(4, y + 13, 292, 7);
  // The creel basket and a lantern waiting for dusk.
  ctx.fillStyle = '#a97c46';
  ctx.beginPath();
  ctx.moveTo(52, y); ctx.lineTo(58, y - 26); ctx.lineTo(96, y - 26); ctx.lineTo(102, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.7)';
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(54 + i * 2, y - i * 6.5); ctx.lineTo(100 - i * 2, y - i * 6.5); ctx.stroke();
  }
  if (state.creelCount > 0) {
    ctx.fillStyle = '#d9e4e2';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`×${state.creelCount}`, 77, y - 32);
  }
  const lampGlow = state.phase.id === 'dusk' || state.phase.id === 'dawn' ? 0.85 : 0.25;
  const lg = ctx.createRadialGradient(278, y - 34, 2, 278, y - 34, 46);
  lg.addColorStop(0, `rgba(255,214,140,${lampGlow})`);
  lg.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(232, y - 80, 92, 92);
  ctx.strokeStyle = '#3c2c1c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(278, y); ctx.lineTo(278, y - 48); ctx.stroke();
  ctx.fillStyle = '#ffd98f';
  ctx.fillRect(271, y - 44, 14, 17);
  ctx.strokeStyle = '#3c2c1c';
  ctx.lineWidth = 2;
  ctx.strokeRect(271, y - 44, 14, 17);
}

function drawAngler(ctx, state, t) {
  const x = 168;
  const feetY = DOCK.deckY;
  const lean = state.mode === 'fight' ? -state.tension * 9 : state.mode === 'charging' ? 5 : 0;
  const bob = Math.sin(t * 1.6) * 1.2;
  ctx.save();
  ctx.translate(x + lean * 0.4, feetY + bob * 0.3);
  ctx.rotate(lean * 0.004);
  // Legs and boots.
  ctx.fillStyle = '#3d4a5c';
  ctx.fillRect(-11, -46, 9, 44);
  ctx.fillRect(3, -46, 9, 44);
  ctx.fillStyle = '#2c241c';
  ctx.fillRect(-13, -4, 14, 5);
  ctx.fillRect(2, -4, 14, 5);
  // Coat, in the keeper's rust red.
  ctx.fillStyle = '#a34a36';
  ctx.beginPath();
  ctx.moveTo(-14, -46);
  ctx.quadraticCurveTo(-16, -84, -6, -92);
  ctx.lineTo(10, -92);
  ctx.quadraticCurveTo(17, -80, 14, -46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8c3e2d';
  ctx.fillRect(-14, -52, 28, 6);
  // Scarf fluttering.
  ctx.strokeStyle = '#e0b45c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -90);
  ctx.quadraticCurveTo(-22, -86 + Math.sin(t * 3) * 3, -34, -76 + Math.sin(t * 3.4) * 4);
  ctx.stroke();
  // Head and wide hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(2, -102, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4f2e';
  ctx.beginPath(); ctx.ellipse(2, -109, 19, 4.6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1, -113, 10.5, 7, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a34a36';
  ctx.fillRect(-9, -112, 21, 3.4);
  // Arms reaching to the rod handle.
  ctx.strokeStyle = '#a34a36';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(6, -86); ctx.lineTo(24, -72); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -80); ctx.lineTo(17, -64); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(25, -71, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // The rod itself: a tapered curve that deepens with the bend.
  const tip = rodTip(state);
  const bend = state.tension;
  ctx.strokeStyle = '#4a3421';
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = i / 7;
    const b = (i + 1) / 7;
    const p = (u) => {
      const cx = DOCK.handX + 96;
      const cy = DOCK.handY - 96 + bend * 66;
      const x1 = (1 - u) * (1 - u) * (DOCK.handX - 14) + 2 * (1 - u) * u * cx + u * u * tip.x;
      const y1 = (1 - u) * (1 - u) * (DOCK.handY + 16) + 2 * (1 - u) * u * cy + u * u * tip.y;
      return [x1, y1];
    };
    const [x1, y1] = p(a);
    const [x2, y2] = p(b);
    ctx.lineWidth = 4.6 - i * 0.55;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  // Reel.
  ctx.fillStyle = '#c8a24a';
  ctx.beginPath(); ctx.arc(DOCK.handX + 4, DOCK.handY + 12, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4f2e';
  ctx.beginPath(); ctx.arc(DOCK.handX + 4, DOCK.handY + 12, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawLineAndBobber(ctx, state, t) {
  const tip = rodTip(state);
  const target = state.hooked
    ? { x: state.hooked.x + state.hooked.facing * state.hooked.len * 0.48, y: state.hooked.y }
    : state.bobber.visible ? state.bobber : null;
  if (target) {
    const sag = state.mode === 'fight' ? 2 : 26;
    ctx.strokeStyle = state.mode === 'fight' && state.tension > 0.78
      ? 'rgba(255,120,90,0.95)' : 'rgba(250,252,248,0.85)';
    ctx.lineWidth = state.mode === 'fight' ? 1.8 : 1.3;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
    ctx.stroke();
  }
  if (state.bobber.visible && !state.hooked) {
    const b = state.bobber;
    // Ripples spreading from where it sits.
    for (let i = 0; i < 3; i++) {
      const phase = ((t * 0.55 + i / 3) % 1);
      ctx.strokeStyle = `rgba(240,250,250,${0.5 * (1 - phase)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(b.x, VIEW.waterY + 3, 8 + phase * 44, 2.6 + phase * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const dip = b.dip * 9 + Math.sin(t * 2.4) * 1.6;
    ctx.fillStyle = '#e2483a';
    ctx.beginPath(); ctx.arc(b.x, VIEW.waterY - 3 + dip, 6.4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath(); ctx.arc(b.x, VIEW.waterY - 3 + dip, 6.4, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#8c2f24';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x, VIEW.waterY - 9 + dip); ctx.lineTo(b.x, VIEW.waterY - 16 + dip); ctx.stroke();
    // The baited hook hanging below, visible in the clear water.
    ctx.strokeStyle = 'rgba(240,244,240,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(b.x, VIEW.waterY + 2 + dip); ctx.lineTo(b.x + 2, b.hookY); ctx.stroke();
    ctx.fillStyle = state.bait.id === 'spoon' ? '#e8eef2' : state.bait.id === 'cricket' ? '#5c6e35' : '#c96a7a';
    ctx.beginPath(); ctx.ellipse(b.x + 3, b.hookY + 3, 5, 3.4, 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCastGuide(ctx, state, t) {
  // Dotted arc showing where this power will land, ring at the splash point.
  const pts = state.castArc;
  if (!pts || pts.length < 2) return;
  ctx.fillStyle = 'rgba(255,246,220,0.9)';
  pts.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill();
  });
  const land = pts[pts.length - 1];
  const pulse = 12 + Math.sin(t * 5) * 3;
  ctx.strokeStyle = 'rgba(255,246,220,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(land.x, VIEW.waterY + 3, pulse, pulse * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,246,220,0.95)';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(land.zone, land.x, VIEW.waterY - 14);
}

function drawBiteMarker(ctx, state, t) {
  const b = state.bobber;
  const bounce = Math.abs(Math.sin(t * 9)) * 8;
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(b.x, VIEW.waterY - 52 - bounce, 17, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a2d12';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', b.x, VIEW.waterY - 43 - bounce);
}

function meterFrame(ctx, x, y, w, h, label) {
  ctx.fillStyle = 'rgba(18,28,38,0.72)';
  roundRect(ctx, x - 10, y - 26, w + 20, h + 54, 10);
  ctx.fill();
  ctx.fillStyle = '#f2e8d2';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 9);
}

function drawTensionMeter(ctx, state, t) {
  const x = 300, y = 44, w = 420, h = 18;
  meterFrame(ctx, x, y, w, h, `LINE TENSION — ${state.hooked ? state.hooked.species.name : ''}`);
  // Safe band, danger at both ends: slack loses the fish, strain snaps.
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7a8a99');
  grad.addColorStop(0.16, '#69b36a');
  grad.addColorStop(0.68, '#69b36a');
  grad.addColorStop(0.85, '#e8b13e');
  grad.addColorStop(1, '#e2483a');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  const nx = x + Math.min(1, Math.max(0, state.tension)) * w;
  ctx.fillStyle = '#fffdf4';
  ctx.strokeStyle = '#22303e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nx, y - 5); ctx.lineTo(nx + 7, y + h + 6); ctx.lineTo(nx - 7, y + h + 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Distance readout under the meter.
  const dist = state.hooked ? Math.max(0, state.hooked.dist) : 0;
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`fish ${dist.toFixed(1)} m out — hold to reel, ease off when it surges`, x, y + h + 24);
  if (state.surge > 0) {
    ctx.fillStyle = '#ff9a7a';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('IT SURGES!', x + w - 96, y - 9);
  }
}

function drawPowerMeter(ctx, state) {
  const x = 300, y = 44, w = 420, h = 18;
  meterFrame(ctx, x, y, w, h, 'CAST POWER — release to throw');
  ctx.fillStyle = 'rgba(240,244,240,0.22)';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#69b36a');
  grad.addColorStop(0.7, '#e8b13e');
  grad.addColorStop(1, '#e2603c');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(10, state.power * w), h, 8); ctx.fill();
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('farther casts reach deeper, heavier fish', x, y + h + 24);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
