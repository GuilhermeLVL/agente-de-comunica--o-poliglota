import type { Channel, Utterance } from '../core/types.ts';

export interface MeetingSetup { myLang: string; theirLang: string; mic?: MediaStream; tab?: MediaStream }
export interface InterpreterEvents {
  /** Words heard so far, before the line is closed. */
  onPartial(channel: Channel, text: string, translation: string): void;
  onUtterance(u: Utterance): void;
  onLevel(channel: Channel, level: number): void;
  onStatus(s: 'loading' | 'listening' | 'stopped', detail?: string): void;
  onError(message: string): void;
}
export interface Session { stop(): Promise<void> }

/**
 * THE INTERPRETER. One contract, several engines. The screen does not know which one is running.
 * `local` says whether the sound stays on this computer, and the app shows it before the meeting starts.
 */
export interface Interpreter {
  readonly id: 'local' | 'gemini';
  readonly local: boolean;
  /** Is everything it needs here? If not, says what is missing in plain words. */
  ready(setup: Pick<MeetingSetup, 'myLang' | 'theirLang'>): Promise<{ ok: true } | { ok: false; why: string }>;
  start(setup: MeetingSetup, on: InterpreterEvents): Promise<Session>;
}
