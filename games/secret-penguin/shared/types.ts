import type { ICoreState } from '@party/core/shared';

/** Публичный вид состояния для клиента (без зависимости от серверного Schema-класса). */
export interface SecretPenguinPublicState extends ICoreState {
  rounds: number;
  balls: Map<string, number>;
  caught: string[];
  down: number[];
  freezeUntil: number;
  fishTotal: Map<string, number>;
  reveal: Map<string, number>;
  catches: Map<string, string>;
}
