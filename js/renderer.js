// High-Resolution Articulated Multi-Pose Sprite, Giant Mecha-Rex & Crystal Unicorn, Starburst Clash & MvC HUD Renderer

import { GAME_WIDTH, GAME_HEIGHT, GROUND_Y, CHARACTERS } from './config.js';
import { ASSETS } from './assets.js';

// Pick the right dedicated action-pose sprite for the fighter's current state & frame phase
function pickPoseSprite(charId, state, attackProg) {
  const idle = ASSETS.sprites[`${charId}_idle`];
  const punch = ASSETS.sprites[`${charId}_punch`] || idle;
  const kick = ASSETS.sprites[`${charId}_kick`] || idle;
  const jump = ASSETS.sprites[`${charId}_jump`] || idle;

  if (state === 'punch' || state === 'special1') {
    // Anticipation (0..18%) uses coiled idle; Active Strike (18..82%) snaps into full articulated punch pose!
    return attackProg >= 0.16 && attackProg <= 0.84 ? punch : idle;
  }
  if (state === 'kick' || state === 'special2') {
    return attackProg >= 0.16 && attackProg <= 0.86 ? kick : idle;
  }
  if (state === 'jump') {
    return jump;
  }
  if (state === 'hyper') {
    return punch || jump || idle;
  }
  return idle;
}

// Draw an articulated two-segment sprite (upper torso/head + lower hips/legs) so walking & breathing have real joint sway!
function drawArticulatedIdleOrWalk(ctx, sprite, drawW, drawH, time, isWalking, playerIdx) {
  const splitRatio = 0.54; // Hip/waist joint line
  const srcSplitY = Math.floor(sprite.height * splitRatio);
  const dstSplitY = drawH * splitRatio;

  const phase = time * (isWalking ? 17 : 6.2) + playerIdx * 2.1;
  const stride = Math.sin(phase);
  const bob = isWalking ? Math.abs(stride) * 11 : Math.sin(phase) * 3.5;

  // Lower body (hips & legs) with subtle stride shear
  ctx.save();
  const legShear = isWalking ? stride * 0.14 : 0;
  ctx.transform(1, 0, legShear, 1, 0, 0);
  ctx.drawImage(
    sprite,
    0, srcSplitY - 4, sprite.width, sprite.height - (srcSplitY - 4),
    -drawW / 2, -drawH + dstSplitY - 4, drawW, drawH - dstSplitY + 4
  );
  ctx.restore();

  // Upper body (torso, arms, head) pivoting from the hip joint with independent breathing & counter-lean!
  ctx.save();
  ctx.translate(0, -drawH + dstSplitY);
  const torsoTilt = isWalking ? 0.08 + stride * 0.05 : Math.sin(phase * 0.5) * 0.025;
  const chestScaleY = 1 + Math.sin(phase) * (isWalking ? 0.03 : 0.02);
  ctx.rotate(torsoTilt);
  ctx.scale(1, chestScaleY);
  ctx.drawImage(
    sprite,
    0, 0, sprite.width, srcSplitY + 6,
    -drawW / 2, -dstSplitY - bob * 0.35, drawW, dstSplitY + 6
  );
  ctx.restore();
}

