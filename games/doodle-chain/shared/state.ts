import { ArraySchema, MapSchema, type } from '@colyseus/schema';
import { CoreState } from '@party/core/server';
import type { Stage } from './types.js';

export class DoodleChainState extends CoreState {
  @type('number') rounds = 1;
  /** Язык фраз ботов и заглушек. */
  @type('string') lang = 'ru';
  @type('string') stage: Stage = '';
  @type('number') step = 0;
  /** Длина цепочки. */
  @type('number') steps = 0;
  @type(['string']) order = new ArraySchema<string>();
  @type(['string']) ready = new ArraySchema<string>();
  @type('number') album = 0;
  @type('number') page = 0;
  @type('string') albumOwner = '';
  /** `альбом/страница/playerId` → реакция. */
  @type({ map: 'number' }) reactions = new MapSchema<number>();
  /** Лучшие страницы круга через запятую (только после show). */
  @type('string') best = '';
}
