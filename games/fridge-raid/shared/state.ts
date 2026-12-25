import { ArraySchema, MapSchema, type } from '@colyseus/schema';
import { CoreState } from '@party/core/server';
import { DEFAULT_ROUNDS } from './config.js';

export class FridgeRaidState extends CoreState {
  @type('number') rounds = DEFAULT_ROUNDS;
  @type('string') stage = 'draw';
  /** Номер карты ночи; пока cards.length < step — идёт интрига. */
  @type('number') step = 0;
  /** Открытые за ночь карты: `t:7`, `n:cat`, `cake`. */
  @type(['string']) cards = new ArraySchema<string>();
  /** Вид шума → сколько карт убрано из колоды. */
  @type({ map: 'number' }) gone = new MapSchema<number>();
  @type(['string']) inside = new ArraySchema<string>();
  @type({ map: 'number' }) bags = new MapSchema<number>();
  /** Унесено за эту ночь. */
  @type({ map: 'number' }) banked = new MapSchema<number>();
  @type('number') crumbs = 0;
  @type('boolean') cakeOnTable = false;
  /** Кто уже решил (без самого решения). */
  @type(['string']) chosen = new ArraySchema<string>();
  /** Решения — только на стадии reveal. */
  @type({ map: 'string' }) actions = new MapSchema<string>();
  /** Изменения на последнем шаге, ±. */
  @type({ map: 'number' }) loot = new MapSchema<number>();
  @type(['string']) grabUsed = new ArraySchema<string>();
  /** Вид шума, разбудившего бабушку, или ''. */
  @type('string') woke = '';
}
