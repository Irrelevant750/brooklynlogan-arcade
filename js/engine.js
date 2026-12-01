// 60fps 2D Fighting Game Engine (Street Fighter / MvC / Neo Geo feel)

import {
  GAME_WIDTH,
  GAME_HEIGHT,
  GROUND_Y,
  STAGE_LEFT,
  STAGE_RIGHT,
  CHARACTERS,
} from './config.js';
import { audio } from './audio.js';
import { drawStage } from './stages.js';
import { drawFighter, drawProjectiles, drawParticles, drawHUD } from './renderer.js';

const GRAVITY = 0.92;

export class FightingEngine {
  constructor(canvas, input, onMatchEnd) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.onMatchEnd = onMatchEnd;

    this.running = false;
    this.time = 0;
    this.stageId = 'carnival';
    this.vsCpu = false;

    this.fighters = [];
    this.projectiles = [];
    this.particles = [];

    this.roundsWon = [0, 0];
    this.roundNumber = 1;
    this.roundTimer = 99;
    this.phase = 'intro'; // intro | fight | ko | match_over
    this.phaseTimer = 0;

    this.bannerText = '';
    this.bannerTimer = 0;
    this.hyperBanner = null;
    this.hitstop = 0;
    this.shake = 0;
    this.screenFlash = 0;

