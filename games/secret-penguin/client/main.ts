import { startPartyApp } from '@party/ui/app-shell';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { PENGUIN_CATALOG, PENGUIN_MONETIZATION } from '../shared/catalog.js';
import { gameConfig, SLUG } from '../shared/config.js';
import type { SecretPenguinPublicState } from '../shared/types.js';
import { mountGame } from './game.js';
import { mountLobby } from './lobby.js';
import { mountRoundEnd } from './reveal.js';
import './style.css';

void startPartyApp<SecretPenguinPublicState>({
  slug: SLUG,
  gameConfig,
  messages: { ru, kk, en },
  catalog: PENGUIN_CATALOG,
  monetization: PENGUIN_MONETIZATION,
  mountGame,
  mountLobby,
  mountRoundEnd,
});
