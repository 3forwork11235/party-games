import { ArraySchema, MapSchema, type } from '@colyseus/schema';
import { CoreState } from '@party/core/server';
import { DEFAULT_ROUNDS } from './config.js';

export class RamRumbleState extends CoreState {
  @type('number') rounds = DEFAULT_ROUNDS;
  /** Погода текущего (в roundEnd — уже следующего) раунда. */
  @type('string') weather = 'normal';
  /** Индекс барана → playerId. */
  @type(['string']) order = new ArraySchema<string>();
  @type(['string']) alive = new ArraySchema<string>();
  /** Порядок падения. */
  @type(['string']) falls = new ArraySchema<string>();
  /** Сколько баранов столкнул игрок за раунд. */
  @type({ map: 'number' }) knocks = new MapSchema<number>();
  /** Жертва → кто столкнул. */
  @type({ map: 'string' }) lastKnocker = new MapSchema<string>();
}
