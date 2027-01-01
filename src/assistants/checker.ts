/**
 * THE CHECKER. A language model may draft the minutes, but every item has to point to a line and quote it word for word.
 * Decisions need a quote from each side. What fails here is thrown away and counted.
 */
import { isLiteral } from '../core/ask.ts';
import { slots } from '../core/slots.ts';
import type { Minutes, Quote, Utterance } from '../core/types.ts';

interface RawQuote { line: string; text: string }
export interface Draft {
  decisions?: { topic: string; quotes: RawQuote[] }[];
  tasks?: { what: string; quote: RawQuote }[];
  open?: { topic: string; quote: RawQuote }[];
}

export function check(draft: Draft, talk: Utterance[]): { minutes: Minutes; refused: number } {
  const byId = new Map(talk.map((u) => [u.id, u]));
  let refused = 0;
  const quote = (q: RawQuote | undefined): Quote | null => {
    const u = q && byId.get(q.line);
    return u && isLiteral(q.text, u) ? { utteranceId: u.id, channel: u.channel, text: q.text, at: u.start } : null;
  };
  const keep = <T,>(v: T | null): v is T => { if (v === null) refused += 1; return v !== null; };
  const minutes: Minutes = {
    decisions: (draft.decisions ?? []).map((d, i) => {
      const qs = (d.quotes ?? []).map(quote);
      if (!d.topic || qs.some((q) => !q) || !(['me', 'them'] as const).every((c) => qs.some((q) => q!.channel === c))) return null;
      const quotes = qs as Quote[];
      // Dates and amounts are read from the quotes by code, never taken from what the model wrote.
      return { id: `d${i + 1}`, topic: d.topic, slots: slots(quotes.map((q) => q.text).join('. ')), quotes, at: Math.max(...quotes.map((q) => q.at)), previous: [] };
    }).filter(keep),
    tasks: (draft.tasks ?? []).map((t, i) => { const q = quote(t.quote); return q && t.what ? { id: `t${i + 1}`, who: q.channel, what: t.what, due: slots(q.text).find((s) => s.kind === 'day'), quote: q, at: q.at } : null; }).filter(keep),
    open: (draft.open ?? []).map((o, i) => { const q = quote(o.quote); return q && o.topic ? { id: `o${i + 1}`, topic: o.topic, slots: slots(q.text), reason: 'unanswered' as const, waitingOn: q.channel, quote: q, at: q.at } : null; }).filter(keep),
  };
  return { minutes, refused };
}
