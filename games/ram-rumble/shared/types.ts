import type { ICoreState } from '@party/core/shared';

/** Публичный вид состояния для клиента (без зависимости от серверного Schema-класса). */
export interface RamRumblePublicState extends ICoreState {
  rounds: number;
  weather: string;
  order: string[];
  alive: string[];
  falls: string[];
  knocks: Map<string, number>;
  lastKnocker: Map<string, string>;
}