// Render high-res illustrated comic-book fighter with multi-pose articulation, anticipation, smears & afterimages!
export function drawFighter(ctx, f, time) {
  const cfg = CHARACTERS[f.charId];
  const attackProg = f.attackDuration > 0 ? 1 - f.attackTimer / f.attackDuration : 0;
  const sprite = pickPoseSprite(f.charId, f.state, attackProg);

  ctx.save();
  ctx.translate(f.x, f.y);

  // Grounded arcade shadow
  const shadowScale = Math.max(0.35, 1 - (GROUND_Y - f.y) / 380);
  ctx.save();
  ctx.translate(0, GROUND_Y - f.y + 6);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 70 * shadowScale, 15 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(f.facing, 1);

  // Consistent heroic scale across all poses
  const baseH = f.charId === 'colin' ? 255 : 214;
  // Slightly adjust height for wide horizontal poses like flying side-kick or lunging punch so proportions stay natural
  const isWidePose = (f.state === 'kick' || f.state === 'special2' || f.state === 'punch' || f.state === 'special1')
    && attackProg >= 0.16 && attackProg <= 0.86;
  const drawH = isWidePose && sprite && sprite.width > sprite.height * 1.05 ? baseH * 0.94 : baseH;
  const aspect = sprite ? sprite.width / sprite.height : 0.72;
  const drawW = drawH * aspect;

  // Anticipation -> Active Strike -> Follow-through keyframe curve
  const attackPeak = Math.sin(attackProg * Math.PI);
  const isAnticipation = (f.state === 'punch' || f.state === 'kick' || f.state === 'special1' || f.state === 'special2') && attackProg < 0.16;

  let scaleX = 1;
  let scaleY = 1;
  let offsetX = 0;
  let offsetY = 0;
  let rot = 0;

  if (f.state === 'crouch') {
    scaleY = 0.74;
    scaleX = 1.15;
    rot = 0.06;
  } else if (f.state === 'jump') {
    scaleY = 1.05;
    scaleX = 0.96;
    rot = f.vy < -3 ? -0.1 : f.vy > 3 ? 0.1 : 0;
  } else if (isAnticipation) {
    // Wind-up coil before strike!
    offsetX = -16;
    scaleX = 0.92;
    scaleY = 0.94;
    rot = -0.12;
  } else if (f.state === 'punch' || f.state === 'special1') {
    offsetX = 18 + attackPeak * 34;
    rot = attackPeak * 0.06;
    scaleX = 1.04;
  } else if (f.state === 'kick' || f.state === 'special2') {
    offsetX = 16 + attackPeak * 38;
    offsetY = -attackPeak * 28; // Athletic leap off ground during flying side-kick!
    rot = -attackPeak * 0.06;
  } else if (f.state === 'hyper') {
    offsetY = -30 - Math.sin(time * 24) * 8;
    scaleX = 1.08;
    scaleY = 1.08;
  } else if (f.state === 'hitstun') {
    offsetX = -20 + Math.sin(time * 78) * 6;
    rot = -0.24;
  } else if (f.state === 'ko') {
    offsetY = -22;
    rot = -Math.PI / 2;
  }

  // Landing squash juice (if just landed!)
  if (f.landSquash > 0) {
    scaleY *= 1 - f.landSquash * 0.18;
    scaleX *= 1 + f.landSquash * 0.16;
  }

  // Glowing Hyper / Power Aura behind fighter
  if (f.hyperAura > 0 || f.state === 'special1' || f.state === 'special2' || f.state === 'hyper') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const auraR = baseH * 0.68;
    const auraGrad = ctx.createRadialGradient(offsetX, -baseH * 0.5 + offsetY, 15, offsetX, -baseH * 0.5 + offsetY, auraR);
    auraGrad.addColorStop(0, cfg.accent);
    auraGrad.addColorStop(0.55, cfg.secondary + '88');
    auraGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(offsetX, -baseH * 0.5 + offsetY, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Classic Marvel vs. Capcom Afterimage Ghost Trail during attacks, jumps & specials!
  if (sprite && (f.state === 'punch' || f.state === 'kick' || f.state === 'special1' || f.state === 'special2' || f.state === 'hyper')) {
    for (let g = 1; g <= 2; g++) {
      ctx.save();
      ctx.globalAlpha = 0.26 / g;
      ctx.translate(offsetX - g * 24, offsetY + g * 4);
      ctx.rotate(rot * 0.6);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    }
  }

  // Main Articulated High-Res Comic Sprite
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);

  if (sprite) {
    if (f.energy >= 100 || f.state === 'hyper') {
      ctx.shadowColor = cfg.accent;
      ctx.shadowBlur = 22;
    } else if (f.state === 'hitstun') {
      ctx.filter = 'brightness(1.8) saturate(0.35)';
    }

    if (f.state === 'idle' || f.state === 'walk') {
      drawArticulatedIdleOrWalk(ctx, sprite, drawW, drawH, time, f.state === 'walk', f.playerIndex);
    } else {
      ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);
    }
    ctx.filter = 'none';
  }
  ctx.restore();

  // Dynamic Comic Speed-Arc / Impact Smear on Punch & Kick active frames!
  if ((f.state === 'punch' || f.state === 'kick') && attackProg >= 0.22 && attackProg <= 0.72) {
    ctx.save();
    const fxX = offsetX + drawW * 0.46;
    const fxY = offsetY - drawH * (f.state === 'punch' ? 0.62 : 0.52);
    // Glowing crescent motion slash
    ctx.strokeStyle = cfg.secondary;
    ctx.shadowColor = cfg.accent;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(fxX - 18, fxY, 38, -0.9, 0.9);
    ctx.stroke();
    drawComicStarburst(ctx, fxX, fxY, 22 + attackPeak * 24, cfg.accent, '#ffe066', 7);
    ctx.restore();
  }

  // Blocking Energy Shield
  if (f.state === 'block') {
    ctx.save();
    ctx.strokeStyle = cfg.secondary;
    ctx.fillStyle = 'rgba(77, 243, 255, 0.28)';
    ctx.shadowColor = cfg.secondary;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(drawW * 0.28, -baseH * 0.5, baseH * 0.48, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  // K.O. rising cartoon smoke puffs
  if (f.state === 'ko') {
    for (let i = 0; i < 4; i++) {
      const sy = -30 - ((time * 58 + i * 32) % 105);
      const sx = -10 + Math.sin(time * 4.5 + i * 2) * 16;
      ctx.fillStyle = `rgba(190, 200, 220, ${0.5 - (-sy / 210)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + i * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// Reusable comic-book spiky starburst (matches the video's dramatic clashes!)
export function drawComicStarburst(ctx, x, y, radius, outerColor, innerColor, spikes = 10) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.42;
    const a = (i * Math.PI) / spikes;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = outerColor;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#070913';
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius * 0.58 : radius * 0.22;
    const a = (i * Math.PI) / spikes + 0.15;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = innerColor;
  ctx.fill();
  ctx.restore();
}

// Draw projectiles, giant summons, and spectacular Hyper Combos!
export function drawProjectiles(ctx, projectiles, time) {
  for (const p of projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);

    if (p.kind === 'fairy') {
      drawFairyProjectile(ctx, p, time);
    } else if (p.kind === 'unicorn_lance') {
      drawUnicornLance(ctx, p, time);
    } else if (p.kind === 'unicorn_hyper') {
      drawGiantUnicornHyper(ctx, p, time);
    } else if (p.kind === 'drone_laser') {
      drawDroneLaser(ctx, p, time);
    } else if (p.kind === 'dino_chomp') {
      drawDinoChomp(ctx, p, time);
    } else if (p.kind === 'mecharex_hyper') {
      drawMechaRexHyper(ctx, p, time);
    } else if (p.kind === 'em_wave') {
      drawEmWave(ctx, p, time);
    } else if (p.kind === 'circuit_shield') {
      drawCircuitShield(ctx, p, time);
    } else if (p.kind === 'em_hyper') {
      drawEmHyperBeam(ctx, p, time);
    }
    ctx.restore();
  }
}

function drawFairyProjectile(ctx, p, time) {
  const wingFlap = Math.sin(time * 36 + p.seed) * 12;
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 38);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, p.color || '#ff66e5');
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(130, 248, 255, 0.92)';
  ctx.strokeStyle = '#ff4fd8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-12, -10 + wingFlap * 0.4, 18, 9, -0.5, 0, Math.PI * 2);
  ctx.ellipse(-10, 8 - wingFlap * 0.4, 14, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff5b8';
  ctx.beginPath();
  ctx.arc(3, -5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff4fd8';
  ctx.beginPath();
  ctx.moveTo(3, 0);
  ctx.lineTo(-6, 15);
  ctx.lineTo(11, 15);
  ctx.closePath();
  ctx.fill();
}

function drawUnicornLance(ctx, p, time) {
  const grad = ctx.createLinearGradient(-95, 0, 105, 0);
  grad.addColorStop(0, 'rgba(255, 79, 216, 0.15)');
  grad.addColorStop(0.35, '#4df3ff');
  grad.addColorStop(0.7, '#ffffff');
  grad.addColorStop(1, '#ffe066');

  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 26;
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#070913';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(112, 0);
  ctx.lineTo(-85, -30);
  ctx.lineTo(-62, 0);
  ctx.lineTo(-85, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const cols = ['#ff4fd8', '#ffe066', '#4df3ff'];
  for (let i = 0; i < 4; i++) {
    const x = -45 + i * 32;
    ctx.strokeStyle = cols[i % cols.length];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, -16 + i * 3);
    ctx.lineTo(x + 16, 16 - i * 3);
    ctx.stroke();
  }
}

function drawGiantUnicornHyper(ctx, p, time) {
  const gallopY = Math.sin(time * 22) * 18;
  const gallopRot = Math.sin(time * 22) * 0.09;

  // Massive rainbow shockwave ribbon behind unicorn
  const rainbow = ['#ff2e63', '#ff9f1c', '#ffe066', '#42f59b', '#29e7ff', '#b44dff'];
  rainbow.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(-540, -110 + i * 34, 540, 34);
  });
  ctx.globalAlpha = 1;

  const uSprite = ASSETS.sprites.unicorn;
  ctx.save();
  ctx.translate(0, gallopY);
  ctx.rotate(gallopRot);
  ctx.shadowColor = '#ff66e5';
  ctx.shadowBlur = 34;
  if (uSprite) {
    const h = 330;
    const w = h * (uSprite.width / uSprite.height);
    ctx.drawImage(uSprite, -w * 0.5, -h * 0.55, w, h);
  }
  ctx.restore();

  for (let i = 0; i < 8; i++) {
    const a = time * 8.5 + i * (Math.PI / 4);
    ctx.save();
    ctx.translate(Math.cos(a) * 180, Math.sin(a) * 105 - 15);
    drawFairyProjectile(ctx, { seed: i, color: rainbow[i % rainbow.length] }, time);
    ctx.restore();
  }
}

function drawDroneLaser(ctx, p, time) {
  ctx.shadowColor = '#ff2a2a';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ff1e38';
  ctx.fillRect(-10, -12, 92, 9);
  ctx.fillStyle = '#fff59d';
  ctx.fillRect(0, -10, 78, 4);
  ctx.fillStyle = '#ff7b00';
  ctx.fillRect(-10, 4, 78, 7);

  ctx.fillStyle = '#c8d6e8';
  ctx.strokeStyle = '#070913';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-20, -2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e6192e';
  ctx.beginPath();
  ctx.arc(-11, -2, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawDinoChomp(ctx, p, time) {
  // Uses the high-res Mecha T-Rex lunging forward in glowing cyber holographic aura!
  const rex = ASSETS.sprites.mecharex;
  if (rex) {
    ctx.save();
    const bounce = Math.sin(time * 24) * 6;
    ctx.shadowColor = '#29e7ff';
    ctx.shadowBlur = 24;
    const h = 210;
    const w = h * (rex.width / rex.height);
    ctx.drawImage(rex, -w * 0.5, -h * 0.58 + bounce, w, h);
    // Glowing red eye-laser burst
    ctx.fillStyle = '#ff1e38';
    ctx.fillRect(w * 0.25, -h * 0.24 + bounce, 180, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(w * 0.25, -h * 0.22 + bounce, 180, 4);
    ctx.restore();
    return;
  }
}

function drawMechaRexHyper(ctx, p, time) {
  // COLOSSAL HIGH-RES ILLUSTRATED ARMORED MECHA T-REX + EYE-LASERS + FLAME BREATH + SHOULDER CANNONS!
  const rex = ASSETS.sprites.mecharex;
  const stompY = Math.sin(time * 26) * 8;
  const roarTilt = Math.sin(time * 18) * 0.04;

  ctx.save();
  ctx.translate(0, stompY);
  ctx.rotate(roarTilt);

  if (rex) {
    const h = 395;
    const w = h * (rex.width / rex.height);
    ctx.shadowColor = '#ff4d00';
    ctx.shadowBlur = 28;
    ctx.drawImage(rex, -w * 0.52, -h * 0.62, w, h);

    // FIERY ROARING FLAME BREATH out of the T-Rex's roaring jaws!
    const mouthX = w * 0.36;
    const mouthY = -h * 0.2;
    ctx.save();
    ctx.shadowColor = '#ff5e00';
    ctx.shadowBlur = 32;
    const fireGrad = ctx.createLinearGradient(mouthX, mouthY, mouthX + 490, mouthY);
    fireGrad.addColorStop(0, '#ffffff');
    fireGrad.addColorStop(0.22, '#ffe066');
    fireGrad.addColorStop(0.62, '#ff4d00');
    fireGrad.addColorStop(1, 'rgba(255, 30, 0, 0.05)');
    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.moveTo(mouthX, mouthY - 22);
    ctx.lineTo(mouthX + 490, mouthY - 82 + Math.sin(time * 42) * 16);
    ctx.lineTo(mouthX + 490, mouthY + 62 + Math.cos(time * 38) * 16);
    ctx.lineTo(mouthX, mouthY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // TWIN CRIMSON EYE-LASERS sweeping across the arena!
    const eyeX = w * 0.29;
    const eyeY = -h * 0.39;
    const sweepY = Math.sin(time * 9) * 68;
    ctx.save();
    ctx.shadowColor = '#ff1e38';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = '#ff1e38';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY);
    ctx.lineTo(eyeX + 540, eyeY + 85 + sweepY);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY);
    ctx.lineTo(eyeX + 540, eyeY + 85 + sweepY);
    ctx.stroke();

    // Shoulder Twin-Cannon Plasma Blast!
    const gunX = w * 0.25;
    const gunY = -h * 0.56;
    ctx.strokeStyle = '#ff8c00';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(gunX, gunY);
    ctx.lineTo(gunX + 580, gunY + 28);
    ctx.stroke();
    ctx.strokeStyle = '#fff59d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gunX, gunY);
    ctx.lineTo(gunX + 580, gunY + 28);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawEmWave(ctx, p, time) {
  const colors = ['#00f5b8', '#ff4fd8', '#29e7ff', '#ffe066'];
  ctx.shadowColor = '#00f5b8';
  ctx.shadowBlur = 22;
  colors.forEach((c, idx) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 5.5 - idx * 0.7;
    ctx.beginPath();
    for (let x = -70; x <= 70; x += 6) {
      const y = Math.sin(x * 0.11 - time * 26 + idx * 1.4) * (28 + idx * 5);
      if (x === -70) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(32, 0, 14, 42, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCircuitShield(ctx, p, time) {
  ctx.save();
  ctx.shadowColor = '#00f5b8';
  ctx.shadowBlur = 28;
  ctx.rotate(time * 3.8);

  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 96);
  g.addColorStop(0, 'rgba(0, 245, 184, 0.45)');
  g.addColorStop(0.7, 'rgba(41, 231, 255, 0.25)');
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fill();

  for (let r = 24; r <= 88; r += 16) {
    ctx.strokeStyle = r % 32 === 0 ? '#29e7ff' : '#00f5b8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 68, Math.sin(a) * 68, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEmHyperBeam(ctx, p, time) {
  drawCircuitShield(ctx, p, time);

  const beamW = 840;
  const beamH = 175 + Math.sin(time * 48) * 16;
  const hue = (time * 440) % 360;

  const grad = ctx.createLinearGradient(0, -beamH / 2, 0, beamH / 2);
  grad.addColorStop(0, `hsla(${hue}, 100%, 55%, 0.1)`);
  grad.addColorStop(0.25, `hsla(${(hue + 80) % 360}, 100%, 58%, 0.88)`);
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(0.75, `hsla(${(hue + 200) % 360}, 100%, 58%, 0.88)`);
  grad.addColorStop(1, `hsla(${hue}, 100%, 55%, 0.1)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, -beamH / 2, beamW, beamH);

  for (let w = 0; w < 3; w++) {
    ctx.strokeStyle = `hsl(${(hue + w * 115) % 360}, 100%, 62%)`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let x = 0; x <= beamW; x += 16) {
      const y = Math.sin(x * 0.045 - time * 38 + w * 2.1) * (beamH * 0.38);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const rx = (time * 740 + i * 150) % beamW;
    ctx.strokeStyle = '#00f5b8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(rx, 0, 22, beamH * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Draw arcade particles: huge comic starburst clashes, thick black-and-orange smoke clouds, sparks & debris!
export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    if (pt.kind === 'starburst') {
      const s = 0.65 + (1 - alpha) * 0.78;
      ctx.scale(s, s);
      drawComicStarburst(ctx, 0, 0, pt.size, pt.color, '#ffffff', 12);
    } else if (pt.kind === 'smoke') {
      const s = 0.7 + (1 - alpha) * 0.9;
      ctx.scale(s, s);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#070913';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (pt.kind === 'spark') {
      ctx.rotate(pt.angle || 0);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#070913';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pt.size * 2.2, 0);
      ctx.lineTo(0, pt.size * 0.6);
      ctx.lineTo(-pt.size * 2.2, 0);
      ctx.lineTo(0, -pt.size * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (2.1 - alpha), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Draw MvC / Video-Style Arcade HUD with Corner Illustrated Portraits, Beveled Health Bars, Combo Counter & Comic Banners!
export function drawHUD(ctx, engine, time) {
  const [p1, p2] = engine.fighters;
  const c1 = CHARACTERS[p1.charId];
  const c2 = CHARACTERS[p2.charId];

  ctx.save();

  drawHudPortrait(ctx, 56, 54, 42, p1.charId, '#ff4fd8', false);
  drawHudPortrait(ctx, GAME_WIDTH - 56, 54, 42, p2.charId, '#29e7ff', true);

  drawHealthBar(ctx, 108, 24, 465, 32, p1.displayHp / p1.maxHp, p1.hp / p1.maxHp, false, c1.name, engine.roundsWon[0], '#ff4fd8');
  drawHealthBar(ctx, GAME_WIDTH - 108 - 465, 24, 465, 32, p2.displayHp / p2.maxHp, p2.hp / p2.maxHp, true, c2.name, engine.roundsWon[1], '#29e7ff');

  ctx.save();
  ctx.translate(GAME_WIDTH / 2, 46);
  ctx.fillStyle = '#121633';
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = engine.roundTimer <= 15 ? '#ff4252' : '#ffe066';
  ctx.font = 'bold 42px Bangers, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(engine.roundTimer)).padStart(2, '0'), 0, 2);
  ctx.restore();

  drawEnergyBar(ctx, 42, GAME_HEIGHT - 42, 430, 22, p1.energy / 100, false, time, 'P1 HYPER');
  drawEnergyBar(ctx, GAME_WIDTH - 42 - 430, GAME_HEIGHT - 42, 430, 22, p2.energy / 100, true, time, engine.vsCpu ? 'CPU HYPER' : 'P2 HYPER');

  if (p1.comboCount >= 2) {
    drawComboCallout(ctx, 150, 175, p1.comboCount, '#ff4fd8', time);
  }
  if (p2.comboCount >= 2) {
    drawComboCallout(ctx, GAME_WIDTH - 150, 175, p2.comboCount, '#29e7ff', time);
  }

  if (engine.hyperBanner && engine.hyperBanner.timer > 0) {
    drawHyperCutIn(ctx, engine.hyperBanner, time);
  }

  if (engine.bannerText && engine.bannerTimer > 0) {
    ctx.save();
    ctx.translate(GAME_WIDTH / 2, GAME_HEIGHT * 0.42);
    const scale = 1 + Math.sin(time * 20) * 0.05;
    ctx.scale(scale, scale);

    if (engine.bannerText === 'FIGHT!' || engine.bannerText === 'K.O.!') {
      drawComicStarburst(ctx, 0, 0, 130, 'rgba(255, 190, 46, 0.32)', 'rgba(255, 255, 255, 0.45)', 14);
    }

    ctx.font = 'bold 112px Bangers, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#070913';
    ctx.strokeText(engine.bannerText, 0, 0);
    const g = ctx.createLinearGradient(0, -55, 0, 55);
    g.addColorStop(0, '#fff9c4');
    g.addColorStop(0.5, '#ffbe2e');
    g.addColorStop(1, '#ff3b2e');
    ctx.fillStyle = g;
    ctx.fillText(engine.bannerText, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

function drawHudPortrait(ctx, cx, cy, r, charId, accent, flipX) {
  const img = ASSETS.portraits[charId];
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#121633';
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (img) {
    ctx.translate(cx, cy);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -r, -r, r * 2, r * 2);
  }
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, h, ghostRatio, hpRatio, alignRight, name, roundsWon, accent) {
  ctx.save();
  ctx.fillStyle = '#0e132b';
  ctx.strokeStyle = '#e6eeff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  const innerW = w - 8;
  const ghostW = Math.max(0, innerW * ghostRatio);
  const fillW = Math.max(0, innerW * hpRatio);

  ctx.fillStyle = '#ff3b5c';
  if (alignRight) ctx.fillRect(x + 4, y + 4, ghostW, h - 8);
  else ctx.fillRect(x + 4 + (innerW - ghostW), y + 4, ghostW, h - 8);

  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (alignRight) {
    grad.addColorStop(0, '#29f58b');
    grad.addColorStop(0.68, '#ffe047');
    grad.addColorStop(1, '#ff4252');
  } else {
    grad.addColorStop(0, '#ff4252');
    grad.addColorStop(0.32, '#ffe047');
    grad.addColorStop(1, '#29f58b');
  }
  ctx.fillStyle = grad;
  if (alignRight) ctx.fillRect(x + 4, y + 4, fillW, h - 8);
  else ctx.fillRect(x + 4 + (innerW - fillW), y + 4, fillW, h - 8);

  ctx.font = 'bold 30px Bangers, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4.5;
  ctx.textAlign = alignRight ? 'right' : 'left';
  const nameX = alignRight ? x + w : x;
  ctx.strokeText(name, nameX, y + h + 28);
  ctx.fillText(name, nameX, y + h + 28);

  for (let i = 0; i < 2; i++) {
    const ox = alignRight ? x + 20 + i * 26 : x + w - 20 - i * 26;
    const oy = y + h + 20;
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < roundsWon ? '#ffd43b' : '#1a2042';
    ctx.fill();
    ctx.strokeStyle = i < roundsWon ? '#ffffff' : accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnergyBar(ctx, x, y, w, h, ratio, alignRight, time, label) {
  const isMax = ratio >= 0.999;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 34, 0.92)';
  ctx.strokeStyle = isMax ? '#ffe066' : '#657dd1';
  ctx.lineWidth = isMax ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  const innerW = w - 6;
  const fillW = Math.max(0, innerW * Math.min(1, ratio));
  if (isMax) {
    const hue = (time * 340) % 360;
    ctx.fillStyle = `hsl(${hue}, 100%, 58%)`;
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, '#29e7ff');
    g.addColorStop(1, '#ff4fd8');
    ctx.fillStyle = g;
  }

  if (alignRight) ctx.fillRect(x + 3 + (innerW - fillW), y + 3, fillW, h - 6);
  else ctx.fillRect(x + 3, y + 3, fillW, h - 6);

  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  for (let s = 1; s <= 3; s++) {
    const sx = x + (w * s) / 4;
    ctx.beginPath();
    ctx.moveTo(sx, y + 2);
    ctx.lineTo(sx, y + h - 2);
    ctx.stroke();
  }

  ctx.font = 'bold 17px Chakra Petch, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillStyle = isMax ? '#ffe066' : '#e0ebff';
  const prompt = alignRight ? '★ MAX! PRESS . + / TOGETHER! ★' : '★ MAX! PRESS C + V TOGETHER! ★';
  const text = isMax ? prompt : `${label} ${Math.floor(ratio * 100)}%`;
  ctx.fillText(text, alignRight ? x + w : x, y - 6);
  ctx.restore();
}

function drawComboCallout(ctx, x, y, count, color, time) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 22) * 4);
  ctx.rotate(-0.07);
  ctx.font = 'bold 62px Bangers, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#070913';
  ctx.strokeText(`${count} HIT!`, 0, 0);
  ctx.fillStyle = '#ffe066';
  ctx.fillText(`${count} HIT!`, 0, 0);
  ctx.font = 'bold 26px Bangers, sans-serif';
  ctx.strokeText('COMBO!', 0, 32);
  ctx.fillStyle = color;
  ctx.fillText('COMBO!', 0, 32);
  ctx.restore();
}

function drawHyperCutIn(ctx, banner, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 28, 0.78)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  const stripY = GAME_HEIGHT * 0.34;
  const stripH = 164;
  const g = ctx.createLinearGradient(0, stripY, GAME_WIDTH, stripY);
  g.addColorStop(0, banner.accent);
  g.addColorStop(0.5, '#14193a');
  g.addColorStop(1, banner.secondary);
  ctx.fillStyle = g;
  ctx.fillRect(0, stripY, GAME_WIDTH, stripH);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, stripY);
  ctx.lineTo(GAME_WIDTH, stripY);
  ctx.moveTo(0, stripY + stripH);
  ctx.lineTo(GAME_WIDTH, stripY + stripH);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    const ly = stripY + 10 + (i * 9) % (stripH - 20);
    const lx = ((time * 2600 + i * 190) % (GAME_WIDTH + 300)) - 200;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + 190, ly);
    ctx.stroke();
  }

  const pImg = banner.charId ? ASSETS.portraits[banner.charId] : null;
  if (pImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(165, stripY + stripH / 2, 74, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(pImg, 91, stripY + stripH / 2 - 74, 148, 148);
    ctx.restore();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(165, stripY + stripH / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Chakra Petch, sans-serif';
  ctx.fillStyle = '#ffe066';
  ctx.fillText(`${banner.fighterName} UNLEASHES HYPER COMBO!`, GAME_WIDTH / 2 + 45, stripY + 46);

  ctx.font = 'bold 78px Bangers, sans-serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#070913';
  ctx.strokeText(banner.moveName, GAME_WIDTH / 2 + 45, stripY + 120);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(banner.moveName, GAME_WIDTH / 2 + 45, stripY + 120);
  ctx.restore();
}
