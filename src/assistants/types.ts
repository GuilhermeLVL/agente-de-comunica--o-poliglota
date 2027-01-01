import type { Minutes, Utterance } from '../core/types.ts';

/** Who writes the minutes. The rules in core/minutes.ts are the default. A language model can take their place, and its work is always checked. */
export interface MinuteTaker {
  readonly id: string;
  /** True when no word of the meeting leaves the computer. */
  readonly local: boolean;
  take(talk: Utterance[], signal?: AbortSignal): Promise<{ minutes: Minutes; /** Items the checker refused. */ refused: number }>;
}
