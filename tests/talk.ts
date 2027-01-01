import type { Channel, Utterance } from '../src/core/types.ts';
/** Short way to write a conversation: [side, original, translation]. */
export const talk = (...lines: [Channel, string, string][]): Utterance[] =>
  lines.map(([channel, text, translation], i) => ({ id: `u${i + 1}`, channel, lang: channel === 'me' ? 'pt' : 'en', text, translation, start: i * 5, end: i * 5 + 4 }));
