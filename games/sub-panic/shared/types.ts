import type { ICoreState } from '@party/core/shared';
import type { DeviceKind } from './config.js';

export interface Device {
  id: string;
  kind: DeviceKind;
  name: string;
  /** toggle 0/1, slider 0–4, crank — сделанные обороты, button — всегда 0. */
  value: number;
}

/** Команда, которую игрок должен выкрикнуть (прибор — чужой или свой). */
export interface Order {
  id: string;
  kind: DeviceKind;
  name: string;
  value: number;
  endsAt: number;
  totalMs: number;
}

export type EventType = '' | 'octopus' | 'tilt';
export type Outcome = '' | 'win' | 'sunk' | 'late';

export interface SubPanicPublicState extends ICoreState {
  rounds: number;
  lang: string;
  hull: number;
  progress: number;
  event: EventType;
  eventEndsAt: number;
  eventCount: number;
  eventGoal: number;
  holding: string[];
  outcome: Outcome;
  done: Map<string, number>;
  voiced: Map<string, number>;
}
