import { startPartyApp } from '@party/ui/app-shell';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { gameConfig, SLUG } from '../shared/config.js';
import type { SubPanicPublicState } from '../shared/types.js';
import { mountGame } from './game.js';

void startPartyApp<SubPanicPublicState>({
  slug: SLUG,
  gameConfig,
  messages: { ru, kk, en },
  mountGame,
});
