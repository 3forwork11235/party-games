/** «Сохранить альбом»: склейка страниц в PNG. */
import type { PageMessage } from '../shared/messages.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { paint } from './paint.js';
import { nickOf, type Ctx } from './util.js';

const WIDTH = 720;
const PAD = 40;
const PICTURE = WIDTH - PAD * 2;
const LINE = 46;
const CAPTION = 40;
const FONT = 'system-ui, sans-serif';

/** Перенос по словам; слово шире строки остаётся на своей строке. */
export function wrapText(text: string, max: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > max) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export function saveAlbum(ctx: Ctx, state: State, pages: PageMessage[]): void {
  const first = pages[0];
  if (!first) return;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) return;
  g.font = `bold 34px ${FONT}`;
  const blocks = pages.map((page) => {
    const lines =
      page.kind === 'draw' ? [] : wrapText(page.text ?? '', PICTURE, (s) => g.measureText(s).width);
    const body = page.kind === 'draw' ? PICTURE : lines.length * LINE;
    return { page, lines, height: CAPTION + body + 30 };
  });
  canvas.width = WIDTH;
  canvas.height = 110 + blocks.reduce((n, b) => n + b.height, 0);
  g.fillStyle = '#fff7e6';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#2b2140';
  g.textBaseline = 'top';
  g.font = `bold 40px ${FONT}`;
  const owner = nickOf(state, first.author);
  g.fillText(`📖 ${ctx.t('doodle.show.album', { name: owner })}`, PAD, 36);
  let y = 110;
  for (const { page, lines, height } of blocks) {
    const key = page.kind === 'write' ? 'wrote' : page.kind === 'draw' ? 'drew' : 'guessed';
    g.fillStyle = '#7a6f95';
    g.font = `24px ${FONT}`;
    g.fillText(ctx.t(`doodle.show.${key}`, { name: nickOf(state, page.author) }), PAD, y);
    if (page.kind === 'draw') {
      g.save();
      g.translate(PAD, y + CAPTION);
      g.beginPath();
      g.rect(0, 0, PICTURE, PICTURE);
      g.clip();
      paint(g, page.strokes ?? [], PICTURE);
      g.restore();
    } else {
      g.fillStyle = '#2b2140';
      g.font = `bold 34px ${FONT}`;
      lines.forEach((l, i) => g.fillText(l, PAD, y + CAPTION + i * LINE));
    }
    y += height;
  }
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `doodle-chain-${state.round}-${first.album + 1}.png`;
  document.body.append(link);
  link.click();
  link.remove();
}
