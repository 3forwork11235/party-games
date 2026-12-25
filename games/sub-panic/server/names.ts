import en from '../content/devices/en.json';
import kk from '../content/devices/kk.json';
import ru from '../content/devices/ru.json';
import type { Lang } from '../shared/config.js';
import type { NamePool } from '../shared/logic.js';

export const NAMES: Record<Lang, NamePool> = { ru, kk, en };
