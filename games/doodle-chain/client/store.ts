/** Открытые страницы круга. Живут в памяти модуля: экран игры уничтожается перед roundEnd. */
import type { PartyClient } from '@party/core/client';
import { parseStroke, type Stroke } from '../shared/drawing.js';
import { MSG_ALBUM, MSG_PAGE, type PageMessage } from '../shared/messages.js';
import { pageKey } from '../shared/scoring.js';

const pages = new Map<string, PageMessage>();

export function parsePage(raw: unknown): PageMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const { album, page, kind, author, text, strokes } = m;
  if (typeof album !== 'number' || typeof page !== 'number' || typeof author !== 'string') {
    return null;
  }
  if (kind !== 'write' && kind !== 'draw' && kind !== 'guess') return null;
  const out: PageMessage = { album, page, kind, author };
  if (typeof text === 'string') out.text = text;
  if (Array.isArray(strokes)) {
    out.strokes = strokes.map(parseStroke).filter((s): s is Stroke => s !== null);
  }
  return out;
}

export function addPage(raw: unknown): boolean {
  const p = parsePage(raw);
  if (!p) return false;
  pages.set(pageKey(p.album, p.page), p);
  return true;
}

export const getPage = (album: number, page: number): PageMessage | undefined =>
  pages.get(pageKey(album, page));

/** Страницы альбома подряд с начала. */
export function albumPages(album: number): PageMessage[] {
  const out: PageMessage[] = [];
  for (let p = getPage(album, 0); p; p = getPage(album, out.length)) out.push(p);
  return out;
}

export const clearPages = (): void => pages.clear();

export function listenPages(net: Pick<PartyClient, 'onGame'>, onChange: () => void): () => void {
  const offPage = net.onGame<unknown>(MSG_PAGE, (raw) => {
    if (addPage(raw)) onChange();
  });
  const offAlbum = net.onGame<unknown>(MSG_ALBUM, (raw) => {
    const list = (raw as { pages?: unknown } | null)?.pages;
    if (Array.isArray(list)) list.forEach(addPage);
    onChange();
  });
  return () => {
    offPage();
    offAlbum();
  };
}
