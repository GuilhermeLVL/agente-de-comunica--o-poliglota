import { lang, t, tr } from '../lang.ts';
import { sentences } from './text.ts';
import type { Channel, Minutes, Quote, Slot } from './types.ts';

export const WHO: Record<Channel, string> = { me: 'Você', them: 'Eles' };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** A day, an hour or an amount, as people write it in the reader's language. */
export function saySlot(s: Slot): string {
  if (lang === 'pt') return s.label;
  if (s.kind === 'money') return tr(s.label).replace(' ', '\u00a0');
  if (s.kind === 'day') return /\d/.test(s.label) ? tr(s.label) : t(s.label);
  const [h, m] = s.key.split(':') as [string, string];
  return lang === 'en' ? `${Number(h) % 12 || 12}${m === '00' ? '' : `:${m}`} ${Number(h) < 12 || h === '24' ? 'am' : 'pm'}` : `${Number(h)}:${m}`;
}
export const sayDay = (due?: Slot) => (!due ? '' : /^(today|tomorrow)$/.test(due.key) ? saySlot(due) : t('até {dia}', { dia: saySlot(due) }));
export const saySlots = (s: Slot[]) => s.map(saySlot).join(lang === 'zh' ? ' ' : ', ');
export const COMMA = lang === 'zh' ? '，' : ', ';
/** What was said in Portuguese or English, for who reads another language. Empty when there is nothing to add. */
export function gloss(text: string): string {
  if (lang === 'pt') return '';
  const out = sentences(text).map((s) => t(s.text)).join(lang === 'zh' ? '' : ' ');
  return out === text ? '' : out;
}
const quote = (q: Quote) => `  - ${t(WHO[q.channel])}, ${clock(q.at)}: "${q.text}"`;

/** The minutes as Markdown, ready to paste into an e-mail or a ticket. */
export function toMarkdown(title: string, m: Minutes): string {
  const part = (h: string, lines: string[]) => (lines.length ? [`## ${t(h)}`, ...lines, ''] : []);
  return [`# ${title}`, '',
    ...part('Decidido', m.decisions.flatMap((d) => [`- **${t(d.topic)}**: ${saySlots(d.slots)}${d.previous.length ? ` (${t('antes: {valor}', { valor: saySlots(d.previous.at(-1)!.slots) })})` : ''}`, ...d.quotes.map(quote)])),
    ...part('Tarefas', m.tasks.flatMap((k) => [`- **${t(k.what)}**: ${[t(WHO[k.who]), sayDay(k.due)].filter(Boolean).join(COMMA)}`, quote(k.quote)])),
    ...part('Em aberto', m.open.flatMap((o) => [`- **${t(o.topic)}**${o.slots.length ? `: ${saySlots(o.slots)}` : ''}. ${t(o.waitingOn === 'me' ? 'Falta resposta sua.' : 'Falta resposta deles.')}`, quote(o.quote)])),
  ].join('\n').trimEnd() + '\n';
}
