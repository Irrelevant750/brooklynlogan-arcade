// High-Resolution Illustrated Comic-Book Stages + Live Atmospheric FX

import { GAME_WIDTH, GAME_HEIGHT, GROUND_Y } from './config.js';
import { ASSETS } from './assets.js';

export function drawStage(ctx, stageId, time, cameraX = 0) {
  const img = ASSETS.stages[stageId] || ASSETS.stages.carnival;

  if (img) {
    // Draw high-res 16:9 illustrated backdrop with subtle arcade camera parallax
    const padX = 48;
    const shiftX = Math.max(-padX, Math.min(padX, -cameraX * 0.14));
    ctx.drawImage(img, -padX + shiftX, 0, GAME_WIDTH + padX * 2, GAME_HEIGHT);

    // Live atmospheric lighting & arcade energy overlays so each stage breathes
    ctx.save();
    if (stageId === 'carnival') {
      // Twinkling festival bokeh & warm twilight glow
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 14; i++) {
        const x = ((i * 107 + time * 18) % (GAME_WIDTH + 60)) - 30;
        const y = 130 + Math.sin(time * 1.8 + i * 1.4) * 55 + (i % 3) * 70;
        const pulse = 0.25 + 0.3 * Math.sin(time * 5 + i * 2);
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 224, 102, ${pulse})` : `rgba(255, 90, 210, ${pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, 3.5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stageId === 'arcade') {
      // Pulsing neon floor reflection sweep
      ctx.globalCompositeOperation = 'screen';
      const sweepX = ((time * 260) % (GAME_WIDTH + 400)) - 200;
      const g = ctx.createLinearGradient(sweepX - 180, GROUND_Y, sweepX + 180, GAME_HEIGHT);
      g.addColorStop(0, 'rgba(41, 231, 255, 0)');
      g.addColorStop(0.5, 'rgba(255, 79, 216, 0.22)');
      g.addColorStop(1, 'rgba(41, 231, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, GROUND_Y - 20, GAME_WIDTH, GAME_HEIGHT - GROUND_Y + 20);
    } else if (stageId === 'arena') {
      // Sweeping stadium spotlights
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(140, 240, 255, 0.08)';
      for (let i = 0; i < 3; i++) {
        const sx = 240 + i * 400;
        const sway = Math.sin(time * 1.6 + i * 2) * 220;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + sway - 95, GROUND_Y);
        ctx.lineTo(sx + sway + 95, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
    } else if (stageId === 'bridge') {
      // Warm sunset golden shimmer
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(GAME_WIDTH * 0.5, 340, 20, GAME_WIDTH * 0.5, 340, 340);
      g.addColorStop(0, `rgba(255, 200, 95, ${0.14 + Math.sin(time * 3) * 0.04})`);
      g.addColorStop(1, 'rgba(255, 120, 60, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
    ctx.restore();

    // Subtle dark floor vignette so fighters & glowing powers pop with razor-sharp contrast
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y - 30, 0, GAME_HEIGHT);
    floorGrad.addColorStop(0, 'rgba(8, 10, 24, 0)');
    floorGrad.addColorStop(1, 'rgba(8, 10, 24, 0.42)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, GROUND_Y - 30, GAME_WIDTH, GAME_HEIGHT - GROUND_Y + 30);
    return;
  }

  // Fallback gradient while assets load
  const sky = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  sky.addColorStop(0, '#181048');
  sky.addColorStop(1, '#0b0e1c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
}
