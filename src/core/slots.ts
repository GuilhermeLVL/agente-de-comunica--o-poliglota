import { plain } from './text.ts';
import type { Slot } from './types.ts';

const NUM: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20,
};
const N = `\\d{1,6}(?:[.,]\\d{1,3})*|${Object.keys(NUM).join('|')}`;
const DAYS: [string, string, string][] = [
  ['mon', 'segunda(?:-feira)?|monday', 'segunda'], ['tue', 'terca(?:-feira)?|tuesday', 'terça'], ['wed', 'quarta(?:-feira)?|wednesday', 'quarta'],
  ['thu', 'quinta(?:-feira)?|thursday', 'quinta'], ['fri', 'sexta(?:-feira)?|friday', 'sexta'], ['sat', 'sabado|saturday', 'sábado'], ['sun', 'domingo|sunday', 'domingo'],
  ['tomorrow', 'amanha|tomorrow', 'amanhã'], ['today', 'hoje|today', 'hoje'],
];
const num = (s: string) => NUM[s] ?? Number(s.replace(/\.(?=\d{3})/g, '').replace(',', '.'));
const clock = (h: number, m = 0) => `${h}h${m ? String(m).padStart(2, '0') : ''}`;

/** Days, times and amounts said in Portuguese or English, in a form that can be compared. */
export function slots(text: string): Slot[] {
  const t = plain(text);
  const out: Slot[] = [];
  const add = (s: Slot) => { if (!out.some((o) => o.kind === s.kind && o.key === s.key)) out.push(s); };
  for (const [key, re, label] of DAYS) if (new RegExp(`\\b(?:${re})\\b`).test(t)) add({ kind: 'day', key, label });
  const date = /\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/.exec(t);
  if (date) add({ kind: 'day', key: `${date[1]}/${date[2]}`, label: date[0] });

  const time = new RegExp(`\\b(?:(?:as|at|a partir das|por volta das)\\s+(${N})(?!\\s*(?:reais|dolares|euros|%))(?:[:h](\\d{2}))?|(${N})(?::(\\d{2})\\s*(?:am|pm)?|h(\\d{2})?|\\s*(?:am|pm|a\\.m|p\\.m|horas?|o'clock)))(?![\\d])\\s*(?:horas?|h\\b|o'clock)?\\s*(da manha|da tarde|da noite|am\\b|pm\\b|a\\.m|p\\.m|in the (?:morning|afternoon|evening))?`, 'g');
  for (const m of t.matchAll(time)) {
    let h = num(m[1] ?? m[3]!);
    const half = m[6] ?? m[0];
    if (!Number.isInteger(h) || h > 24) continue;
    if (/tarde|noite|pm|p\.m|afternoon|evening/.test(half) && h < 12) h += 12;
    const min = Number(m[2] ?? m[4] ?? m[5] ?? 0);
    add({ kind: 'time', key: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`, label: clock(h, min) });
  }
  const money = new RegExp(`(?:(r\\$|us\\$|\\$|€)\\s*(${N}))|(?:\\b(${N})\\s*(reais|real|dolares|dolar|dollars?|euros?))\\b`, 'g');
  for (const m of t.matchAll(money)) {
    const unit = m[1] ?? m[4]!;
    const [code, sign] = /^(r\$|rea)/.test(unit) ? ['BRL', 'R$'] : /eur|€/.test(unit) ? ['EUR', '€'] : ['USD', 'US$'];
    const v = num(m[2] ?? m[3]!);
    if (Number.isFinite(v)) add({ kind: 'money', key: `${code} ${v.toFixed(2)}`, label: `${sign} ${v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0 })}` });
  }
  return out;
}

/** "3" said about an appointment already set for 15:00 is the same time. */
export const sameSlot = (a: Slot, b: Slot) => a.kind === b.kind && (a.key === b.key || (a.kind === 'time' && Math.abs(Number(a.key.slice(0, 2)) - Number(b.key.slice(0, 2))) === 12 && a.key.slice(2) === b.key.slice(2)));
/** New values win. A new day drops the old time, because the old time belonged to the old day. */
export function mergeSlots(old: Slot[], next: Slot[]): Slot[] {
  const kept = old.filter((o) => !next.some((n) => n.kind === o.kind) && !(o.kind === 'time' && next.some((n) => n.kind === 'day' && !old.some((p) => sameSlot(p, n)))));
  return [...kept, ...next].sort((a, b) => ['day', 'time', 'money'].indexOf(a.kind) - ['day', 'time', 'money'].indexOf(b.kind));
}
