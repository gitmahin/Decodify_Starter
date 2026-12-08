import { registerEntity } from '@/core/Registry';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { CrumblePlatform } from '@/entities/CrumblePlatform';
import { DashPad, type DashPadDir } from '@/entities/DashPad';
import { Goal } from '@/entities/Goal';
import { HeartPickup } from '@/entities/HeartPickup';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { PhaseGate } from '@/entities/PhaseGate';
import { PhaseSwitch } from '@/entities/PhaseSwitch';
import { Prism } from '@/entities/Prism';
import { Bomber } from '@/entities/enemies/Bomber';
import { Charger } from '@/entities/enemies/Charger';
import { Flyer } from '@/entities/enemies/Flyer';
import { Skeleton } from '@/entities/enemies/Skeleton';
import { Warden } from '@/entities/enemies/Warden';

/**
 * Every object in a level JSON is created by a factory registered below.
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.skeleton', (scene, spec) => new Skeleton(scene, spec.x, spec.y));
registerEntity('enemy.bomber', (scene, spec) => new Bomber(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ---------------------------------------------------- custom cast & world */

registerEntity('prism', (scene, spec) => new Prism(scene, spec.x, spec.y));

registerEntity('heart', (scene, spec) => new HeartPickup(scene, spec.x, spec.y));

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity('platform.crumble', (scene, spec) => new CrumblePlatform(scene, spec.x, spec.y));

registerEntity('switch.phase', (scene, spec) => {
  return new PhaseSwitch(
    scene,
    spec.x,
    spec.y,
    String(spec.channel ?? 'a'),
    Boolean(spec.repeatable ?? false),
  );
});

registerEntity('gate.phase', (scene, spec) => {
  return new PhaseGate(
    scene,
    spec.x,
    spec.y,
    String(spec.channel ?? 'a'),
    Boolean(spec.startOpen ?? false),
  );
});

registerEntity('pad.dash', (scene, spec) => {
  const rawDir = String(spec.dir ?? 'right');
  const dir: DashPadDir = rawDir === 'left' || rawDir === 'up' ? rawDir : 'right';
  return new DashPad(scene, spec.x, spec.y, dir);
});

registerEntity('enemy.flyer', (scene, spec) => {
  return new Flyer(scene, spec.x, spec.y, {
    dx: spec.dx !== undefined ? Number(spec.dx) : undefined,
    dy: spec.dy !== undefined ? Number(spec.dy) : undefined,
    speed: spec.speed !== undefined ? Number(spec.speed) : undefined,
  });
});

registerEntity('enemy.charger', (scene, spec) => new Charger(scene, spec.x, spec.y));

registerEntity('enemy.warden', (scene, spec) => {
  return new Warden(scene, spec.x, spec.y, spec.hp !== undefined ? Number(spec.hp) : 3);
});

registerEntity('npc.byte', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Byte'),
    lines: Array.isArray(spec.lines)
      ? spec.lines.map(String)
      : ['Press SHIFT to dash mid-air, E to slash, R to parry!', 'You can wall-jump off vertical shafts too.'],
  }).setTint(0x7ef2d0);
});

registerEntity('npc.wren', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Wren'),
    lines: Array.isArray(spec.lines)
      ? spec.lines.map(String)
      : ['Crumbling tiles reform after 3 seconds.', 'Keep your momentum flowing!'],
  }).setTint(0xffc48a);
});
