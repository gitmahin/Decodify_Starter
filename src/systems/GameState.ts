import { BOSS_DEFAULT_NAME, BOSS_PARRY_PIPS } from '@/config/constants';
import { SETTINGS_KEY } from '@/config/game';
import { bus } from '@/core/EventBus';

export interface PlayerSettings {
  reduceShake: boolean;
  assistMode: boolean;
}

export interface CheckpointPos {
  levelId: string;
  x: number;
  y: number;
}

const COMBO_WINDOW_MS = 2200;
const MAX_LIVES = 3;

function loadSettings(): PlayerSettings {
  try {
    if (typeof localStorage === 'undefined') return { reduceShake: false, assistMode: false };
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { reduceShake: false, assistMode: false };
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    return {
      reduceShake: Boolean(parsed.reduceShake),
      assistMode: Boolean(parsed.assistMode),
    };
  } catch {
    return { reduceShake: false, assistMode: false };
  }
}

function saveSettings(settings: PlayerSettings): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Run state that must survive a scene restart: lives, coins, prisms, score,
 * combo, speedrun timer, checkpoints, and accessibility settings.
 */
class GameState {
  lives = MAX_LIVES;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Cipher Prisms collected in the current level. */
  levelPrisms = 0;
  /** Total prisms collected across the run. */
  prisms = 0;
  currentLevelId = '';
  /** Stage currently authorized in the active single run (allows 1-1 -> 1-2 -> 1-3 without unlocking Level Select). */
  activeRunLevelId = '1-1';

  /** Active combo streak and timestamp of last combo event. */
  combo = 0;
  private lastComboAt = 0;

  /** Checkpoint saved for the current level (cleared on new level or manual full restart). */
  checkpoint: CheckpointPos | null = null;

  /** Elapsed gameplay time in the current level (ms). */
  levelElapsedMs = 0;
  /** Deaths on the current level (used by adaptive AI hints and Result screen). */
  deathsOnLevel = 0;
  /** Enemies defeated on the current level (used by Result screen). */
  kills = 0;
  /** Successful parries on the current level (exposed for Rime combat hooks). */
  parryCount = 0;
  /** Frost Cells collected (mirrors coins if Frost Cell hook isn't driven separately). */
  frostCells = 0;
  /** Parry cooldown state for HUD. */
  parryReady = true;
  parryCooldownPct = 1;
  /** Boss state for HUD and Level 3 result screen. */
  bossActive = false;
  bossName: string = BOSS_DEFAULT_NAME;
  bossHp = 12;
  bossMaxHp = 12;
  bossParries = 0;
  bossMaxParries: number = BOSS_PARRY_PIPS;
  bossDefeated = false;

  settings: PlayerSettings = loadSettings();

