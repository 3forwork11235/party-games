import { startPartyApp } from '@party/ui/app-shell';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { FRIDGE_CATALOG, FRIDGE_MONETIZATION } from '../shared/catalog.js';
import { gameConfig, SLUG } from '../shared/config.js';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { mountGame } from './game.js';
import { mountLobby } from './lobby.js';
import { mountRoundEnd } from './roundEnd.js';
import './style.css';
import './scene.css';
import './players.css';
import './screens.css';

void startPartyApp<FridgeRaidPublicState>({
  slug: SLUG,
  gameConfig,
  messages: { ru, kk, en },
  catalog: FRIDGE_CATALOG,
  monetization: FRIDGE_MONETIZATION,
  mountGame,
  mountLobby,
  mountRoundEnd,
});
