import { startPartyApp } from '@party/ui/app-shell';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { DOODLE_CATALOG, DOODLE_MONETIZATION } from '../shared/catalog.js';
import { gameConfig, SLUG } from '../shared/config.js';
import type { DoodleChainPublicState } from '../shared/types.js';
import { mountGame } from './game.js';
import { mountLobby } from './lobby.js';
import { mountRoundEnd } from './reveal.js';
import './style.css';
import './show.css';

void startPartyApp<DoodleChainPublicState>({
  slug: SLUG,
  gameConfig,
  messages: { ru, kk, en },
  catalog: DOODLE_CATALOG,
  monetization: DOODLE_MONETIZATION,
  mountGame,
  mountLobby,
  mountRoundEnd,
});
