// Upgraded Arcade Audio Engine:
// - Studio-layered Web Audio SFX (punches, kicks, combo chimes, fairies, unicorn, Mecha-Rex roar, psychedelic EM waves, crowd cheer)
// - Optional Web Speech Arcade Announcer ("ROUND 1! FIGHT!", "HYPER COMBO!", "K.O.!")
// - Per-Stage Custom Music Engine: checks IndexedDB uploads -> hosted assets/music/<stage>.mp3 -> distinct built-in stage synth!

const DB_NAME = 'brooklynlogan_music_db';
const STORE_NAME = 'tracks';

export const MUSIC_SLOTS = [
  { id: 'title', label: 'Title & Select', file: 'assets/music/ready_set_go.mp3', trackName: 'Ready Set Go! (Big Sister Energy)' },
  { id: 'carnival', label: 'Carnival Midway', file: 'assets/music/ready_set_go.mp3', trackName: 'Ready Set Go! (Big Sister Energy)' },
  { id: 'arcade', label: 'Neon Cyber Arcade', file: 'assets/music/bring_the_thunder_synth.mp3', trackName: 'Bring the Thunder (Synth-Rock)' },
  { id: 'bridge', label: 'Sunset Bay Bridge', file: 'assets/music/bring_the_thunder_synth.mp3', trackName: 'Bring the Thunder (Synth-Rock)' },
  { id: 'arena', label: 'Grand Arena', file: 'assets/music/bring_the_thunder_metal.mp3', trackName: 'Bring the Thunder (Arena Metal)' },
];

// Unique built-in synth themes per stage when no custom MP3 is uploaded yet
const STAGE_SYNTHS = {
  title: {
    tempo: 175,
    bass: [110, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 98],
    lead: [440, 523.2, 659.2, 587.3, 659.2, 784, 659.2, 523.2],
  },
  carnival: {
    tempo: 165,
    bass: [130.8, 196, 146.8, 196, 164.8, 196, 174.6, 196],
    lead: [523.2, 659.2, 784, 880, 784, 659.2, 587.3, 659.2],
  },
  arcade: {
    tempo: 150,
    bass: [92.5, 92.5, 110, 123.5, 92.5, 92.5, 146.8, 123.5],
    lead: [370, 0, 440, 493.9, 554.4, 493.9, 440, 370],
  },
  bridge: {
    tempo: 190,
    bass: [98, 98, 116.5, 130.8, 146.8, 130.8, 116.5, 98],
    lead: [392, 466.2, 523.2, 587.3, 523.2, 466.2, 392, 349.2],
  },
  arena: {
    tempo: 145,
    bass: [110, 110, 110, 130.8, 146.8, 146.8, 164.8, 130.8],
    lead: [440, 523.2, 659.2, 880, 784, 659.2, 587.3, 659.2],
  },
};

