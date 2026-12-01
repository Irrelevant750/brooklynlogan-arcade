// Low-latency dual-player keyboard input manager with chord detection (Punch + Kick = Hyper Combo!)

import { DEFAULT_CONTROLS } from './config.js';

const STORAGE_KEY = 'brooklynlogan_controls_v2';
const CHORD_WINDOW_MS = 135; // Forgiving window so kids can easily press Punch + Kick together

export class InputManager {
  constructor() {
    this.bindings = this.loadBindings();
    this.down = new Set();
    this.touchHeld = { left: false, right: false, up: false, down: false };
    this.listenersPaused = false;

    // Per-player transient action queues & timestamps for chord detection
    this.state = {
      p1: this._makePlayerState(),
      p2: this._makePlayerState(),
    };

    window.addEventListener('keydown', (e) => this._onKeyDown(e), { passive: false });
    window.addEventListener('keyup', (e) => this._onKeyUp(e));
    window.addEventListener('blur', () => this.down.clear());
  }

  _makePlayerState() {
    return {
      punchPressedAt: 0,
      kickPressedAt: 0,
      pendingPunch: false,
      pendingKick: false,
      pendingSp1: false,
      pendingSp2: false,
      hyperTriggered: false,
      jumpBuffered: false,
    };
  }

  // Called by the on-screen mobile touch arcade pad (controls Player 1)
  setTouchHold(dir, active) {
    if (dir in this.touchHeld) {
      this.touchHeld[dir] = active;
      if (dir === 'up' && active) {
        this.state.p1.jumpBuffered = true;
      }
    }
  }

  triggerTouchAction(action) {
    const st = this.state.p1;
    if (action === 'punch') st.pendingPunch = true;
    else if (action === 'kick') st.pendingKick = true;
    else if (action === 'sp1') st.pendingSp1 = true;
    else if (action === 'sp2') st.pendingSp2 = true;
    else if (action === 'hyper') st.hyperTriggered = true;
  }

  loadBindings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          p1: { ...DEFAULT_CONTROLS.p1, ...(parsed.p1 || {}) },
          p2: { ...DEFAULT_CONTROLS.p2, ...(parsed.p2 || {}) },
        };
      }
    } catch (_) {}
    return {
      p1: { ...DEFAULT_CONTROLS.p1 },
      p2: { ...DEFAULT_CONTROLS.p2 },
    };
  }

  saveBindings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.bindings));
    } catch (_) {}
  }

  resetBindings() {
    this.bindings = {
      p1: { ...DEFAULT_CONTROLS.p1 },
      p2: { ...DEFAULT_CONTROLS.p2 },
    };
    this.saveBindings();
  }

  setBinding(playerKey, action, code) {
    this.bindings[playerKey][action] = code;
    this.saveBindings();
  }

  _isBoundCode(code) {
    for (const p of ['p1', 'p2']) {
      for (const val of Object.values(this.bindings[p])) {
        if (val === code) return true;
      }
    }
    return false;
  }

  _onKeyDown(e) {
    if (this.listenersPaused) return;
    const code = e.code;

    // Prevent browser Alt menu focus, Ctrl shortcuts, or Space scrolling while playing
    if (this._isBoundCode(code) || code === 'AltLeft' || code === 'AltRight') {
      e.preventDefault();
    }

    if (e.repeat) return;
    this.down.add(code);

    const now = performance.now();
    for (const p of ['p1', 'p2']) {
      const b = this.bindings[p];
      const st = this.state[p];

      if (code === b.up) {
        st.jumpBuffered = true;
      }

      const isPunch = code === b.punch || code === b.punchAlt;
      const isKick = code === b.kick || code === b.kickAlt;

      if (isPunch) {
        st.punchPressedAt = now;
        st.pendingPunch = true;
      }
      if (isKick) {
        st.kickPressedAt = now;
        st.pendingKick = true;
      }

      // Check simultaneous Punch + Kick chord for Spectacular Hyper Combo!
      if ((isPunch || isKick) && Math.abs(st.punchPressedAt - st.kickPressedAt) <= CHORD_WINDOW_MS) {
        if (st.punchPressedAt > 0 && st.kickPressedAt > 0) {
          st.hyperTriggered = true;
          st.pendingPunch = false;
          st.pendingKick = false;
          st.punchPressedAt = 0;
          st.kickPressedAt = 0;
        }
      }
    }
  }

  _onKeyUp(e) {
    this.down.delete(e.code);
  }

  // Returns current frame's directional & button snapshot for a player
  poll(playerKey) {
    const b = this.bindings[playerKey];
    const st = this.state[playerKey];
    const isP1 = playerKey === 'p1';

    const left = this.down.has(b.left) || (isP1 && this.touchHeld.left);
    const right = this.down.has(b.right) || (isP1 && this.touchHeld.right);
    const up = this.down.has(b.up) || (isP1 && this.touchHeld.up);
    const down = this.down.has(b.down) || (isP1 && this.touchHeld.down);

    const punch = st.pendingPunch;
    const kick = st.pendingKick;
    const sp1 = st.pendingSp1;
    const sp2 = st.pendingSp2;
    const hyper = st.hyperTriggered;
    const jump = st.jumpBuffered;

    // Clear one-shot triggers
    st.pendingPunch = false;
    st.pendingKick = false;
    st.pendingSp1 = false;
    st.pendingSp2 = false;
    st.hyperTriggered = false;
    st.jumpBuffered = false;

    return { left, right, up, down, punch, kick, sp1, sp2, hyper, jump };
  }

  clearBuffers() {
    this.state.p1 = this._makePlayerState();
    this.state.p2 = this._makePlayerState();
  }
}
