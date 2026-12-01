// Main UI & Game Loop Controller for BROOKLYN & LOGAN: HYPER CLASH

import {
  CHARACTERS,
  CHARACTER_ORDER,
  STAGES,
  GROUND_Y,
  formatKeyCode,
} from './config.js';
import { audio, MUSIC_SLOTS } from './audio.js';
import { ASSETS, preloadAssets } from './assets.js';
import { InputManager } from './input.js';
import { FightingEngine } from './engine.js';
import { drawStage } from './stages.js';
import { drawFighter } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const screenTitle = document.getElementById('screen-title');
const screenSelect = document.getElementById('screen-select');
const screenVictory = document.getElementById('screen-victory');
const modalControls = document.getElementById('modal-controls');
const modalMusic = document.getElementById('modal-music');
const touchControlsEl = document.getElementById('touch-controls');
const btnTouchPad = document.getElementById('btn-touch-pad');

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
let touchPadEnabled = isTouchDevice;

function syncTouchPadVisibility() {
  const show = touchPadEnabled && appMode === 'fight';
  touchControlsEl.classList.toggle('visible', show);
  if (btnTouchPad) {
    btnTouchPad.textContent = touchPadEnabled ? 'PAD: ON' : 'TOUCH PAD';
  }
}

if (btnTouchPad) {
  btnTouchPad.addEventListener('click', () => {
    audio.uiClick();
    touchPadEnabled = !touchPadEnabled;
    syncTouchPadVisibility();
  });
}

// Multi-touch pointer bindings for mobile arcade buttons
document.querySelectorAll('#touch-controls [data-touch]').forEach((btn) => {
  const act = btn.dataset.touch;
  const isDir = act === 'left' || act === 'right' || act === 'up' || act === 'down';

  const onDown = (e) => {
    e.preventDefault();
    audio.ensureContext();
    btn.classList.add('pressed');
    if (isDir) input.setTouchHold(act, true);
    else input.triggerTouchAction(act);
  };
  const onUp = (e) => {
    e.preventDefault();
    btn.classList.remove('pressed');
    if (isDir) input.setTouchHold(act, false);
  };

  btn.addEventListener('pointerdown', onDown);
  btn.addEventListener('pointerup', onUp);
  btn.addEventListener('pointercancel', onUp);
  btn.addEventListener('pointerleave', onUp);
});

const input = new InputManager();
let vsCpu = false;
let selectedP1 = 'brooklyn';
let selectedP2 = 'logan';
let selectedStage = 'carnival';
let appMode = 'title'; // title | select | fight | victory
let animTime = 0;

const engine = new FightingEngine(canvas, input, (winnerIdx, winnerCharId) => {
  appMode = 'victory';
  const cfg = CHARACTERS[winnerCharId];
  const label = winnerIdx === 0 ? `PLAYER 1 (${cfg.name})` : vsCpu ? `CPU (${cfg.name})` : `PLAYER 2 (${cfg.name})`;
  document.getElementById('victory-winner-text').textContent = `${label} WINS!`;
  document.getElementById('victory-quote').textContent = `"${cfg.quote}"`;
  audio.announce(`${cfg.name} wins!`);
  showScreen('victory');
});

function showScreen(name) {
  screenTitle.classList.toggle('active', name === 'title');
  screenSelect.classList.toggle('active', name === 'select');
  screenVictory.classList.toggle('active', name === 'victory');
  syncTouchPadVisibility();
}

// Top utility bar buttons
const btnSound = document.getElementById('btn-sound');
const btnMusic = document.getElementById('btn-music');
const btnControls = document.getElementById('btn-controls');
const btnFullscreen = document.getElementById('btn-fullscreen');

btnSound.addEventListener('click', () => {
  const on = audio.toggleSfx();
  btnSound.textContent = `SFX: ${on ? 'ON' : 'OFF'}`;
  if (on) audio.uiClick();
});

btnMusic.addEventListener('click', () => {
  const on = audio.toggleMusic();
  btnMusic.textContent = `MUSIC: ${on ? 'ON' : 'OFF'}`;
  audio.uiClick();
});

