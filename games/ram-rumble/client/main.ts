import { startPartyApp } from '@party/ui/app-shell';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { RAM_CATALOG, RAM_MONETIZATION } from '../shared/catalog.js';
import { gameConfig, SLUG } from '../shared/config.js';
import type { RamRumblePublicState } from '../shared/types.js';
import { mountGame } from './game.js';
import { mountLobby } from './lobby.js';
import { mountRoundEnd } from './roundEnd.js';
import './style.css';

void startPartyApp<RamRumblePublicState>({
  slug: SLUG,
  gameConfig,
  messages: { ru, kk, en },
  catalog: RAM_CATALOG,
  monetization: RAM_MONETIZATION,
  mountGame,
  mountLobby,
  mountRoundEnd,
});
