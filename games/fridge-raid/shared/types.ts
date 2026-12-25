import type { ICoreState } from '@party/core/shared';

/** Публичный вид состояния для клиента (без зависимости от серверного Schema-класса). */
export interface FridgeRaidPublicState extends ICoreState {
  rounds: number;
  stage: string;
  step: number;
  cards: string[];
  gone: Map<string, number>;
  inside: string[];
  bags: Map<string, number>;
  banked: Map<string, number>;
  crumbs: number;
  cakeOnTable: boolean;
  chosen: string[];
  actions: Map<string, string>;
  loot: Map<string, number>;
  grabUsed: string[];
  woke: string;
}
