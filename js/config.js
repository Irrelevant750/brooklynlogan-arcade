// Character roster, stage definitions, and default controls

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const GROUND_Y = 615;
export const STAGE_LEFT = 80;
export const STAGE_RIGHT = 1200;

export const CHARACTERS = {
  brooklyn: {
    id: 'brooklyn',
    name: 'BROOKLYN',
    subtitle: 'Fairy & Unicorn Mage',
    shortPower: 'Fairies & Unicorns',
    quote: 'Rainbow magic and unicorn power ALWAYS win!',
    accent: '#ff4fd8',
    secondary: '#6bf6ff',
    height: 138,
    width: 68,
    speed: 6.4,
    jumpForce: -18.5,
    maxHp: 1000,
    moves: {
      special1: {
        name: 'Fairy Swarm',
        desc: 'Forward + Punch: Launches a shimmering flock of homing fairies!',
        cost: 25,
      },
      special2: {
        name: 'Unicorn Prism Lance',
        desc: 'Down/Fwd + Kick: Fires a crystal rainbow unicorn horn beam!',
        cost: 25,
      },
      hyper: {
        name: 'UNICORN FAIRY PARADISE',
        desc: 'Punch + Kick at MAX: Giant crystal unicorn charge & fairy storm!',
      },
    },
  },
  logan: {
    id: 'logan',
    name: 'LOGAN',
    subtitle: 'Mecha & Dino Commander',
    shortPower: 'Robots & Dinosaurs',
    quote: 'Mecha T-Rex online! Nobody stops the Dino Squad!',
    accent: '#ff4238',
    secondary: '#ffbe2e',
    height: 136,
    width: 68,
    speed: 6.6,
    jumpForce: -18.8,
    maxHp: 1000,
    moves: {
      special1: {
        name: 'Robo-Drone Laser',
        desc: 'Forward + Punch: Deploys a cyber drone firing twin laser bolts!',
        cost: 25,
      },
      special2: {
        name: 'Cyber-Dino Chomp',
        desc: 'Down/Fwd + Kick: Summons a holographic T-Rex lunge & shockwave!',
        cost: 25,
      },
      hyper: {
        name: 'MECHA-REX APOCALYPSE',
        desc: 'Punch + Kick at MAX: Colossal armored T-Rex eye-lasers & rockets!',
      },
    },
  },
  colin: {
    id: 'colin',
    name: 'COLIN',
    subtitle: 'Psychedelic Cyborg Dad',
    shortPower: 'Cyborg EM Waves',
    quote: 'Feel the psychedelic electromagnetic frequency!',
    accent: '#00f5b8',
    secondary: '#b44dff',
    height: 172,
    width: 82,
    speed: 5.5,
    jumpForce: -17.4,
    maxHp: 1080,
    moves: {
      special1: {
        name: 'Psychedelic EM Wave',
        desc: 'Forward + Punch: Fires undulating neon electromagnetic waves!',
        cost: 25,
      },
      special2: {
        name: 'Circuit Aegis Pulse',
        desc: 'Down/Fwd + Kick: Projects a glowing circuit shield & lightning blast!',
        cost: 25,
      },
      hyper: {
        name: 'EM OVERDRIVE VORTEX',
        desc: 'Punch + Kick at MAX: Reality-warping psychedelic EM mega-beam!',
      },
    },
  },
};

export const CHARACTER_ORDER = ['brooklyn', 'logan', 'colin'];

export const STAGES = [
  { id: 'carnival', name: 'Carnival Midway', skyTop: '#1c1248', skyBot: '#ff6f61' },
  { id: 'arcade', name: 'Neon Cyber Arcade', skyTop: '#0b0824', skyBot: '#291057' },
  { id: 'bridge', name: 'Sunset Bay Bridge', skyTop: '#24144c', skyBot: '#ff8a4c' },
  { id: 'arena', name: 'Grand Arena', skyTop: '#162252', skyBot: '#6a4c93' },
];

// Default keybindings:
// P1 (Left): WASD movement + C (Punch) / V (Kick) + C+V together = Hyper Combo!
// P2 (Right): IJKL movement + . (Punch) / / (Kick) + .+/ together = Hyper Combo!
export const DEFAULT_CONTROLS = {
  p1: {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    punch: 'KeyC',
    kick: 'KeyV',
    punchAlt: 'KeyQ',
    kickAlt: 'KeyE',
  },
  p2: {
    up: 'KeyI',
    down: 'KeyK',
    left: 'KeyJ',
    right: 'KeyL',
    punch: 'Period',
    kick: 'Slash',
    punchAlt: 'KeyO',
    kickAlt: 'KeyP',
  },
};

export function formatKeyCode(code) {
  if (!code) return '---';
  const map = {
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    MetaLeft: 'L-Win',
    MetaRight: 'R-Win',
    Space: 'Space',
    Period: '.',
    Slash: '/',
    Comma: ',',
    Semicolon: ';',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
  };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}
