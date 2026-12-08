import { beforeEach, describe, expect, it } from 'vitest';
import { LEVEL_COUNT, LEVEL_META } from '@/config/constants';
import { PALETTE } from '@/config/palette';
import { bus } from '@/core/EventBus';
import { allLevels, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { SaveManager } from '@/systems/SaveManager';

describe('constants, levels, palette, and UI hooks', () => {
  beforeEach(() => {
    gameState.reset();
  });

  it('hardcodes LEVEL_COUNT = 3 and exposes Snow Forest, Frozen Castle, Ice Cave', () => {
    expect(LEVEL_COUNT).toBe(3);
    const levels = allLevels();
    expect(levels).toHaveLength(3);
    expect(levels.map((l) => l.name)).toEqual(['Snow Forest', 'Frozen Castle', 'Ice Cave']);
    expect(LEVEL_META.map((m) => m.name)).toEqual(['Snow Forest', 'Frozen Castle', 'Ice Cave']);
    expect(nextLevel('1-1')?.id).toBe('1-2');
    expect(nextLevel('1-2')?.id).toBe('1-3');
    expect(nextLevel('1-3')).toBeUndefined();
  });

  it('defines a single danger red in PALETTE', () => {
    const redKeys = Object.keys(PALETTE).filter((k) => k.toLowerCase().includes('red'));
    expect(redKeys).toEqual(['dangerRed']);
  });

  it('tracks and emits kills, frost cells, parries, and boss parry hooks', () => {
    const events: string[] = [];
    const offs = [
      bus.on('kills:changed', ({ kills }) => events.push(`kills:${kills}`)),
      bus.on('cells:changed', ({ cells }) => events.push(`cells:${cells}`)),
      bus.on('parry:success', ({ count }) => events.push(`parry:${count}`)),
      bus.on('parry:changed', ({ ready }) => events.push(`parryReady:${ready}`)),
      bus.on('boss:started', ({ name }) => events.push(`bossStart:${name}`)),
      bus.on('boss:parry', ({ parries, maxParries }) => events.push(`bossParry:${parries}/${maxParries}`)),
    ];

    gameState.startRun('1-3');
    gameState.addKill();
    gameState.addFrostCell(2);
    gameState.recordParry();
    gameState.setParryState(false, 0.4);
    gameState.startBoss('Winter Knight', 3);
    gameState.recordBossParry();

    offs.forEach((off) => off());

    expect(events).toEqual([
      'kills:1',
      'cells:2',
      'parry:1',
      'parryReady:false',
      'bossStart:Winter Knight',
      'bossParry:1/3',
    ]);
  });

  it('exposes attack, parry, and dash intents cleanly on InputManager', () => {
    input.clearTransient();
    expect(input.consumeAttack()).toBe(false);
    expect(input.consumeParry()).toBe(false);
    expect(input.consumeDash()).toBe(false);
    input.setTouch('dash', true);
    expect(input.consumeDash()).toBe(true);
    expect(input.consumeDash()).toBe(false);
  });

  it('replaces Walker/Drone with Skeleton/Flyer, adds Bomber, and preserves Nova NPC', () => {
    const levels = allLevels();
    const typesByLevel = levels.map((l) => (l.objects ?? []).map((o) => o.type));

    for (const types of typesByLevel) {
      expect(types).not.toContain('enemy.walker');
      expect(types).not.toContain('enemy.drone');
    }

    expect(typesByLevel[0]).toContain('enemy.skeleton');
    expect(typesByLevel[1]).toContain('enemy.skeleton');
    expect(typesByLevel[1]).toContain('enemy.flyer');
    expect(typesByLevel[1]).toContain('enemy.bomber');
    expect(typesByLevel[2]).toContain('enemy.flyer');
    expect(typesByLevel[2]).toContain('enemy.bomber');

    const nova = levels[1].objects?.find((o) => o.name === 'Nova');
    expect(nova).toBeDefined();
    expect(nova?.type).toBe('npc.keeper');
    expect(nova?.x).toBe(5);
    expect(nova?.y).toBe(14);

    // Boss arena (x >= 44) in Level 3 has only Winter Knight (12 HP) and no stray enemies
    const level3Objects = levels[2].objects ?? [];
    const boss = level3Objects.find((o) => o.type === 'enemy.warden');
    expect(boss?.hp).toBe(12);
    const arenaEnemies = level3Objects.filter(
      (o) => o.type.startsWith('enemy.') && o.type !== 'enemy.warden' && o.x >= 44,
    );
    expect(arenaEnemies).toHaveLength(0);
  });

  it('locks levels 2 and 3 by default and resets stale v1 saves', () => {
    const map = new Map<string, string>();
    map.set(
      'decodify.save.v1',
      JSON.stringify({ version: 1, unlocked: ['1-1', '1-2', '1-3'], best: {} }),
    );
    const save = new SaveManager({
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    });
    expect(save.isUnlocked('1-1')).toBe(true);
    expect(save.isUnlocked('1-2')).toBe(false);
    expect(save.isUnlocked('1-3')).toBe(false);
  });

  it('re-locks levels 2 and 3 on run failure while preserving best records', () => {
    const map = new Map<string, string>();
    const save = new SaveManager({
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    });
    save.unlock('1-2');
    save.unlock('1-3');
    save.recordBest('1-1', { coins: 5, score: 200, bestTimeMs: 18500 });

    save.lockToFirstLevel();

    expect(save.isUnlocked('1-1')).toBe(true);
    expect(save.isUnlocked('1-2')).toBe(false);
    expect(save.isUnlocked('1-3')).toBe(false);
    expect(save.bestFor('1-1')?.bestTimeMs).toBe(18500);
  });

  it('tracks activeRunLevelId in memory for single-run progression without unlocking saves', () => {
    gameState.startRun('1-1');
    expect(gameState.activeRunLevelId).toBe('1-1');
    gameState.startLevel('1-2', true);
    expect(gameState.activeRunLevelId).toBe('1-2');
    gameState.reset();
    expect(gameState.activeRunLevelId).toBe('1-1');
  });
});
