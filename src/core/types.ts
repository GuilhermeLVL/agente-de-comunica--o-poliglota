/** Two channels is all the app can know for sure: what came from your microphone and what came from the meeting tab. */
export type Channel = 'me' | 'them';

export interface Utterance {
  id: string;
  channel: Channel;
  /** BCP-47 language of `text`. */
  lang: string;
  text: string;
  translation: string;
  /** Seconds from the start of the meeting. */
  start: number;
  end: number;
}

/** An exact passage. `text` is always a literal slice of the utterance (original or translation). */
export interface Quote {
  utteranceId: string;
  channel: Channel;
  text: string;
  at: number;
}

export type SlotKind = 'day' | 'time' | 'money';
export interface Slot { kind: SlotKind; /** Comparable form: `fri`, `15:00`, `BRL 4.20`. */ key: string; /** How it is shown. */ label: string }

export interface Decision {
  id: string;
  topic: string;
  slots: Slot[];
  /** Who proposed and who agreed. A decision always has one quote from each side. */
  quotes: Quote[];
  at: number;
  /** What had been agreed before, oldest first. */
  previous: { slots: Slot[]; quotes: Quote[]; at: number }[];
}
export interface Task { id: string; who: Channel; what: string; due?: Slot; quote: Quote; at: number }
export interface OpenItem { id: string; topic: string; slots: Slot[]; reason: 'deferred' | 'unanswered' | 'proposed'; waitingOn: Channel; quote: Quote; at: number }

export interface Minutes { decisions: Decision[]; tasks: Task[]; open: OpenItem[] }
