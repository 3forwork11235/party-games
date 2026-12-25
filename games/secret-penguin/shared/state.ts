import { ArraySchema, MapSchema, type } from '@colyseus/schema';
import { CoreState } from '@party/core/server';
import { DEFAULT_ROUNDS } from './config.js';

export class SecretPenguinState extends CoreState {
  @type('number') rounds = DEFAULT_ROUNDS;
  /** playerId → оставшиеся снежки. */
  @type({ map: 'number' }) balls = new MapSchema<number>();
  /** Пойманные игроки. */
  @type(['string']) caught = new ArraySchema<string>();
  /** Id лежащих пингвинов. */
  @type(['number']) down = new ArraySchema<number>();
  /** Серверное время конца музыки, 0 — музыки нет. */
  @type('number') freezeUntil = 0;
  /** playerId → рыбы за раунд; только в roundEnd. */
  @type({ map: 'number' }) fishTotal = new MapSchema<number>();
  /** playerId → id пингвина: пойманные сразу, остальные в roundEnd. */
  @type({ map: 'number' }) reveal = new MapSchema<number>();
  /** жертва → кто поймал. */
  @type({ map: 'string' }) catches = new MapSchema<string>();
}
