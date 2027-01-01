/** The page in four languages: the same meeting from both sides, and the ready questions. */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { ask } from '../src/core/ask.ts';
import { takeMinutes } from '../src/core/minutes.ts';
import { sentences } from '../src/core/text.ts';
import { hear } from '../src/core/tongues.ts';
import { meeting, OFFERS, sideOf } from '../src/rehearsal/index.ts';
import { TIPS } from '../src/ui/Sheet.tsx';
import type { Utterance } from '../src/core/types.ts';

const book = (l: string) => { let o: Record<string, string> = {}; runInNewContext(readFileSync(new URL(`../public/idioma/${l}.js`, import.meta.url), 'utf8'), { Idioma: { dic: (d: Record<string, string>) => { o = d; } } }); return o; };
const books = { en: book('en'), es: book('es'), zh: book('zh') };
const pt = meeting('pt'), en = meeting('en'), lines = Object.values(OFFERS).flat().flatMap((o) => [o.line, o.yes, o.no]);

describe('the meeting from the English side', () => {
  const m = takeMinutes(en.utterances), other = takeMinutes(pt.utterances);
  it('has the same minutes, with the sides changed', () => {
    expect(m.decisions.map((d) => [d.topic, d.slots])).toEqual(other.decisions.map((d) => [d.topic, d.slots]));
    expect(m.tasks.map((t) => t.who)).toEqual(['me', 'them']); expect(m.open.map((o) => o.waitingOn)).toEqual(['me']);
  });
  it('"you" always speak the side you can read', () => { expect(en.utterances.filter((u) => u.channel === 'me').every((u) => u.lang === 'en')).toBe(true); expect(['pt', 'en', 'es', 'zh'].map((l) => sideOf(l as 'pt'))).toEqual(['pt', 'en', 'pt', 'pt']); });
  it('going on with the meeting changes the minutes', () => {
    for (const side of ['pt', 'en'] as const) {
      const go = (k: number, r: 'yes' | 'no') => { const o = OFFERS[side][k]!, base = meeting(side).utterances; return takeMinutes([...base, { ...o.line, id: 'x1', start: 60, end: 62 }, { ...o[r], id: 'x2', start: 63, end: 65 }] as Utterance[]); };
      expect(go(0, 'yes').decisions[0]!.slots.map((s) => s.key)).toEqual(['tue', '09:00']); expect(go(0, 'no').decisions[0]!.slots.map((s) => s.key)).toEqual(['mon', '10:00']);
      expect(go(1, 'yes').decisions.map((d) => d.topic)).toContain('Preço por entrega'); expect(go(1, 'no').decisions.map((d) => d.topic)).not.toContain('Preço por entrega');
    }
  });
});

describe('the dictionaries', () => {
  const said = [...pt.utterances, ...lines].flatMap((u) => sentences(u.text).map((s) => s.text)), all = pt.utterances.map((_, i) => takeMinutes(pt.utterances.slice(0, i + 1)));
  const topics = all.flatMap((m) => [...m.decisions.map((d) => d.topic), ...m.tasks.map((t) => t.what), ...m.open.map((o) => o.topic)]);
  it.each(Object.entries(books))('%s has every line that is said, the topics and the questions', (_, b) => expect([...said, ...TIPS, ...topics].filter((s) => !b[s])).toEqual([]));
  it('the three have the same keys', () => { const k = Object.keys(books.en).sort(); expect(Object.keys(books.es).sort()).toEqual(k); expect(Object.keys(books.zh).sort()).toEqual(k); });
  it('in English, a line in Portuguese reads as the local model translated it', () => { for (const u of [...pt.utterances, ...lines]) if (u.lang === 'pt') expect(sentences(u.text).map((s) => books.en[s.text]).join(' ')).toBe(u.translation); });
});

describe('questions', () => {
  const T = pt.utterances, M = takeMinutes(T), want = TIPS.map((q) => ask(q, T, M));
  for (const l of ['en', 'es', 'zh'] as const) it.each(TIPS.map((q, i) => [books[l][q]!, i] as const))(`${l}: %s`, (q, i) => expect(ask(hear(q, l), T, M)).toEqual(want[i]));
  it.each([['es', '¿Quién manda el contrato?'], ['zh', '谁发合同？'], ['en', 'Who sends the contract?']] as const)('%s, who does it: %s', (l, q) => expect(ask(hear(q, l), T, M)).toMatchObject({ kind: 'task', who: 'them' }));
  it.each([['es', '¿Alguien habló de vacaciones?'], ['zh', '有人提到假期吗？'], ['zh', '天气怎么样？'], ['en', 'Did anyone talk about vacations?']] as const)('%s, admits it: %s', (l, q) => expect(ask(hear(q, l), T, M).kind).toBe('none'));
});
