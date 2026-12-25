import { ArraySchema, MapSchema, type } from '@colyseus/schema';
import { CoreState } from '@party/core/server';
import { DEFAULT_ROUNDS } from './config.js';

export class SubPanicState extends CoreState {
  @type('number') rounds = DEFAULT_ROUNDS;
  /** Язык названий приборов; '' — ещё не выбран. */
  @type('string') lang = '';
  @type('number') hull = 100;
  @type('number') progress = 0;
  @type('string') event = '';
  @type('number') eventEndsAt = 0;
  @type('number') eventCount = 0;
  @type('number') eventGoal = 0;
  @type(['string']) holding = new ArraySchema<string>();
  @type('string') outcome = '';
  /** Выполнено на своём пульте (за погружение). */
  @type({ map: 'number' }) done = new MapSchema<number>();
  /** Сколько своих команд выполнено (за погружение). */
  @type({ map: 'number' }) voiced = new MapSchema<number>();
}
