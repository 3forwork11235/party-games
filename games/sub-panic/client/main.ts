import { startPartyApp } from '@party/ui/app-shell';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { SUB_CATALOG, SUB_MONETIZATION } from '../shared/catalog.js';
import { gameConfig, SLUG } from '../shared/config.js';
import type { SubPanicPublicState } from '../shared/types.js';
import { mountGame } from './game.js';
import { mountLobby } from './lobby.js';
import { mountRoundEnd } from './reveal.js';
import './style.css';
import './panel.css';
import './fx.css';
import './skins.css';

void startPartyApp<SubPanicPublicState>({
  slug: SLUG,
  gameConfig,
  messages: { ru, kk, en },
  catalog: SUB_CATALOG,
  monetization: SUB_MONETIZATION,
  mountGame,
  mountLobby,
  mountRoundEnd,
});
