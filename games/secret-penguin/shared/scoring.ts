import { HOLES, POINTS } from './config.js';

export interface RoundResult {
  fish: number;
  /** Скольких игроков поймал. */
  catches: number;
  caught: boolean;
}

/** Очки за раунд одного игрока. */
export function scorePlayer(r: RoundResult): number {
  return (
    r.fish * POINTS.fish +
    (r.fish >= HOLES.length ? POINTS.allFish : 0) +
    r.catches * POINTS.catch +
    (r.caught ? 0 : POINTS.survive)
  );
}
