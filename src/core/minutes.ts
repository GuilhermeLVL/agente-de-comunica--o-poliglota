/**
 * THE MINUTE TAKER. Reads the conversation line by line and keeps three lists.
 *
 * The rule that two channels make possible: something only becomes a decision when one side proposes
 * and the OTHER side agrees. Each decision carries one exact quote from each side. No model takes part.
 */
import { readActs, type Act } from './acts.ts';
import { mergeSlots, sameSlot, slots } from './slots.ts';
import { topicName, topicWords } from './topic.ts';
import { sentences } from './text.ts';
import type { Channel, Decision, Minutes, OpenItem, Quote, Slot, Task, Utterance } from './types.ts';

interface Thread {
  id: string; name: string; words: Set<string>; at: number;
  pending?: { slots: Slot[]; by: Channel; quote: Quote; turn: number };
  agreed?: { slots: Slot[]; quotes: Quote[]; at: number };
  previous: { slots: Slot[]; quotes: Quote[]; at: number }[];
  waiting?: { reason: OpenItem['reason']; on: Channel; quote: Quote; at: number };
  done?: boolean;
}
const other = (c: Channel): Channel => (c === 'me' ? 'them' : 'me');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** An answer counts for the last proposal only if it comes in the next two turns. */
const REPLY_TURNS = 2;

export function takeMinutes(talk: Utterance[], myLang = 'pt'): Minutes {
  const threads: Thread[] = [];
  const tasks: Task[] = [];

  talk.forEach((u, turn) => {
    const pivotAll = u.lang.startsWith(myLang) ? u.text : u.translation;
    const pivots = sentences(pivotAll);
    const parts = readActs(u.text);
    // A plain reply from the side that was asked closes the question, unless it asks for time.
    const words = u.text.split(/\s+/).length;
    if (words >= 3 && !parts.some((s) => s.acts.includes('defer') || s.acts.includes('ask'))) for (const t of threads) if (t.waiting?.reason === 'unanswered' && t.waiting.on === u.channel && !t.pending) t.done = true;
    parts.forEach((s, i) => {
      // Same number of sentences on both sides: pair them. Otherwise use the whole translation.
      const pivot = pivots.length === parts.length ? pivots[i]!.text : pivotAll;
      const said = slots(s.text);
      const ws = topicWords(pivot);
      const quote: Quote = { utteranceId: u.id, channel: u.channel, text: s.text, at: u.start };
      const has = (a: Act) => s.acts.includes(a);
      const last = [...threads].reverse().find((t) => t.pending && t.pending.by !== u.channel && turn - t.pending.turn <= REPLY_TURNS);
      const named = match(threads, ws);

      if (has('defer')) {
        const t = named ?? last;
        if (t) { t.done = false; t.waiting = { reason: 'deferred', on: u.channel, quote, at: u.start }; t.at = u.start; }
        return;
      }
      if (has('reject') && last) { last.pending = undefined; return; }

      // The other side answers a live proposal.
      if (last && (has('accept') || (said.length > 0 && said.every((x) => last.pending!.slots.some((p) => sameSlot(p, x)))))) {
        const p = last.pending!;
        const extra = said.filter((x) => !p.slots.some((y) => sameSlot(x, y)));
        settle(last, mergeSlots(p.slots, extra), [p.quote, quote], u.start);
        if (!extra.length || !has('propose')) return;
      }
      if (has('commit')) {
        const what = topicName(pivot);
        if (what) {
          const due = said.find((x) => x.kind === 'day');
          tasks.push({ id: `t${tasks.length + 1}`, who: u.channel, what: cap(what), due, quote, at: u.start });
          if (named?.waiting?.reason === 'unanswered') named.done = true;
          return;
        }
      }
      const justAgreed = [...threads].reverse().find((t) => t.agreed?.quotes.some((q) => q.utteranceId === u.id));
      if (said.length && (has('propose') || named || justAgreed)) {
        const t = named ?? (ws.size ? undefined : justAgreed ?? last) ?? create(ws, pivot, u.start);
        if (!t) return;
        ws.forEach((w) => t.words.add(w));
        // Adding the hour right after agreeing on the day refines the same decision.
        const base = t.agreed?.quotes.some((q) => q.utteranceId === u.id) ? t.agreed.slots : t.pending?.slots ?? t.agreed?.slots ?? [];
        const next = mergeSlots(base, said);
        if (t.agreed && next.every((x) => t.agreed!.slots.some((y) => sameSlot(x, y)))) return;
        t.pending = { slots: next, by: u.channel, quote, turn };
        t.waiting = undefined; t.done = false; t.at = u.start;
        return;
      }
      if (has('ask') && ws.size && !has('propose')) {
        const t = named ?? create(ws, pivot, u.start, true);
        if (t && !t.agreed && !t.pending) t.waiting = { reason: 'unanswered', on: other(u.channel), quote, at: u.start };
      }
    });
  });

  function create(ws: Set<string>, pivot: string, at: number, needsArticle = false): Thread | undefined {
    const name = topicName(pivot, { needsArticle });
    if (!name) return undefined;
    const t: Thread = { id: `d${threads.length + 1}`, name: cap(name), words: ws, at, previous: [] };
    threads.push(t);
    return t;
  }

  return {
    decisions: threads.filter((t) => t.agreed && !(t.waiting && t.waiting.at > t.agreed.at)).map((t): Decision => ({ id: t.id, topic: t.name, slots: t.agreed!.slots, quotes: t.agreed!.quotes, at: t.agreed!.at, previous: t.previous })),
    tasks,
    open: threads.filter((t) => !t.done && (t.waiting || (t.pending && !t.agreed))).map((t): OpenItem => {
      const w = t.waiting ?? { reason: 'proposed' as const, on: other(t.pending!.by), quote: t.pending!.quote, at: t.at };
      return { id: t.id, topic: t.name, slots: t.pending?.slots ?? t.agreed?.slots ?? [], reason: w.reason, waitingOn: w.on, quote: w.quote, at: w.at };
    }),
  };
}

function settle(t: Thread, next: Slot[], quotes: Quote[], at: number) {
  const same = t.agreed && next.every((x) => t.agreed!.slots.some((y) => x.kind === y.kind && x.key === y.key));
  // Two steps of one change ("Monday?" "Sure, at ten") count as a single change.
  const step = t.agreed && t.agreed.quotes.some((q) => q.utteranceId === quotes[0]!.utteranceId);
  if (t.agreed && !same && !step) t.previous.push(t.agreed);
  t.agreed = { slots: next, quotes, at };
  t.pending = undefined; t.waiting = undefined; t.at = at;
}

function match(threads: Thread[], ws: Set<string>): Thread | undefined {
  let best: Thread | undefined, top = 0;
  for (const t of threads) {
    let n = 0;
    for (const w of ws) if (t.words.has(w)) n += 1;
    if (n > top || (n === top && n > 0)) { best = t; top = n; }
  }
  return best;
}