    this.aiCooldown = 0;
  }

  startMatch({ p1Char, p2Char, stageId, vsCpu }) {
    this.p1Char = p1Char;
    this.p2Char = p2Char;
    this.stageId = stageId || 'carnival';
    this.vsCpu = !!vsCpu;
    this.roundsWon = [0, 0];
    this.roundNumber = 1;
    this.running = true;
    this._startRound();
  }

  stop() {
    this.running = false;
  }

  _createFighter(charId, playerIndex, x, facing) {
    const cfg = CHARACTERS[charId];
    return {
      charId,
      playerIndex,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      onGround: true,
      width: cfg.width,
      height: cfg.height,
      hp: cfg.maxHp,
      displayHp: cfg.maxHp,
      maxHp: cfg.maxHp,
      energy: 35, // Start with a bit of juice so kids can try specials quickly!
      state: 'idle', // idle | walk | crouch | jump | punch | kick | special1 | special2 | hyper | block | hitstun | ko
      attackTimer: 0,
      attackDuration: 0,
      attackHitDone: false,
      hitstunTimer: 0,
      comboCount: 0,
      comboDecay: 0,
      hyperAura: 0,
      landSquash: 0,
    };
  }

  _startRound() {
    this.fighters = [
      this._createFighter(this.p1Char, 0, 340, 1),
      this._createFighter(this.p2Char, 1, 940, -1),
    ];
    this.projectiles = [];
    this.particles = [];
    this.roundTimer = 99;
    this.phase = 'intro';
    this.phaseTimer = 1.6;
    this.bannerText = `ROUND ${this.roundNumber}`;
    this.bannerTimer = 1.1;
    this.hyperBanner = null;
    this.hitstop = 0;
    this.shake = 0;
    this.input.clearBuffers();
    audio.roundBell();
    audio.announce(`Round ${this.roundNumber}`);
  }

  step(dt) {
    if (!this.running) return;
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;

    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - clampedDt * 3);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - clampedDt * 38);

    // Hyper Combo dramatic freeze-frame cut-in
    if (this.hyperBanner && this.hyperBanner.timer > 0) {
      this.hyperBanner.timer -= clampedDt;
      if (this.hyperBanner.timer <= 0) {
        const cb = this.hyperBanner.onComplete;
        this.hyperBanner = null;
        if (cb) cb();
      }
      this.render();
      return;
    }

    // Impact hitstop freeze
    if (this.hitstop > 0) {
      this.hitstop -= clampedDt;
      this.render();
      return;
    }

    // Update ghost health bar smoothly
    for (const f of this.fighters) {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - clampedDt * 240);
      } else {
        f.displayHp = f.hp;
      }
      if (f.hyperAura > 0) f.hyperAura = Math.max(0, f.hyperAura - clampedDt);
      if (f.landSquash > 0) f.landSquash = Math.max(0, f.landSquash - clampedDt * 6);
      if (f.comboDecay > 0) {
        f.comboDecay -= clampedDt;
        if (f.comboDecay <= 0) f.comboCount = 0;
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= clampedDt;
    }

    // Phase management
    if (this.phase === 'intro') {
      this.phaseTimer -= clampedDt;
      if (this.phaseTimer <= 0.55 && this.bannerText !== 'FIGHT!') {
        this.bannerText = 'FIGHT!';
        this.bannerTimer = 0.7;
        audio.roundBell();
        audio.announce('Fight!');
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
      }
    } else if (this.phase === 'fight') {
      this.roundTimer = Math.max(0, this.roundTimer - clampedDt);
      if (this.roundTimer <= 0) {
        this._finishRoundByTime();
      } else {
        const in1 = this.input.poll('p1');
        const in2 = this.vsCpu ? this._computeCpuInput(clampedDt) : this.input.poll('p2');
        this._updateFighter(this.fighters[0], this.fighters[1], in1, clampedDt);
        this._updateFighter(this.fighters[1], this.fighters[0], in2, clampedDt);
        this._resolvePushboxes();
        this._updateProjectiles(clampedDt);
      }
    } else if (this.phase === 'ko') {
      // Let physics settle during K.O. slow-mo
      for (const f of this.fighters) {
        this._applyPhysics(f, clampedDt * 0.5);
      }
      this._updateProjectiles(clampedDt * 0.5);
      this.phaseTimer -= clampedDt;
      if (this.phaseTimer <= 0) {
        if (this.roundsWon[0] >= 2 || this.roundsWon[1] >= 2) {
          this.phase = 'match_over';
          this.running = false;
          const winnerIdx = this.roundsWon[0] >= 2 ? 0 : 1;
          if (this.onMatchEnd) {
            this.onMatchEnd(winnerIdx, this.fighters[winnerIdx].charId);
          }
        } else {
          this.roundNumber++;
          this._startRound();
        }
      }
    }

    this._updateParticles(clampedDt);
    this.render();
  }

  _updateFighter(f, opp, inp, dt) {
    const cfg = CHARACTERS[f.charId];

    // Passive energy trickle so rounds stay action-packed
    f.energy = Math.min(100, f.energy + dt * 3.4);

    // Hitstun / Blockstun
    if (f.hitstunTimer > 0) {
      f.hitstunTimer -= dt;
      if (f.hitstunTimer <= 0 && f.state !== 'ko') {
        f.state = 'idle';
      }
      this._applyPhysics(f, dt);
      return;
    }

    // Active attack timer
    if (f.attackTimer > 0) {
      f.attackTimer -= dt;
      const progress = 1 - f.attackTimer / f.attackDuration;

      // Melee hitbox check on active frames
      if (!f.attackHitDone && (f.state === 'punch' || f.state === 'kick') && progress >= 0.3 && progress <= 0.72) {
        this._checkMeleeHit(f, opp);
      }

      if (f.attackTimer <= 0) {
        f.state = f.onGround ? 'idle' : 'jump';
        f.attackHitDone = false;
      }
      this._applyPhysics(f, dt);
      return;
    }

    // Auto-face opponent when on ground
    if (f.onGround) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    const holdingForward = (f.facing === 1 && inp.right) || (f.facing === -1 && inp.left);
    const holdingBack = (f.facing === 1 && inp.left) || (f.facing === -1 && inp.right);

    // 1. SPECTACULAR HYPER COMBO (Punch + Kick together when Energy == 100%)
    if (inp.hyper && f.energy >= 100) {
      this._triggerHyperCombo(f, opp);
      return;
    }

    // 2. SPECIAL MOVE 1: Forward + Punch OR Touch Power 1 (uses 25 energy)
    if ((inp.sp1 || (inp.punch && holdingForward)) && f.energy >= 25) {
      this._triggerSpecial1(f);
      return;
    }

    // 3. SPECIAL MOVE 2: (Forward or Down) + Kick OR Touch Power 2 (uses 25 energy)
    if ((inp.sp2 || (inp.kick && (holdingForward || inp.down))) && f.energy >= 25) {
      this._triggerSpecial2(f);
      return;
    }

    // 4. Standard Punch / Kick
    if (inp.punch) {
      f.state = 'punch';
      f.attackDuration = 0.24;
      f.attackTimer = 0.24;
      f.attackHitDone = false;
      if (f.onGround) f.vx = f.facing * 2.4;
      audio.whoosh();
      this._applyPhysics(f, dt);
      return;
    }

    if (inp.kick) {
      f.state = 'kick';
      f.attackDuration = 0.3;
      f.attackTimer = 0.3;
      f.attackHitDone = false;
      if (f.onGround) f.vx = f.facing * 3.2;
      audio.whoosh();
      this._applyPhysics(f, dt);
      return;
    }

    // Movement & Jump & Crouch
    if (inp.jump && f.onGround) {
      f.vy = cfg.jumpForce;
      f.onGround = false;
      f.state = 'jump';
      audio.jump();
    }

    if (f.onGround) {
      if (inp.down) {
        f.vx *= 0.6;
        f.state = 'crouch';
      } else if (inp.left && !inp.right) {
        f.vx = -cfg.speed;
        f.state = holdingBack && this._isOpponentAttacking(opp) ? 'block' : 'walk';
      } else if (inp.right && !inp.left) {
        f.vx = cfg.speed;
        f.state = holdingBack && this._isOpponentAttacking(opp) ? 'block' : 'walk';
      } else {
        f.vx *= 0.72;
        if (Math.abs(f.vx) < 0.2) f.vx = 0;
        f.state = 'idle';
      }
    } else {
      // Slight air control
      if (inp.left) f.vx = Math.max(-cfg.speed, f.vx - 0.35);
      if (inp.right) f.vx = Math.min(cfg.speed, f.vx + 0.35);
    }

    this._applyPhysics(f, dt);
  }

  _isOpponentAttacking(opp) {
    return (
      opp.state === 'punch' ||
      opp.state === 'kick' ||
      opp.state === 'special1' ||
      opp.state === 'special2' ||
      opp.state === 'hyper' ||
      this.projectiles.some((p) => p.owner === opp.playerIndex)
    );
  }

  _applyPhysics(f, dt) {
    const scale = dt * 60;
    f.x += f.vx * scale;
    f.y += f.vy * scale;

    if (!f.onGround) {
      f.vy += GRAVITY * scale;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.onGround = true;
        f.landSquash = 1.0;
        if (f.state === 'jump') f.state = 'idle';
        audio.land();
        this._spawnDust(f.x, GROUND_Y);
      }
    } else {
      f.vx *= Math.pow(0.84, scale);
    }

    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  }

  _resolvePushboxes() {
    const [a, b] = this.fighters;
    const minDist = (a.width + b.width) * 0.56;
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    if (dist < minDist && Math.abs(a.y - b.y) < 110) {
      const overlap = (minDist - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      a.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, a.x - dir * overlap));
      b.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, b.x + dir * overlap));
    }
  }

  _checkMeleeHit(atk, def) {
    const reach = atk.state === 'kick' ? 112 : 96;
    const dx = (def.x - atk.x) * atk.facing;
    const dy = Math.abs(def.y - atk.y);
    if (dx > -15 && dx < reach && dy < 110) {
      atk.attackHitDone = true;
      const dmg = atk.state === 'kick' ? 68 : 48;
      const heavy = atk.state === 'kick';
      this._dealDamage(atk, def, dmg, heavy, atk.facing * (heavy ? 10 : 6.5), heavy ? -4 : 0);
    }
  }

  _triggerSpecial1(f) {
    f.energy -= 25;
    f.state = 'special1';
    f.attackDuration = 0.36;
    f.attackTimer = 0.36;
    f.vx = 0;

    if (f.charId === 'brooklyn') {
      // Fairy Swarm: 3 weaving glowing fairies!
      audio.fairySparkle();
      const colors = ['#ff4fd8', '#4df3ff', '#ffe066'];
      for (let i = 0; i < 3; i++) {
        this.projectiles.push({
          owner: f.playerIndex,
          kind: 'fairy',
          x: f.x + f.facing * 52,
          y: f.y - 78 + (i - 1) * 28,
          vx: f.facing * (8.5 + i * 0.8),
          vy: 0,
          facing: f.facing,
          radius: 26,
          damage: 42,
          life: 2.2,
          seed: i * 2.1,
          color: colors[i],
        });
      }
    } else if (f.charId === 'logan') {
      // Robo-Drone Laser!
      audio.dinoLaser();
      this.projectiles.push({
        owner: f.playerIndex,
        kind: 'drone_laser',
        x: f.x + f.facing * 64,
        y: f.y - 82,
        vx: f.facing * 13.5,
        vy: 0,
        facing: f.facing,
        radius: 34,
        damage: 95,
        life: 1.8,
        seed: 0,
      });
    } else {
      // Colin: Psychedelic EM Sine Wave!
      audio.emWave();
      this.projectiles.push({
        owner: f.playerIndex,
        kind: 'em_wave',
        x: f.x + f.facing * 68,
        y: f.y - 96,
        vx: f.facing * 11.2,
        vy: 0,
        facing: f.facing,
        radius: 42,
        damage: 105,
        life: 2.0,
        seed: 0,
      });
    }
  }

  _triggerSpecial2(f) {
    f.energy -= 25;
    f.state = 'special2';
    f.attackDuration = 0.42;
    f.attackTimer = 0.42;
    f.vx = f.facing * 4;

    if (f.charId === 'brooklyn') {
      // Unicorn Prism Lance!
      audio.unicornBeam();
      this.projectiles.push({
        owner: f.playerIndex,
        kind: 'unicorn_lance',
        x: f.x + f.facing * 75,
        y: f.y - 78,
        vx: f.facing * 15.5,
        vy: 0,
        facing: f.facing,
        radius: 46,
        damage: 112,
        life: 1.4,
        seed: 0,
      });
    } else if (f.charId === 'logan') {
      // Holographic Cyber-Dino Chomp!
      audio.dinoRoar();
      this.projectiles.push({
        owner: f.playerIndex,
        kind: 'dino_chomp',
        x: f.x + f.facing * 88,
        y: f.y - 76,
        vx: f.facing * 10.5,
        vy: 0,
        facing: f.facing,
        radius: 56,
        damage: 122,
        life: 0.95,
        seed: 0,
      });
    } else {
      // Colin: Rotating Circuit Aegis Pulse (blocks & blasts!)
      audio.emWave();
      this.projectiles.push({
        owner: f.playerIndex,
        kind: 'circuit_shield',
        x: f.x + f.facing * 72,
        y: f.y - 94,
        vx: f.facing * 5.2,
        vy: 0,
        facing: f.facing,
        radius: 74,
        damage: 118,
        life: 0.85,
        seed: 0,
        destroysProjectiles: true,
      });
    }
  }

  _triggerHyperCombo(f, opp) {
    const cfg = CHARACTERS[f.charId];
    f.energy = 0;
    f.state = 'hyper';
    f.attackDuration = 1.25;
    f.attackTimer = 1.25;
    f.hyperAura = 2.0;
    f.vx = 0;
    audio.hyperActivate();
    audio.announce('Hyper Combo!');
    this.screenFlash = 0.85;
    this.shake = 14;

    // Dramatic MvC cut-in banner before unleashing the giant power!
    this.hyperBanner = {
      charId: f.charId,
      fighterName: cfg.name,
      moveName: cfg.moves.hyper.name,
      accent: cfg.accent,
      secondary: cfg.secondary,
      timer: 0.95,
      onComplete: () => {
        this.shake = 22;
        if (f.charId === 'brooklyn') {
          audio.unicornBeam();
          audio.fairySparkle();
          this.projectiles.push({
            owner: f.playerIndex,
            kind: 'unicorn_hyper',
            x: f.x - f.facing * 120,
            y: GROUND_Y - 95,
            vx: f.facing * 14.5,
            vy: 0,
            facing: f.facing,
            radius: 125,
            damage: 255,
            life: 2.2,
            piercing: true,
            hitCooldown: 0,
            multiHit: true,
          });
        } else if (f.charId === 'logan') {
          audio.dinoRoar();
          audio.dinoLaser();
          this.projectiles.push({
            owner: f.playerIndex,
            kind: 'mecharex_hyper',
            x: f.x + f.facing * 70,
            y: GROUND_Y - 120,
            vx: f.facing * 3.5,
            vy: 0,
            facing: f.facing,
            radius: 165,
            damage: 265,
            life: 1.45,
            piercing: true,
            beamReach: 560,
            hitCooldown: 0,
            multiHit: true,
          });
        } else {
          audio.emWave();
          this.projectiles.push({
            owner: f.playerIndex,
            kind: 'em_hyper',
            x: f.x + f.facing * 56,
            y: f.y - 102,
            vx: 0,
            vy: 0,
            facing: f.facing,
            radius: 130,
            damage: 270,
            life: 1.35,
            piercing: true,
            beamReach: 760,
            hitCooldown: 0,
            multiHit: true,
          });
        }
      },
    };
  }

  _updateProjectiles(dt) {
    const scale = dt * 60;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * scale;
      p.y += p.vy * scale;

      if (p.kind === 'fairy') {
        p.y += Math.sin(this.time * 12 + p.seed) * 2.2 * scale;
      }

      if (p.hitCooldown > 0) p.hitCooldown -= dt;

      // Circuit shield destroys enemy projectiles!
      if (p.destroysProjectiles) {
        for (let j = this.projectiles.length - 1; j >= 0; j--) {
          const other = this.projectiles[j];
          if (other.owner !== p.owner && !other.piercing) {
            const d = Math.hypot(other.x - p.x, other.y - p.y);
            if (d < p.radius + other.radius) {
              this._spawnHitSparks(other.x, other.y, '#00f5b8', 10);
              this.projectiles.splice(j, 1);
              if (j < i) i--;
            }
          }
        }
      }

      // Check hit against opponent
      const opp = this.fighters[1 - p.owner];
      const atk = this.fighters[p.owner];
      if (opp.state !== 'ko' && (!p.hitCooldown || p.hitCooldown <= 0)) {
        const oppCenterY = opp.y - opp.height * 0.5;
        let hit = false;

        if (p.beamReach) {
          const dx = (opp.x - p.x) * p.facing;
          const dy = Math.abs(oppCenterY - p.y);
          if (dx > -30 && dx < p.beamReach && dy < 130) {
            hit = true;
          }
        } else {
          const dist = Math.hypot(opp.x - p.x, oppCenterY - p.y);
          if (dist < p.radius + 36) {
            hit = true;
          }
        }

        if (hit) {
          if (p.multiHit) {
            this._dealDamage(atk, opp, Math.round(p.damage / 4), true, p.facing * 8, -3);
            p.hitCooldown = 0.22;
          } else {
            this._dealDamage(atk, opp, p.damage, true, p.facing * 9.5, -3.5);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      }

      if (p.life <= 0 || p.x < -300 || p.x > GAME_WIDTH + 300) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  _dealDamage(atk, def, rawDmg, heavy, kbX, kbY) {
    // Check if defender is holding back (blocking)
    const isBlocking = def.state === 'block' && def.onGround;
    const dmg = isBlocking ? Math.round(rawDmg * 0.22) : rawDmg;

    def.hp = Math.max(0, def.hp - dmg);
    atk.energy = Math.min(100, atk.energy + (isBlocking ? 6 : 12));
    def.energy = Math.min(100, def.energy + (isBlocking ? 8 : 11));

    const hitX = (atk.x + def.x) * 0.5;
    const hitY = def.y - def.height * 0.58;

    if (isBlocking) {
      def.vx = kbX * 0.45;
      def.hitstunTimer = 0.14;
      audio.block();
      this._spawnHitSparks(hitX, hitY, '#4df3ff', 8);
    } else {
      def.vx = kbX;
      if (kbY < 0 && def.onGround) {
        def.vy = kbY;
        def.onGround = false;
      }
      def.state = 'hitstun';
      def.hitstunTimer = heavy ? 0.34 : 0.22;
      def.attackTimer = 0;

      atk.comboCount++;
      atk.comboDecay = 1.65;

      this.hitstop = heavy ? 0.075 : 0.045;
      this.shake = heavy ? 11 : 5;
      audio.hit(heavy, atk.comboCount);
      this._spawnHitSparks(hitX, hitY, CHARACTERS[atk.charId].accent, heavy ? 18 : 10);
    }

    // Check K.O.!
    if (def.hp <= 0) {
      this._triggerKO(atk, def);
    }
  }

  _triggerKO(winner, loser) {
    loser.state = 'ko';
    loser.vx = winner.facing * 12;
    loser.vy = -8;
    loser.onGround = false;
    this.roundsWon[winner.playerIndex]++;
    this.phase = 'ko';
    this.phaseTimer = 2.4;
    this.bannerText = 'K.O.!';
    this.bannerTimer = 2.2;
    this.shake = 24;
    this.screenFlash = 0.7;
    audio.koBoom();
    audio.announce('K. O.!');
  }

  _finishRoundByTime() {
    const [p1, p2] = this.fighters;
    const winner = p1.hp >= p2.hp ? p1 : p2;
    const loser = winner === p1 ? p2 : p1;
    this.roundsWon[winner.playerIndex]++;
    this.phase = 'ko';
    this.phaseTimer = 2.2;
    this.bannerText = 'TIME OVER!';
    this.bannerTimer = 2.0;
    loser.state = 'idle';
    audio.roundBell();
  }

  // Fun, responsive CPU AI for 1-Player Arcade Mode
  _computeCpuInput(dt) {
    const cpu = this.fighters[1];
    const p1 = this.fighters[0];
    const dist = Math.abs(p1.x - cpu.x);
    const out = { left: false, right: false, up: false, down: false, punch: false, kick: false, hyper: false, jump: false };

    this.aiCooldown -= dt;

    // Unleash Hyper Combo when meter is full!
    if (cpu.energy >= 100 && dist < 520 && Math.random() < 0.05) {
      out.hyper = true;
      return out;
    }

    // Block incoming attacks sometimes
    if (this._isOpponentAttacking(p1) && dist < 170 && Math.random() < 0.55) {
      if (cpu.facing === -1) out.right = true;
      else out.left = true;
      return out;
    }

    // Approach or space
    if (dist > 115) {
      if (p1.x < cpu.x) out.left = true;
      else out.right = true;

      // Occasional ranged special!
      if (this.aiCooldown <= 0 && cpu.energy >= 25 && dist > 230 && Math.random() < 0.035) {
        out.punch = true;
        this.aiCooldown = 1.1;
      }
    } else if (this.aiCooldown <= 0) {
      const r = Math.random();
      if (r < 0.45) {
        out.punch = true;
      } else if (r < 0.8) {
        out.kick = true;
        if (cpu.energy >= 25 && Math.random() < 0.4) out.down = true;
      } else {
        out.jump = true;
      }
      this.aiCooldown = 0.34 + Math.random() * 0.35;
    }

    return out;
  }

  _spawnHitSparks(x, y, color, count) {
    // Dramatic comic-book radial starburst clash (just like the video!)
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: count >= 14 ? 76 : 44,
      color: count >= 14 ? '#ffbe2e' : color,
      kind: 'starburst',
      life: 0.28,
      maxLife: 0.28,
    });
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 32,
      color: '#ffffff',
      kind: 'ring',
      life: 0.24,
      maxLife: 0.24,
    });
    if (count >= 14) {
      // Comic-book thick dark/orange explosion smoke clouds (just like the video!)
      for (let s = 0; s < 5; s++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 60,
          y: y + (Math.random() - 0.5) * 50,
          vx: (Math.random() - 0.5) * 4.5,
          vy: -1.5 - Math.random() * 3,
          size: 16 + Math.random() * 16,
          color: s % 2 === 0 ? '#242736' : '#ff6b1a',
          kind: 'smoke',
          life: 0.45 + Math.random() * 0.2,
          maxLife: 0.65,
        });
      }
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 11;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 5 + Math.random() * 8,
        color: i % 2 === 0 ? color : '#ffe066',
        kind: 'spark',
        angle: a,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.45,
      });
    }
  }

  _spawnDust(x, y) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y - 4,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 2.5,
        size: 5 + Math.random() * 6,
        color: 'rgba(255,255,255,0.55)',
        kind: 'dot',
        life: 0.3,
        maxLife: 0.3,
      });
    }
  }

  _updateParticles(dt) {
    const scale = dt * 60;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * scale;
      pt.y += pt.vy * scale;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    // Screen shake offset
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    const midX = this.fighters.length === 2 ? (this.fighters[0].x + this.fighters[1].x) * 0.5 - GAME_WIDTH * 0.5 : 0;
    drawStage(ctx, this.stageId, this.time, midX);

    // Draw fighters
    for (const f of this.fighters) {
      drawFighter(ctx, f, this.time);
    }

    // Draw specials, summons & Hyper Combos
    drawProjectiles(ctx, this.projectiles, this.time);
    drawParticles(ctx, this.particles);

    // White impact flash
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.screenFlash * 0.65})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    ctx.restore();

    // Draw arcade HUD unshaken
    if (this.fighters.length === 2) {
      drawHUD(ctx, this, this.time);
    }
  }
}
