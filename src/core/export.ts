import type { Channel, Minutes, Quote, Slot } from './types.ts';

const WHO: Record<Channel, string> = { me: 'Você', them: 'Eles' };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const sayDay = (due?: Slot) => (!due ? '' : /^(today|tomorrow)$/.test(due.key) ? due.label : `até ${due.label}`);
export const saySlots = (s: Slot[]) => s.map((x) => x.label).join(', ');
const quote = (q: Quote) => `  - ${WHO[q.channel]}, ${clock(q.at)}: "${q.text}"`;

/** The minutes as Markdown, ready to paste into an e-mail or a ticket. */
export function toMarkdown(title: string, m: Minutes): string {
  const part = (h: string, lines: string[]) => (lines.length ? [`## ${h}`, ...lines, ''] : []);
  return [`# ${title}`, '',
    ...part('Decidido', m.decisions.flatMap((d) => [`- **${d.topic}**: ${saySlots(d.slots)}${d.previous.length ? ` (antes: ${saySlots(d.previous.at(-1)!.slots)})` : ''}`, ...d.quotes.map(quote)])),
    ...part('Tarefas', m.tasks.flatMap((t) => [`- **${t.what}**: ${[WHO[t.who], sayDay(t.due)].filter(Boolean).join(', ')}`, quote(t.quote)])),
    ...part('Em aberto', m.open.flatMap((o) => [`- **${o.topic}**${o.slots.length ? `: ${saySlots(o.slots)}` : ''}. Falta resposta ${o.waitingOn === 'me' ? 'sua' : 'deles'}.`, quote(o.quote)])),
  ].join('\n').trimEnd() + '\n';
}
