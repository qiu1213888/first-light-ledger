// fish-art.js — every fish is drawn in code, species by species: body shape,
// pattern and fins come from config.js, the tail beat from the clock.
// `facing` is 1 (head right) or -1 (head left); `len` is nose-to-tail pixels.

export function drawFish(ctx, species, x, y, len, facing, t, opts = {}) {
  const wiggle = Math.sin(t * (opts.swimSpeed ?? 6) + (opts.phase ?? 0));
  const bodyH = len * (species.pattern === 'eel' ? 0.16 : species.pattern === 'pike' ? 0.24 : 0.36);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate((opts.tilt ?? 0) + wiggle * 0.03);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.shadow) ctx.filter = 'brightness(0.35) saturate(0.4)';

  const half = len / 2;
  const tailSwing = wiggle * len * 0.09;

  // Tail fin, swept by the swim beat.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-half * 0.78, 0);
  ctx.quadraticCurveTo(-half * 1.08, -bodyH * 0.75 + tailSwing, -half * 1.16, -bodyH * 0.95 + tailSwing);
  ctx.quadraticCurveTo(-half * 1.0, tailSwing * 0.6, -half * 1.16, bodyH * 0.95 + tailSwing);
  ctx.quadraticCurveTo(-half * 1.08, bodyH * 0.75 + tailSwing, -half * 0.78, 0);
  ctx.fill();

  // Body: a pointed ellipse, fuller toward the head.
  const grad = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.55, species.body);
  grad.addColorStop(1, species.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(half, 0);
  ctx.bezierCurveTo(half * 0.55, -bodyH * 0.62, -half * 0.45, -bodyH * 0.55, -half * 0.88, tailSwing * 0.35);
  ctx.bezierCurveTo(-half * 0.45, bodyH * 0.55, half * 0.55, bodyH * 0.62, half, 0);
  ctx.fill();

  // Dorsal fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(half * 0.18, -bodyH * 0.48);
  ctx.quadraticCurveTo(-half * 0.1, -bodyH * 0.95, -half * 0.42, -bodyH * 0.42);
  ctx.quadraticCurveTo(-half * 0.1, -bodyH * 0.34, half * 0.18, -bodyH * 0.48);
  ctx.fill();

  drawPattern(ctx, species, half, bodyH, wiggle);

  // Pectoral fin, fanning as it swims.
  ctx.fillStyle = species.fin;
  ctx.globalAlpha *= 0.85;
  ctx.beginPath();
  ctx.moveTo(half * 0.32, bodyH * 0.16);
  ctx.quadraticCurveTo(half * 0.05, bodyH * (0.55 + wiggle * 0.12), -half * 0.08, bodyH * 0.3);
  ctx.quadraticCurveTo(half * 0.12, bodyH * 0.08, half * 0.32, bodyH * 0.16);
  ctx.fill();
  ctx.globalAlpha = opts.alpha ?? 1;

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath();
  ctx.arc(half * 0.52, 0, bodyH * 0.34, -1.1, 1.1);
  ctx.stroke();
  const eyeR = Math.max(1.6, len * 0.035);
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath(); ctx.arc(half * 0.72, -bodyH * 0.14, eyeR * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16202a';
  ctx.beginPath(); ctx.arc(half * 0.74, -bodyH * 0.14, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(half * 0.77, -bodyH * 0.2, eyeR * 0.4, 0, Math.PI * 2); ctx.fill();

  // Mouth, open when hooked.
  ctx.strokeStyle = 'rgba(20,30,40,0.55)';
  ctx.lineWidth = Math.max(1, len * 0.016);
  ctx.beginPath();
  if (opts.hooked) ctx.arc(half * 0.94, bodyH * 0.05, len * 0.045, 0, Math.PI * 2);
  else { ctx.moveTo(half * 0.99, bodyH * 0.04); ctx.quadraticCurveTo(half * 0.88, bodyH * 0.1, half * 0.8, bodyH * 0.05); }
  ctx.stroke();

  ctx.restore();
}

function drawPattern(ctx, species, half, bodyH, wiggle) {
  ctx.save();
  // Clip markings to the body silhouette.
  ctx.beginPath();
  ctx.moveTo(half, 0);
  ctx.bezierCurveTo(half * 0.55, -bodyH * 0.62, -half * 0.45, -bodyH * 0.55, -half * 0.88, wiggle * half * 0.06);
  ctx.bezierCurveTo(-half * 0.45, bodyH * 0.55, half * 0.55, bodyH * 0.62, half, 0);
  ctx.clip();
  const ink = 'rgba(24,36,44,0.4)';
  if (species.pattern === 'stripes' || species.pattern === 'bars') {
    ctx.fillStyle = ink;
    const n = species.pattern === 'bars' ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const bx = half * 0.45 - i * half * 0.22;
      ctx.beginPath();
      ctx.ellipse(bx, 0, half * 0.05, bodyH * 0.55, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'scales' || species.pattern === 'mirror') {
    ctx.strokeStyle = species.pattern === 'mirror' ? 'rgba(255,255,255,0.75)' : 'rgba(90,50,20,0.45)';
    ctx.lineWidth = Math.max(1, half * 0.02);
    for (let row = -2; row <= 2; row++) {
      for (let col = 0; col < 7; col++) {
        const cx = half * 0.5 - col * half * 0.19 + (row % 2) * half * 0.09;
        const cy = row * bodyH * 0.2;
        ctx.beginPath();
        ctx.arc(cx, cy, half * 0.11, -0.4, Math.PI * 0.75);
        ctx.stroke();
      }
    }
    if (species.pattern === 'mirror') {
      const shine = ctx.createLinearGradient(-half, -bodyH, half, bodyH);
      shine.addColorStop(0, 'rgba(255,255,255,0)');
      shine.addColorStop(0.5, 'rgba(255,255,255,0.4)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shine;
      ctx.fillRect(-half, -bodyH, half * 2, bodyH * 2);
    }
  } else if (species.pattern === 'spots' || species.pattern === 'pike') {
    ctx.fillStyle = species.pattern === 'pike' ? 'rgba(220,245,220,0.65)' : ink;
    const spots = [[0.35, -0.2], [0.1, 0.12], [-0.15, -0.28], [-0.4, 0.05], [-0.62, -0.15], [0.28, 0.28], [-0.05, -0.05], [-0.5, 0.3]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.ellipse(half * sx, bodyH * sy, half * 0.055, bodyH * 0.09, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'koi') {
    ctx.fillStyle = '#e2603c';
    const patches = [[0.42, -0.18, 0.16], [-0.05, 0.2, 0.2], [-0.5, -0.22, 0.14], [0.05, -0.32, 0.11]];
    for (const [px, py, pr] of patches) {
      ctx.beginPath();
      ctx.ellipse(half * px, bodyH * py, half * pr, bodyH * pr * 1.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'eel') {
    ctx.strokeStyle = 'rgba(210,230,230,0.5)';
    ctx.lineWidth = Math.max(1, bodyH * 0.09);
    ctx.beginPath();
    ctx.moveTo(half * 0.7, -bodyH * 0.12);
    ctx.quadraticCurveTo(0, bodyH * 0.25, -half * 0.85, -bodyH * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

// A small silhouette for the logbook: same fish, no detail needed.
export function drawFishIcon(ctx, species, x, y, len) {
  drawFish(ctx, species, x, y, len, 1, 0.6, { swimSpeed: 0 });
}
