/**
 * Answers a question about the meeting with the exact passage. It never writes a fact of its own:
 * every answer is made of slots and quotes that are in the transcript, and when nothing matches it says so.
 */
import { keywords, plain, words } from './text.ts';
import { topicWords } from './topic.ts';
import type { Channel, Minutes, Quote, Slot, Utterance } from './types.ts';

export type Answer =
  | { kind: 'decision'; topic: string; slots: Slot[]; quotes: Quote[]; before?: Slot[] }
  | { kind: 'task'; who: Channel; what: string; due?: Slot; quotes: Quote[] }
  | { kind: 'open'; topic: string; slots: Slot[]; waitingOn: Channel; quotes: Quote[] }
  | { kind: 'list'; of: 'decisions' | 'tasks' | 'open'; quotes: Quote[] }
  | { kind: 'passage'; quotes: Quote[] }
  | { kind: 'none'; quotes: [] };

const hits = (q: Set<string>, text: string) => { const w = new Set(keywords(text)); let n = 0; for (const x of q) if (w.has(x)) n += 1; return n; };

export function ask(question: string, talk: Utterance[], minutes: Minutes): Answer {
  const p = plain(question);
  const q = topicWords(question);
  // "manda", "decidido" and similar say which kind of answer is wanted, not which subject.
  const intent = { task: /\b(quem|responsavel|tarefa|tarefas|pendencia|who|task|tasks)\b/.test(p), open: /\b(aberto|falta|faltou|pendente|pendentes|open|pending)\b/.test(p), decision: /\b(decidi\w*|decisao|decisoes|combina\w*|acord\w*|decid\w*|agreed?)\b/.test(p) };
  for (const w of [...q]) if (/^(manda|decidi|decis|combin|acord|tarefa|pendenc|aberto|falt|respons|resumo|reuni|conversa|mandar|envia|agree|task)/.test(w)) q.delete(w);

  if (!q.size) {
    if (intent.open && minutes.open.length) return { kind: 'list', of: 'open', quotes: minutes.open.map((o) => o.quote) };
    if (intent.task && minutes.tasks.length) return { kind: 'list', of: 'tasks', quotes: minutes.tasks.map((t) => t.quote) };
    if (intent.decision && minutes.decisions.length) return { kind: 'list', of: 'decisions', quotes: minutes.decisions.flatMap((d) => d.quotes) };
    return { kind: 'none', quotes: [] };
  }
  const cands: { n: number; a: Answer }[] = [
    ...minutes.decisions.map((d) => ({ n: hits(q, d.topic) * 2 + (intent.decision ? 0.5 : 0), a: { kind: 'decision', topic: d.topic, slots: d.slots, quotes: d.quotes, before: d.previous.at(-1)?.slots } as Answer })),
    ...minutes.tasks.map((t) => ({ n: hits(q, t.what) * 2 + (intent.task ? 0.5 : 0), a: { kind: 'task', who: t.who, what: t.what, due: t.due, quotes: [t.quote] } as Answer })),
    ...minutes.open.map((o) => ({ n: hits(q, o.topic) * 2 + (intent.open ? 0.5 : 0), a: { kind: 'open', topic: o.topic, slots: o.slots, waitingOn: o.waitingOn, quotes: [o.quote] } as Answer })),
  ].filter((c) => c.n >= 2).sort((a, b) => b.n - a.n);
  if (cands[0]) return cands[0].a;

  // Plain search over both languages. At least half of the question's subject words have to be there.
  const ranked = talk.map((u) => ({ u, n: Math.max(hits(q, u.text), hits(q, u.translation)) })).sort((a, b) => b.n - a.n);
  const top = ranked[0];
  if (!top || top.n === 0 || top.n / q.size < 0.5) return { kind: 'none', quotes: [] };
  return { kind: 'passage', quotes: [{ utteranceId: top.u.id, channel: top.u.channel, text: top.u.text, at: top.u.start }] };
}

/** True only when the quote is, word for word, inside the line it points to. Used to check what a language model claims. */
export function isLiteral(quote: string, u: Utterance | undefined): boolean {
  if (!u) return false;
  const n = words(quote).join(' ');
  return n.length > 0 && [u.text, u.translation].some((t) => ` ${words(t).join(' ')} `.includes(` ${n} `));
}