btnFullscreen.addEventListener('click', () => {
  audio.uiClick();
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

// Title screen mode buttons
document.getElementById('btn-mode-2p').addEventListener('click', () => {
  audio.ensureContext();
  audio.uiClick();
  audio.playStageMusic('title');
  vsCpu = false;
  enterSelectScreen();
});

document.getElementById('btn-mode-1p').addEventListener('click', () => {
  audio.ensureContext();
  audio.uiClick();
  audio.playStageMusic('title');
  vsCpu = true;
  enterSelectScreen();
});

document.getElementById('btn-back-title').addEventListener('click', () => {
  audio.uiClick();
  appMode = 'title';
  audio.playStageMusic('title');
  showScreen('title');
});

document.getElementById('btn-start-fight').addEventListener('click', () => {
  audio.uiClick();
  startBattle();
});

document.getElementById('btn-rematch').addEventListener('click', () => {
  audio.uiClick();
  startBattle();
});

document.getElementById('btn-char-select').addEventListener('click', () => {
  audio.uiClick();
  enterSelectScreen();
});

function enterSelectScreen() {
  appMode = 'select';
  document.getElementById('select-mode-pill').textContent = vsCpu ? '1P ARCADE vs CPU' : '2P LOCAL VERSUS';
  document.getElementById('p2-banner-label').textContent = vsCpu ? 'CPU OPPONENT' : 'PLAYER 2';
  renderRosterCards();
  renderStageButtons();
  updateSelectPanels();
  showScreen('select');
}

function startBattle() {
  appMode = 'fight';
  showScreen('none');
  audio.playStageMusic(selectedStage, true);
  engine.startMatch({
    p1Char: selectedP1,
    p2Char: selectedP2,
    stageId: selectedStage,
    vsCpu,
  });
}

// Build Roster Cards
function renderRosterCards() {
  const container = document.getElementById('roster-cards');
  container.innerHTML = '';

  for (const id of CHARACTER_ORDER) {
    const c = CHARACTERS[id];
    const card = document.createElement('div');
    card.className = 'roster-card';
    if (selectedP1 === id && selectedP2 === id) card.classList.add('sel-both');
    else if (selectedP1 === id) card.classList.add('sel-p1');
    else if (selectedP2 === id) card.classList.add('sel-p2');

    const miniCanvas = document.createElement('canvas');
    miniCanvas.width = 160;
    miniCanvas.height = 150;
    drawPreviewPortrait(miniCanvas, id, 0);

    const nameEl = document.createElement('div');
    nameEl.className = 'rc-name';
    nameEl.textContent = c.name;

    const powerEl = document.createElement('div');
    powerEl.className = 'rc-power';
    powerEl.textContent = c.shortPower;

    const actions = document.createElement('div');
    actions.className = 'rc-actions';

    const btnP1 = document.createElement('button');
    btnP1.className = 'rc-pick-btn p1';
    btnP1.textContent = 'P1 PICK';
    btnP1.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.uiClick();
      selectedP1 = id;
      renderRosterCards();
      updateSelectPanels();
    });

    const btnP2 = document.createElement('button');
    btnP2.className = 'rc-pick-btn p2';
    btnP2.textContent = vsCpu ? 'CPU PICK' : 'P2 PICK';
    btnP2.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.uiClick();
      selectedP2 = id;
      renderRosterCards();
      updateSelectPanels();
    });

    actions.append(btnP1, btnP2);
    card.append(miniCanvas, nameEl, powerEl, actions);

    // Clicking the card itself selects for P1
    card.addEventListener('click', () => {
      audio.uiClick();
      selectedP1 = id;
      renderRosterCards();
      updateSelectPanels();
    });

    container.appendChild(card);
  }
}

function renderStageButtons() {
  const container = document.getElementById('stage-buttons');
  container.innerHTML = '';
  for (const st of STAGES) {
    const btn = document.createElement('button');
    btn.className = 'stage-btn' + (selectedStage === st.id ? ' active' : '');
    btn.textContent = st.name;
    btn.addEventListener('click', () => {
      audio.uiClick();
      selectedStage = st.id;
      renderStageButtons();
    });
    container.appendChild(btn);
  }
}

function updateSelectPanels() {
  const c1 = CHARACTERS[selectedP1];
  const c2 = CHARACTERS[selectedP2];

  document.getElementById('p1-name').textContent = c1.name;
  document.getElementById('p1-title').textContent = c1.subtitle;
  document.getElementById('p1-moves').innerHTML = `
    <div><b>Special 1:</b> ${c1.moves.special1.name}</div>
    <div><b>Special 2:</b> ${c1.moves.special2.name}</div>
    <div><b>HYPER:</b> ${c1.moves.hyper.name}</div>
  `;
  document.getElementById('p1-ready-badge').textContent = 'READY TO CLASH!';

  document.getElementById('p2-name').textContent = c2.name;
  document.getElementById('p2-title').textContent = c2.subtitle;
  document.getElementById('p2-moves').innerHTML = `
    <div><b>Special 1:</b> ${c2.moves.special1.name}</div>
    <div><b>Special 2:</b> ${c2.moves.special2.name}</div>
    <div><b>HYPER:</b> ${c2.moves.hyper.name}</div>
  `;
  document.getElementById('p2-ready-badge').textContent = vsCpu ? 'CPU READY!' : 'READY TO CLASH!';
}

