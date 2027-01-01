/** The live API sends loose pieces of text. This joins them into lines and closes one when the person stops talking. */
import type { Channel, Utterance } from '../core/types.ts';

export class TurnAssembler {
  private text = ''; private tr = ''; private start = 0; private end = 0; private n = 0;
  private readonly channel: Channel; private readonly lang: string;
  constructor(channel: Channel, lang: string) { this.channel = channel; this.lang = lang; }
  get partial() { return { text: this.text.trim(), translation: this.tr.trim() }; }
  get empty() { return !this.text.trim(); }
  add(at: number, heard?: string, translated?: string) {
    if (heard) { if (this.empty) this.start = at; this.text += heard; this.end = at; }
    if (translated) this.tr += translated;
  }
  close(): Utterance | null {
    const { text, translation } = this.partial;
    this.text = ''; this.tr = '';
    return text ? { id: `${this.channel}${++this.n}`, channel: this.channel, lang: this.lang, text, translation, start: this.start, end: this.end } : null;
  }
}
