// Asset Preloader for High-Resolution Comic-Book Stages, Portraits, Multi-Pose Fighters & Giant Summons

export const ASSETS = {
  stages: {},
  portraits: {},
  sprites: {},
  ready: false,
};

const MANIFEST = {
  stages: {
    carnival: 'assets/stages/carnival.png',
    arcade: 'assets/stages/arcade.png',
    bridge: 'assets/stages/bridge.png',
    arena: 'assets/stages/arena.png',
  },
  portraits: {
    brooklyn: 'assets/portraits/brooklyn.png',
    logan: 'assets/portraits/logan.png',
    colin: 'assets/portraits/colin.png',
  },
  sprites: {
    brooklyn_idle: 'assets/sprites/brooklyn_idle.png',
    brooklyn_punch: 'assets/sprites/brooklyn_punch.png',
    brooklyn_kick: 'assets/sprites/brooklyn_kick.png',
    brooklyn_jump: 'assets/sprites/brooklyn_jump.png',
    logan_idle: 'assets/sprites/logan_idle.png',
    logan_punch: 'assets/sprites/logan_punch.png',
    logan_kick: 'assets/sprites/logan_kick.png',
    logan_jump: 'assets/sprites/logan_jump.png',
    colin_idle: 'assets/sprites/colin_idle.png',
    colin_punch: 'assets/sprites/colin_punch.png',
    colin_kick: 'assets/sprites/colin_kick.png',
    unicorn: 'assets/sprites/unicorn.png',
    mecharex: 'assets/sprites/mecharex.png',
  },
};

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src + '?v=4';
  });
}

export async function preloadAssets() {
  const tasks = [];
  for (const [group, entries] of Object.entries(MANIFEST)) {
    for (const [key, src] of Object.entries(entries)) {
      tasks.push(
        loadImage(src).then((img) => {
          if (img) ASSETS[group][key] = img;
        })
      );
    }
  }
  await Promise.all(tasks);
  ASSETS.ready = true;
  return ASSETS;
}
