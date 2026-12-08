import { beforeEach, describe, expect, it } from 'vitest';
import { LEVEL_COUNT, LEVEL_META } from '@/config/constants';
import { PALETTE } from '@/config/palette';
import { bus } from '@/core/EventBus';
import { allLevels, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';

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
});