function drawPreviewPortrait(targetCanvas, charId, t) {
  const pCtx = targetCanvas.getContext('2d');
  pCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

  const cfg = CHARACTERS[charId];
  const g = pCtx.createRadialGradient(
    targetCanvas.width / 2,
    targetCanvas.height * 0.55,
    10,
    targetCanvas.width / 2,
    targetCanvas.height * 0.55,
    targetCanvas.width * 0.65
  );
  g.addColorStop(0, cfg.accent + '66');
  g.addColorStop(1, 'rgba(10, 14, 34, 0.2)');
  pCtx.fillStyle = g;
  pCtx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

  // Use high-res illustrated portrait for small roster cards, and full-body animated sprite for the big P1/P2 previews!
  if (targetCanvas.width <= 170 && ASSETS.portraits[charId]) {
    pCtx.drawImage(ASSETS.portraits[charId], 0, 0, targetCanvas.width, targetCanvas.height);
    return;
  }

  const sprite = ASSETS.sprites[`${charId}_idle`];
  if (sprite) {
    const bob = Math.sin(t * 6) * 4;
    const h = targetCanvas.height * 0.88;
    const w = h * (sprite.width / sprite.height);
    pCtx.save();
    pCtx.shadowColor = cfg.accent;
    pCtx.shadowBlur = 18;
    pCtx.drawImage(sprite, (targetCanvas.width - w) / 2, targetCanvas.height - h - 8 + bob, w, h);
    pCtx.restore();
    return;
  }

  const scale = targetCanvas.height / 215;
  pCtx.save();
  pCtx.scale(scale, scale);
  const dummy = {
    charId,
    playerIndex: 0,
    x: targetCanvas.width / (2 * scale),
    y: targetCanvas.height / scale - 18,
    facing: 1,
    onGround: true,
    state: 'idle',
    attackTimer: 0,
    attackDuration: 0,
    hyperAura: 0.4,
  };
  drawFighter(pCtx, dummy, t);
  pCtx.restore();
}

// Controls Remapper Modal
let listeningRemap = null;

function openControlsModal() {
  audio.uiClick();
  input.listenersPaused = true;
  renderRemapList('p1', document.getElementById('remap-p1'));
  renderRemapList('p2', document.getElementById('remap-p2'));
  modalControls.classList.add('active');
}

function closeControlsModal() {
  audio.uiClick();
  listeningRemap = null;
  input.listenersPaused = false;
  modalControls.classList.remove('active');
}

btnControls.addEventListener('click', openControlsModal);
document.getElementById('btn-close-controls').addEventListener('click', closeControlsModal);
document.getElementById('btn-done-controls').addEventListener('click', closeControlsModal);

// Stage Music Uploader & Audio Mixer Modal
function renderMusicSlots() {
  const list = document.getElementById('music-slot-list');
  list.innerHTML = '';
  for (const slot of MUSIC_SLOTS) {
    const row = document.createElement('div');
    row.className = 'music-slot-row';

    const info = document.createElement('div');
    info.className = 'music-slot-info';
    info.innerHTML = `
      <div class="music-slot-title">${slot.label}</div>
      <div class="music-slot-meta">${audio.getTrackLabel(slot.id)} &bull; Website file: <code>${slot.file}</code></div>
    `;

    const actions = document.createElement('div');
    actions.className = 'music-slot-actions';

    const previewBtn = document.createElement('button');
    previewBtn.className = 'util-btn';
    previewBtn.textContent = 'PREVIEW';
    previewBtn.addEventListener('click', () => {
      audio.ensureContext();
      audio.playStageMusic(slot.id, true);
    });

    const uploadLbl = document.createElement('label');
    uploadLbl.className = 'upload-label-btn';
    uploadLbl.textContent = 'UPLOAD MP3/WAV';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'audio/*';
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      audio.ensureContext();
      await audio.setCustomTrack(slot.id, file);
      audio.playStageMusic(slot.id, true);
      renderMusicSlots();
    });
    uploadLbl.appendChild(fileInput);

    const clearBtn = document.createElement('button');
    clearBtn.className = 'util-btn';
    clearBtn.textContent = 'RESET';
    clearBtn.addEventListener('click', async () => {
      await audio.clearCustomTrack(slot.id);
      renderMusicSlots();
    });

    actions.append(previewBtn, uploadLbl, clearBtn);
    row.append(info, actions);
    list.appendChild(row);
  }
}

