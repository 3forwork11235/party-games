import type { ICoreState } from '@party/core/shared';

export type Kind = 'write' | 'draw' | 'guess';
export type Stage = '' | Kind | 'show';

/** Публичный вид состояния для клиента (без зависимости от серверного Schema-класса). */
export interface DoodleChainPublicState extends ICoreState {
  rounds: number;
  lang: string;
  stage: Stage;
  step: number;
  steps: number;
  order: string[];
  ready: string[];
  album: number;
  page: number;
  albumOwner: string;
  reactions: Map<string, number>;
  best: string;
}
