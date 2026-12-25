import { type } from '@colyseus/schema';
import { CoreState } from '@party/core/server';

export class RamRumbleState extends CoreState {
  /** Пример игрового поля: число нажатий в текущем раунде. */
  @type('number') taps = 0;
}
