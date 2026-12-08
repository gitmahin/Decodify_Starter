import Phaser from 'phaser';
import {
  requestAdaptiveHint,
  requestNpcDialogue,
  shouldAutoEnrichNpc,
} from '@/ai/decodifyAi';
import { BOSS_DEFAULT_NAME, BOSS_PARRY_PIPS, LEVEL_COUNT } from '@/config/constants';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createPlayer, type CipherPlayer } from '@/content/player';
import { audio } from '@/core/audio';
import { BackgroundManager } from '@/core/BackgroundManager';
import { bus } from '@/core/EventBus';
import {
  floatingText,
  hitStop,
  resetHitStop,
  shakeCamera,
  squashStretch,
} from '@/core/juice';
import { TEX } from '@/core/textures';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { CrumblePlatform } from '@/entities/CrumblePlatform';
import type { DashPad } from '@/entities/DashPad';
import type { Enemy } from '@/entities/Enemy';
import type { EnemyProjectile } from '@/entities/EnemyProjectile';
import type { HeartPickup } from '@/entities/HeartPickup';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Prism } from '@/entities/Prism';
import type { Spring } from '@/entities/Spring';
import type { PhaseSwitch } from '@/entities/PhaseSwitch';
import { getLevel, levelNumber, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  pickups: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  projectiles: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  crumblePlatforms: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  switches: Phaser.Physics.Arcade.StaticGroup;
  gates: Phaser.Physics.Arcade.StaticGroup;
  dashPads: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, dash, checkpoints, switches, boss, finish).
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private levelStartX = 0;
  private tuning?: TuningPanel;
  private bg?: BackgroundManager;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.platformPrev.clear();
    resetHitStop(this);
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    const levelIdx = Math.max(0, Math.min(LEVEL_COUNT - 1, levelNumber(def.id) - 1));
    this.bg = new BackgroundManager(this);
    this.bg.create(levelIdx);
    audio.setMusicMood(theme.musicMood ?? 'bright');

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      pickups: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      projectiles: this.physics.add.group({ allowGravity: false }),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      crumblePlatforms: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      switches: this.physics.add.staticGroup(),
      gates: this.physics.add.staticGroup(),
      dashPads: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    const levelSpawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.levelStartX = levelSpawn.x;
    const cp = gameState.checkpoint;
    const spawn = cp && cp.levelId === def.id ? { x: cp.x, y: cp.y } : levelSpawn;
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // Expose initial UI hooks via registry & detect boss encounter
    this.registry.set('frostCells', gameState.frostCells);
    this.registry.set('parryReady', gameState.parryReady);
    this.registry.set('parryCooldownPct', gameState.parryCooldownPct);
    this.registry.set('bossParries', gameState.bossParries);
    this.registry.set('bossMaxParries', gameState.bossMaxParries);

    const hasBoss =
      def.id === '1-3' ||
      (def.objects ?? []).some((obj) => obj.type === 'enemy.warden' || obj.type === 'boss');
    if (hasBoss) {
      gameState.startBoss(BOSS_DEFAULT_NAME, BOSS_PARRY_PIPS);
    }

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
      prisms: gameState.prisms,
    });
    bus.emit('dash:changed', { ready: true });

    this.bindKeys();
    this.wireAudioUnlock();
    this.startAiEnrichment();

    this.events.once('shutdown', () => {
      resetHitStop(this);
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
      this.bg?.destroy();
      this.bg = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.bg?.update();

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.tickTime(delta);
    this.player.update(time, delta);
    this.carryRiders();
    this.checkPassedCheckpoints();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => !this.player.isDroppingThrough(this.time.now),
    );
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.gates);
    this.physics.add.collider(this.player, this.groups.crumblePlatforms, (_p, obj) => {
      const plat = obj as CrumblePlatform;
      if (this.player.body.blocked.down && this.player.body.bottom <= plat.body.top + 8) {
        plat.triggerStep();
      }
    });

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.pickups, (_p, object) => {
      this.handleHeart(object as HeartPickup);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.collider(this.groups.projectiles, this.level.solids, (proj) => {
      (proj as EnemyProjectile).shatter();
    });

    this.physics.add.overlap(this.player, this.groups.projectiles, (_p, object) => {
      this.handleProjectilePlayer(object as EnemyProjectile);
    });

    this.physics.add.overlap(this.groups.enemies, this.groups.projectiles, (enemyObj, projObj) => {
      this.handleProjectileEnemy(enemyObj as Enemy, projObj as EnemyProjectile);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.switches, (_p, object) => {
      this.handleSwitch(object as PhaseSwitch);
    });

    this.physics.add.overlap(this.player, this.groups.dashPads, (_p, object) => {
      this.handleDashPad(object as DashPad);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-M', () => {
      const muted = audio.toggleMute();
      bus.emit('toast', { text: muted ? 'Audio muted (M)' : 'Audio unmuted (M)' });
    });
    this.input.keyboard?.on('keydown-H', () => {
      void this.triggerAiHint();
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  private wireAudioUnlock(): void {
    const startAudio = () => {
      audio.unlock();
      const theme = resolveTheme(this.levelDef.theme);
      audio.startMusic(theme.musicMood ?? 'bright');
    };
    this.input.keyboard?.once('keydown', startAudio);
    this.input.once('pointerdown', startAudio);
  }

  private startAiEnrichment(): void {
    if (!shouldAutoEnrichNpc()) return;

    const npcs = this.groups.npcs.getChildren() as Npc[];
    const firstNpc = npcs[0];
    if (firstNpc) {
      void requestNpcDialogue(firstNpc.npcName, this.levelDef).then((lines) => {
        if (lines && firstNpc.active) {
          firstNpc.setLines(lines);
        }
      });
    }

    if (gameState.deathsOnLevel >= 2) {
      void this.triggerAiHint();
    }
  }

  async triggerAiHint(): Promise<void> {
    const hint = await requestAdaptiveHint(this.levelDef, gameState.deathsOnLevel, gameState.lives);
    if (!this.sys?.isActive()) return;
    bus.emit('toast', { text: `${hint.source === 'ai' ? '[AI Coach]' : '[Tip]'} ${hint.text}` });

    if (hint.source === 'ai') {
      const firstNpc = (this.groups.npcs.getChildren() as Npc[])[0];
      if (firstNpc && firstNpc.active) {
        void requestNpcDialogue(firstNpc.npcName, this.levelDef).then((lines) => {
          if (lines && firstNpc.active) firstNpc.setLines(lines);
        });
      }
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    const isPrism = Boolean((coin as Prism).isPrism);
    if (isPrism) {
      const awarded = gameState.addPrism(100);
      audio.play('prism');
      this.burst(coin.x, coin.y, 0x00f5d4, 14);
      floatingText(this, coin.x, coin.y - 12, `+${awarded} PRISM!`, '#00f5d4', '14px');
      shakeCamera(this, 90, 0.004);
      return;
    }

    const awarded = gameState.addCoin();
    audio.play('coin', 1 + (gameState.combo - 1) * 0.06);
    this.burst(coin.x, coin.y, 0xffd166, 6);
    if (gameState.combo >= 3) {
      floatingText(this, coin.x, coin.y - 10, `+${awarded} x${gameState.combo}`, '#ffd166');
    } else {
      floatingText(this, coin.x, coin.y - 8, `+${awarded}`, '#ffe9a8', '11px');
    }
  }

  private handleHeart(heart: HeartPickup): void {
    if (!heart.collect()) return;
    const healed = gameState.addHeart();
    audio.play('heart');
    this.burst(heart.x, heart.y, 0xef476f, 10);
    floatingText(this, heart.x, heart.y - 10, healed ? '+1 LIFE' : '+150 BONUS', '#ff8ba5');
  }

  private checkPassedCheckpoints(): void {
    for (const child of this.groups.checkpoints.getChildren()) {
      const cp = child as Checkpoint;
      if (cp.isActivated) continue;
      const passedForward = cp.respawnX >= this.levelStartX && this.player.x >= cp.respawnX - 8;
      const passedBackward = cp.respawnX < this.levelStartX && this.player.x <= cp.respawnX + 8;
      if (passedForward || passedBackward) {
        this.handleCheckpoint(cp);
      }
    }
  }

  private handleCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    if (gameState.setCheckpoint(this.levelDef.id, cp.respawnX, cp.respawnY)) {
      audio.play('checkpoint');
      this.burst(cp.x, cp.y - 24, 0x00f5d4, 14);
      floatingText(this, cp.x, cp.y - 44, 'CHECKPOINT!', '#00f5d4', '14px');
    }
  }

  private handleSwitch(sw: PhaseSwitch): void {
    if (!sw.toggle(this.time.now)) return;
    this.burst(sw.x, sw.y, 0xef476f, 10);
    const label = sw.isActive ? 'OPEN' : 'CLOSED';
    floatingText(this, sw.x, sw.y - 18, `GATE [${sw.channel.toUpperCase()}] ${label}`, '#ff9eb5');
  }

  private handleDashPad(pad: DashPad): void {
    if (!pad.canTrigger(this.time.now)) return;
    pad.trigger(this.time.now);
    audio.play('dash', 1.15);
    this.burst(pad.x, pad.y, 0x00f5d4, 10);

    const cipher = this.player as CipherPlayer;
    if (pad.dir === 'up') {
      cipher.boost(0, -TUNING.springVelocity * 0.92, this.time.now);
    } else {
      const sign = pad.dir === 'left' ? -1 : 1;
      cipher.boost(sign * TUNING.dashSpeed * 1.1, -180, this.time.now);
    }
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 20;

    if (stomping) {
      const res = enemy.stompHit(this.time.now);
      if (!res.accepted) return;

      player.bounce();
      if (res.defeated) {
        gameState.addKill();
        const awarded = gameState.addScore(enemy.points, true);
        audio.play('stomp');
        this.burst(enemy.x, enemy.y, 0x9a6cff, 10);
        floatingText(this, enemy.x, enemy.y - 16, `+${awarded}`, '#c4b5fd', '14px');
        hitStop(this, 50, 0.08);
        shakeCamera(this, 85, 0.0045);
      } else {
        hitStop(this, 70, 0.06);
        floatingText(this, enemy.x, enemy.y - 28, `${enemy.hp} HP LEFT`, '#ffd166', '13px');
      }
      return;
    }

    const cipher = player as CipherPlayer;
    if (typeof cipher.isParryActive === 'function' && cipher.isParryActive(this.time.now)) {
      cipher.triggerParryClash(enemy);
      if ('bossName' in enemy) {
        gameState.recordBossParry();
      }
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    this.burst(player.x, player.y, 0xff6b6b, 7);
    shakeCamera(this, 110, 0.006);
    hitStop(this, 55, 0.08);
    const alive = gameState.loseLife();
    bus.emit('player:damaged', { hp: gameState.lives, maxHp: 3 });
    if (!alive) this.gameOver();
  }

  private handleProjectilePlayer(proj: EnemyProjectile): void {
    if (!proj.active || proj.reflected || this.player.dead) return;

    const cipher = this.player as CipherPlayer;
    if (typeof cipher.isParryActive === 'function' && cipher.isParryActive(this.time.now)) {
      cipher.triggerParryClash();
      proj.reflect();
      return;
    }

    proj.shatter();
    if (!this.player.hurt(proj.x, this.time.now)) return;
    this.burst(this.player.x, this.player.y, 0xef3340, 7);
    shakeCamera(this, 110, 0.006);
    hitStop(this, 55, 0.08);
    const alive = gameState.loseLife();
    bus.emit('player:damaged', { hp: gameState.lives, maxHp: 3 });
    if (!alive) this.gameOver();
  }

  private handleProjectileEnemy(enemy: Enemy, proj: EnemyProjectile): void {
    if (!proj.active || !proj.reflected || !enemy.alive) return;

    const res = enemy.stompHit(this.time.now);
    proj.shatter();
    if (!res.accepted) return;

    if ('bossName' in enemy) {
      gameState.recordBossParry();
    }
    audio.play('stomp');
    hitStop(this, 50, 0.08);
    shakeCamera(this, 90, 0.0045);
    if (res.defeated) {
      gameState.addKill();
      const awarded = gameState.addScore(enemy.points, true);
      floatingText(this, enemy.x, enemy.y - 16, `+${awarded}`, '#00e5ff', '14px');
    }
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 7);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    const alive = gameState.loseLife();
    bus.emit('player:damaged', { hp: gameState.lives, maxHp: 3 });
    shakeCamera(this, 160, 0.01);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    gameState.clearCheckpoint();
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    audio.play('levelComplete');
    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    squashStretch(this, this.player, 1.15, 0.9, 180);

    const timeMs = Math.round(gameState.levelElapsedMs);
    const prevBest = save.bestFor(this.levelDef.id);
    const isNewBest =
      !prevBest ||
      gameState.score > prevBest.score ||
      (prevBest.bestTimeMs === undefined || timeMs < prevBest.bestTimeMs);

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      prisms: gameState.levelPrisms,
      bestTimeMs: timeMs,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);
    gameState.clearCheckpoint();

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
      prisms: gameState.levelPrisms,
      timeMs,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 22);
    if (!gameState.settings.reduceShake) {
      this.cameras.main.flash(180, 255, 255, 255);
    }

    this.time.delayedCall(550, () => this.finishRun('complete', timeMs, isNewBest));
  }

  private finishRun(
    outcome: RunResult['outcome'],
    timeMs?: number,
    isNewBest?: boolean,
  ): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      prisms: gameState.levelPrisms,
      timeMs,
      isNewBest,
      kills: gameState.kills,
      parryCount: gameState.parryCount,
      frostCells: gameState.frostCells,
      deaths: gameState.deathsOnLevel,
      bossDefeated: gameState.bossDefeated,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 10) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 210 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