function openMusicModal() {
  audio.ensureContext();
  audio.uiClick();
  input.listenersPaused = true;
  renderMusicSlots();
  modalMusic.classList.add('active');
}

function closeMusicModal() {
  audio.uiClick();
  input.listenersPaused = false;
  modalMusic.classList.remove('active');
}

document.getElementById('btn-music-mgr').addEventListener('click', openMusicModal);
document.getElementById('btn-close-music').addEventListener('click', closeMusicModal);
document.getElementById('btn-done-music').addEventListener('click', closeMusicModal);

document.getElementById('slider-music-vol').addEventListener('input', (e) => {
  audio.setMusicVolume(Number(e.target.value) / 100);
});

document.getElementById('slider-sfx-vol').addEventListener('input', (e) => {
  audio.setSfxVolume(Number(e.target.value) / 100);
});

const btnAnnouncer = document.getElementById('btn-announcer');
btnAnnouncer.addEventListener('click', () => {
  const on = audio.toggleAnnouncer();
  btnAnnouncer.textContent = `ANNOUNCER: ${on ? 'ON' : 'OFF'}`;
  if (on) audio.announce('Ready to fight!');
});
document.getElementById('btn-reset-controls').addEventListener('click', () => {
  audio.uiClick();
  input.resetBindings();
  renderRemapList('p1', document.getElementById('remap-p1'));
  renderRemapList('p2', document.getElementById('remap-p2'));
});

function renderRemapList(playerKey, container) {
  const labels = [
    ['up', 'Jump (Up)'],
    ['down', 'Crouch (Down)'],
    ['left', 'Move Left'],
    ['right', 'Move Right'],
    ['punch', 'Punch / Special 1'],
    ['kick', 'Kick / Special 2'],
    ['punchAlt', 'Backup Punch'],
    ['kickAlt', 'Backup Kick'],
  ];
  container.innerHTML = '';
  for (const [action, label] of labels) {
    const row = document.createElement('div');
    row.className = 'remap-row';
    const span = document.createElement('span');
    span.textContent = label;
    const btn = document.createElement('button');
    btn.className = 'remap-key-btn';
    btn.textContent = formatKeyCode(input.bindings[playerKey][action]);
    btn.addEventListener('click', () => {
      document.querySelectorAll('.remap-key-btn.listening').forEach((el) => el.classList.remove('listening'));
      btn.classList.add('listening');
      btn.textContent = 'PRESS KEY...';
      listeningRemap = { playerKey, action, btn };
    });
    row.append(span, btn);
    container.appendChild(row);
  }
}

window.addEventListener('keydown', (e) => {
  if (!listeningRemap) return;
  e.preventDefault();
  e.stopPropagation();
  const { playerKey, action, btn } = listeningRemap;
  input.setBinding(playerKey, action, e.code);
  btn.classList.remove('listening');
  btn.textContent = formatKeyCode(e.code);
  listeningRemap = null;
  audio.uiClick();
}, true);

// Main 60fps requestAnimationFrame Loop
let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;
  animTime += dt;

  if (appMode === 'fight') {
    engine.step(dt);
  } else if (appMode === 'title') {
    // Live animated stage + showcase fighters behind Title Screen!
    drawStage(ctx, 'carnival', animTime, Math.sin(animTime * 0.4) * 60);
    drawFighter(ctx, {
      charId: 'brooklyn',
      playerIndex: 0,
      x: 340,
      y: GROUND_Y,
      facing: 1,
      onGround: true,
      state: 'idle',
      attackTimer: 0,
      attackDuration: 0,
      hyperAura: 0.6,
    }, animTime);
    drawFighter(ctx, {
      charId: 'logan',
      playerIndex: 1,
      x: 640,
      y: GROUND_Y,
      facing: 1,
      onGround: true,
      state: 'idle',
      attackTimer: 0,
      attackDuration: 0,
      hyperAura: 0.6,
    }, animTime);
    drawFighter(ctx, {
      charId: 'colin',
      playerIndex: 2,
      x: 940,
      y: GROUND_Y,
      facing: -1,
      onGround: true,
      state: 'idle',
      attackTimer: 0,
      attackDuration: 0,
      hyperAura: 0.6,
    }, animTime);
  } else if (appMode === 'select') {
    // Animate the two big preview canvases
    const p1c = document.getElementById('preview-p1');
    const p2c = document.getElementById('preview-p2');
    if (p1c) drawPreviewPortrait(p1c, selectedP1, animTime);
    if (p2c) drawPreviewPortrait(p2c, selectedP2, animTime);
  }

  requestAnimationFrame(loop);
}

preloadAssets().then(() => {
  if (appMode === 'select') renderRosterCards();
});
requestAnimationFrame(loop);