class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.announcerEnabled = true;
    this.sfxVolume = 0.85;
    this.musicVolume = 0.6;

    this.currentStage = 'title';
    this.bgmInterval = null;
    this.bgmStep = 0;

    this.audioEl = new Audio();
    this.audioEl.loop = true;
    this.audioEl.volume = this.musicVolume;

    this.customTracks = {}; // stageId -> { url, name }
    this.hostedChecked = {}; // stageId -> boolean
    this.dbPromise = this._openDB();
    this._loadStoredTracks();
  }

  _openDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async _loadStoredTracks() {
    const db = await this.dbPromise;
    if (!db) return;
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    for (const slot of MUSIC_SLOTS) {
      const req = store.get(slot.id);
      req.onsuccess = () => {
        if (req.result && req.result.blob) {
          const url = URL.createObjectURL(req.result.blob);
          this.customTracks[slot.id] = { url, name: req.result.name || 'Custom Track' };
        }
      };
    }
  }

  async setCustomTrack(stageId, file) {
    const url = URL.createObjectURL(file);
    if (this.customTracks[stageId]?.url) {
      URL.revokeObjectURL(this.customTracks[stageId].url);
    }
    this.customTracks[stageId] = { url, name: file.name };

    const db = await this.dbPromise;
    if (db) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ blob: file, name: file.name }, stageId);
    }

    if (this.currentStage === stageId && this.musicEnabled) {
      this.playStageMusic(stageId, true);
    }
  }

  async clearCustomTrack(stageId) {
    if (this.customTracks[stageId]?.url) {
      URL.revokeObjectURL(this.customTracks[stageId].url);
    }
    delete this.customTracks[stageId];

    const db = await this.dbPromise;
    if (db) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(stageId);
    }

    if (this.currentStage === stageId && this.musicEnabled) {
      this.playStageMusic(stageId, true);
    }
  }

  getTrackLabel(stageId) {
    if (this.customTracks[stageId]) return `Uploaded: ${this.customTracks[stageId].name}`;
    const slot = MUSIC_SLOTS.find((s) => s.id === stageId);
    if (slot?.trackName) return `Soundtrack: ${slot.trackName}`;
    return 'Built-in Stage Synth';
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.audioEl.volume = this.musicVolume;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (!this.musicEnabled) this.stopMusic();
    else this.playStageMusic(this.currentStage, true);
    return this.musicEnabled;
  }

  toggleAnnouncer() {
    this.announcerEnabled = !this.announcerEnabled;
    return this.announcerEnabled;
  }

  // Arcade Voice Announcer (Web Speech API)
  announce(text) {
    if (!this.sfxEnabled || !this.announcerEnabled) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.15;
      u.pitch = 0.85;
      u.volume = Math.min(1, this.sfxVolume);
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  // --- Low-level Web Audio Building Blocks ---
  playTone(freq, duration, type = 'square', volume = 0.14, slideTo = null, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    const v = Math.max(0.001, volume * this.sfxVolume);
    gain.gain.setValueAtTime(v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, volume = 0.18, filterFreq = 600, filterType = 'bandpass', delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    const v = Math.max(0.001, volume * this.sfxVolume);
    gain.gain.setValueAtTime(v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  // --- Studio-Layered Arcade Combat Sound Effects ---
  whoosh() {
    this.playNoise(0.11, 0.15, 1600, 'bandpass');
    this.playTone(380, 0.09, 'triangle', 0.1, 115);
  }

  hit(heavy = false, comboCount = 1) {
    const jitter = 0.92 + Math.random() * 0.16;
    if (heavy) {
      // Crunchy Street Fighter / Neo Geo heavy impact: sub-bass punch + crack + metallic snap!
      this.playTone(150 * jitter, 0.2, 'sine', 0.34, 34);
      this.playTone(230 * jitter, 0.15, 'sawtooth', 0.22, 52);
      this.playNoise(0.2, 0.32, 480, 'lowpass');
      this.playNoise(0.07, 0.24, 2400, 'highpass');
    } else {
      this.playTone(210 * jitter, 0.1, 'triangle', 0.24, 65);
      this.playNoise(0.1, 0.22, 1100, 'bandpass');
    }
    // Rising arcade combo chime on multi-hits!
    if (comboCount >= 2) {
      const chimeFreq = Math.min(1800, 520 + comboCount * 85);
      this.playTone(chimeFreq, 0.11, 'triangle', 0.11, chimeFreq * 1.12, 0.02);
    }
  }

  block() {
    // Crisp metallic guard clang!
    this.playTone(880, 0.08, 'square', 0.16, 460);
    this.playTone(1320, 0.07, 'triangle', 0.13, 620, 0.01);
    this.playNoise(0.07, 0.14, 3000, 'highpass');
  }

  jump() {
    this.playTone(210, 0.15, 'triangle', 0.13, 560);
    this.playNoise(0.08, 0.08, 1800, 'highpass');
  }

  land() {
    this.playTone(110, 0.08, 'sine', 0.15, 42);
    this.playNoise(0.07, 0.1, 350, 'lowpass');
  }

  fairySparkle() {
    const notes = [880, 1175, 1397, 1760, 2093, 2637];
    notes.forEach((n, i) => {
      this.playTone(n, 0.18, 'sine', 0.12, n * 1.12, i * 0.04);
      this.playTone(n * 1.5, 0.12, 'triangle', 0.05, n * 1.6, i * 0.04 + 0.02);
    });
  }

  unicornBeam() {
    this.playTone(523.2, 0.42, 'triangle', 0.18, 1568);
    this.playTone(784, 0.42, 'sine', 0.16, 2093, 0.03);
    this.playTone(1046.5, 0.36, 'sine', 0.12, 2637, 0.07);
    this.playNoise(0.3, 0.14, 2800, 'bandpass');
  }

  dinoLaser() {
    this.playTone(1450, 0.18, 'sawtooth', 0.18, 170);
    this.playTone(980, 0.16, 'square', 0.14, 130, 0.04);
    this.playNoise(0.12, 0.14, 1900, 'bandpass');
  }

  dinoRoar() {
    // Deep mechanical Mecha T-Rex roar + hydraulic growl + explosion rumble!
    this.playTone(135, 0.52, 'sawtooth', 0.28, 44);
    this.playTone(195, 0.45, 'square', 0.18, 62, 0.03);
    this.playTone(88, 0.55, 'sine', 0.3, 36);
    this.playNoise(0.48, 0.28, 360, 'lowpass');
    this.playNoise(0.35, 0.16, 1100, 'bandpass', 0.06);
  }

  emWave() {
    // Psychedelic FM-style undulating electromagnetic synth sweep!
    this.playTone(300, 0.34, 'sine', 0.19, 1080);
    this.playTone(620, 0.34, 'triangle', 0.15, 200, 0.03);
    this.playTone(460, 0.3, 'sawtooth', 0.11, 1420, 0.06);
    this.playNoise(0.24, 0.12, 2400, 'bandpass', 0.04);
  }

  hyperActivate() {
    // Classic MvC Hyper Combo flash fanfare + crowd hype!
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
    chord.forEach((f, idx) => {
      this.playTone(f, 0.38, 'sawtooth', 0.11, f * 1.05, idx * 0.03);
    });
    this.playTone(95, 0.4, 'sine', 0.28, 40);
    this.playNoise(0.45, 0.22, 1600, 'bandpass', 0.04);
    this.crowdCheer(0.6);
  }

  crowdCheer(duration = 1.1) {
    this.playNoise(duration, 0.15, 1200, 'bandpass');
    this.playNoise(duration * 0.85, 0.1, 2200, 'bandpass', 0.1);
  }

  koBoom() {
    this.playTone(140, 0.65, 'sine', 0.38, 26);
    this.playTone(185, 0.55, 'sawtooth', 0.26, 36);
    this.playNoise(0.7, 0.38, 320, 'lowpass');
    this.playNoise(0.4, 0.22, 1500, 'bandpass', 0.05);
    this.crowdCheer(1.3);
  }

  roundBell() {
    this.playTone(660, 0.15, 'square', 0.15);
    this.playTone(880, 0.3, 'square', 0.17, 880, 0.15);
  }

  uiClick() {
    this.playTone(660, 0.06, 'square', 0.1, 920);
  }

  // --- Per-Stage Music Controller (Uploaded Track -> Website MP3 -> Built-In Stage Synth) ---
  async playStageMusic(stageId = 'title', forceRestart = false) {
    if (!forceRestart && this.currentStage === stageId && (this.bgmInterval || !this.audioEl.paused)) {
      return;
    }
    this.currentStage = stageId;
    this.stopMusic();
    if (!this.musicEnabled) return;

    // 1. Check user-uploaded track in IndexedDB/memory
    if (this.customTracks[stageId]) {
      this.audioEl.src = this.customTracks[stageId].url;
      this.audioEl.volume = this.musicVolume;
      this.audioEl.play().catch(() => {});
      return;
    }

    // 2. Check if hosted website file exists at assets/music/<stageId>.mp3
    const slot = MUSIC_SLOTS.find((s) => s.id === stageId);
    if (slot) {
      try {
        const res = await fetch(slot.file, { method: 'HEAD' });
        if (res.ok) {
          this.hostedChecked[stageId] = true;
          this.audioEl.src = slot.file;
          this.audioEl.volume = this.musicVolume;
          this.audioEl.play().catch(() => {});
          return;
        }
      } catch (_) {}
    }

    // 3. Fallback: distinct built-in arcade synth soundtrack for this stage!
    this._startSynthLoop(stageId);
  }

  startMusic() {
    this.playStageMusic(this.currentStage, true);
  }

  _startSynthLoop(stageId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const theme = STAGE_SYNTHS[stageId] || STAGE_SYNTHS.title;
    this.bgmStep = 0;

    this.bgmInterval = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.bgmStep % theme.bass.length;
      this.bgmStep++;

      const now = this.ctx.currentTime;
      const volScale = this.musicVolume;
      if (volScale <= 0.01) return;

      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(theme.bass[step], now);
      bGain.gain.setValueAtTime(0.065 * volScale, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      bOsc.connect(bGain);
      bGain.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.17);

      const lead = theme.lead[step];
      if (lead > 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'square';
        lOsc.frequency.setValueAtTime(lead, now);
        lGain.gain.setValueAtTime(0.04 * volScale, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        lOsc.connect(lGain);
        lGain.connect(this.ctx.destination);
        lOsc.start(now);
        lOsc.stop(now + 0.16);
      }
    }, theme.tempo);
  }

  stopMusic() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.audioEl.pause();
    this.audioEl.currentTime = 0;
  }
}

export const audio = new ArcadeAudio();
