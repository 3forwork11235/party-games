import en from '../content/phrases/en.json';
import kk from '../content/phrases/kk.json';
import ru from '../content/phrases/ru.json';
import { isLang, type Lang } from './config.js';

export const PHRASES: Record<Lang, readonly string[]> = { ru, kk, en };

export function phrasesOf(lang: string): readonly string[] {
  return PHRASES[isLang(lang) ? lang : 'ru'];
}