  startRun(levelId: string): void {
    this.lives = MAX_LIVES;
    this.coins = 0;
    this.frostCells = 0;
    this.score = 0;
    this.prisms = 0;
    this.deathsOnLevel = 0;
    this.kills = 0;
    this.parryCount = 0;
    this.checkpoint = null;
    this.activeRunLevelId = levelId;
    this.startLevel(levelId, true);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string, resetCheckpoint = false): void {
    this.activeRunLevelId = levelId;
    const switchingLevel = this.currentLevelId !== levelId;
    if (switchingLevel) {
      this.deathsOnLevel = 0;
      this.kills = 0;
      this.parryCount = 0;
      this.checkpoint = null;
      this.levelElapsedMs = 0;
    } else if (resetCheckpoint) {
      this.checkpoint = null;
      this.levelElapsedMs = 0;
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelPrisms = 0;
    this.combo = 0;
    this.lastComboAt = 0;
    this.parryReady = true;
    this.parryCooldownPct = 1;
    this.bossActive = false;
    this.bossName = BOSS_DEFAULT_NAME;
    this.bossParries = 0;
    this.bossMaxParries = BOSS_PARRY_PIPS;
    this.bossDefeated = false;
  }

  setCheckpoint(levelId: string, x: number, y: number): boolean {
    if (
      this.checkpoint &&
      this.checkpoint.levelId === levelId &&
      Math.hypot(this.checkpoint.x - x, this.checkpoint.y - y) < 8
    ) {
      return false;
    }
    this.checkpoint = { levelId, x, y };
    bus.emit('checkpoint:activated', { x, y });
    return true;
  }

  clearCheckpoint(): void {
    this.checkpoint = null;
    this.levelElapsedMs = 0;
  }

  tickTime(deltaMs: number): void {
    this.levelElapsedMs += deltaMs;
    if (this.combo > 0 && Date.now() - this.lastComboAt > COMBO_WINDOW_MS) {
      this.combo = 0;
      bus.emit('score:changed', { score: this.score, combo: this.combo });
    }
  }

  addCoin(bonus = 0): number {
    this.coins += 1;
    this.levelCoins += 1;
    const total = this.addScore(10 + bonus, true);
    bus.emit('coins:changed', { coins: this.coins });
    return total;
  }

  addFrostCell(amount = 1): number {
    this.frostCells = Math.max(0, this.frostCells + amount);
    bus.emit('cells:changed', { cells: this.frostCells });
    return this.frostCells;
  }

  addKill(): number {
    this.kills += 1;
    bus.emit('kills:changed', { kills: this.kills });
    return this.kills;
  }

  recordParry(): number {
    this.parryCount += 1;
    bus.emit('parry:success', { count: this.parryCount });
    return this.parryCount;
  }

  setParryState(ready: boolean, cooldownPct = ready ? 1 : 0): void {
    this.parryReady = ready;
    this.parryCooldownPct = Math.max(0, Math.min(1, cooldownPct));
    bus.emit('parry:changed', { ready: this.parryReady, cooldownPct: this.parryCooldownPct });
  }

  startBoss(name: string = BOSS_DEFAULT_NAME, maxHp = 12, maxParries: number = BOSS_PARRY_PIPS): void {
    this.bossActive = true;
    this.bossName = name;
    this.bossHp = maxHp;
    this.bossMaxHp = maxHp;
    this.bossParries = 0;
    this.bossMaxParries = maxParries;
    this.bossDefeated = false;
    bus.emit('boss:started', { name, hp: maxHp, maxHp, maxParries });
  }

  recordBossParry(parries?: number, maxParries: number = this.bossMaxParries): void {
    this.bossActive = true;
    this.bossMaxParries = maxParries;
    this.bossParries = Math.min(maxParries, parries ?? this.bossParries + 1);
    bus.emit('boss:parry', { parries: this.bossParries, maxParries });
  }

  markBossDefeated(): void {
    this.bossDefeated = true;
    this.bossActive = false;
  }

  addPrism(points = 100): number {
    this.prisms += 1;
    this.levelPrisms += 1;
    const total = this.addScore(points, true);
    bus.emit('prisms:changed', { prisms: this.prisms, levelPrisms: this.levelPrisms });
    return total;
  }

  addHeart(): boolean {
    if (this.lives >= MAX_LIVES) {
      this.addScore(150, false);
      return false;
    }
    this.lives = Math.min(MAX_LIVES, this.lives + 1);
    bus.emit('lives:changed', { lives: this.lives });
    return true;
  }

  addScore(points: number, extendCombo = false): number {
    if (extendCombo) {
      const now = Date.now();
      this.combo = now - this.lastComboAt <= COMBO_WINDOW_MS ? Math.min(8, this.combo + 1) : 1;
      this.lastComboAt = now;
    }
    const mult = extendCombo && this.combo > 1 ? 1 + (this.combo - 1) * 0.25 : 1;
    const awarded = Math.round(points * mult);
    this.score += awarded;
    bus.emit('score:changed', { score: this.score, combo: this.combo });
    return awarded;
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.deathsOnLevel += 1;
    this.combo = 0;
    if (this.settings.assistMode) {
      bus.emit('lives:changed', { lives: this.lives });
      return true;
    }
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  toggleReduceShake(): boolean {
    this.settings.reduceShake = !this.settings.reduceShake;
    saveSettings(this.settings);
    return this.settings.reduceShake;
  }

  toggleAssistMode(): boolean {
    this.settings.assistMode = !this.settings.assistMode;
    saveSettings(this.settings);
    return this.settings.assistMode;
  }

  reset(): void {
    this.lives = MAX_LIVES;
    this.coins = 0;
    this.frostCells = 0;
    this.score = 0;
    this.prisms = 0;
    this.levelCoins = 0;
    this.levelPrisms = 0;
    this.combo = 0;
    this.lastComboAt = 0;
    this.checkpoint = null;
    this.levelElapsedMs = 0;
    this.deathsOnLevel = 0;
    this.kills = 0;
    this.parryCount = 0;
    this.parryReady = true;
    this.parryCooldownPct = 1;
    this.bossActive = false;
    this.bossName = BOSS_DEFAULT_NAME;
    this.bossParries = 0;
    this.bossMaxParries = BOSS_PARRY_PIPS;
    this.bossDefeated = false;
    this.currentLevelId = '';
    this.activeRunLevelId = '1-1';
  }
}

export const gameState = new GameState();
