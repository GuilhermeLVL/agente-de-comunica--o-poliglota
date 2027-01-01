/**
 * A 54 second meeting that never happened. The voices are synthetic (Piper, public domain data). The words and the translations
 * are what this app's local models returned when they heard them, recorded once. Nobody corrected them.
 *
 * Whoever reads the page in English sits on the English side of the same meeting, so "you" is always the side they can read.
 */
import type { Channel, Utterance } from '../core/types.ts';
import { lang, type Tongue } from '../lang.ts';
import data from './meeting.json';
import audio from './meeting.mp3?url';

type Line = Omit<Utterance, 'id' | 'start' | 'end'>;
export interface Offer { label: string; line: Line; yes: Line; no: Line }
const swap = (c: Channel): Channel => (c === 'me' ? 'them' : 'me');

/** The meeting seen from one side. */
export function meeting(mine: 'pt' | 'en') {
  const peaks = data.peaks as Record<Channel, number[]>, utterances = data.utterances as Utterance[];
  return mine === 'pt' ? { audio, mine, theirs: 'en' as const, duration: data.duration, peaks, utterances }
    : { audio, mine, theirs: 'pt' as const, duration: data.duration, peaks: { me: peaks.them, them: peaks.me }, utterances: utterances.map((u) => ({ ...u, channel: swap(u.channel) })) };
}
export const sideOf = (tongue: Tongue): 'pt' | 'en' => (tongue === 'en' ? 'en' : 'pt');
export const rehearsal = meeting(sideOf(lang));

const me = (lang: 'pt' | 'en', text: string, translation: string): Line => ({ channel: 'me', lang, text, translation });
const them = (lang: 'pt' | 'en', text: string, translation: string): Line => ({ channel: 'them', lang, text, translation });
/** Lines to go on with the meeting. Their translations were also recorded from the local model. */
export const OFFERS: Record<'pt' | 'en', Offer[]> = {
  pt: [
    {
      label: 'Propor terça-feira',
      line: me('pt', 'E se a demonstração for na terça-feira, às 9 horas?', 'What if the demonstration is on Tuesday at 9 a.m.?'),
      yes: them('en', 'Yes, Tuesday is fine for us.', 'Sim, a terça-feira é boa para nós.'),
      no: them('en', 'Tuesday is not possible for us.', 'Terça-feira não é possível para nós.'),
    },
    {
      label: 'Oferecer R$ 5',
      line: me('pt', 'Podemos fechar o preço em 5 reais por entrega?', 'Can we close the price in 5 reais per delivery?'),
      yes: them('en', 'Yes, 5 reais per delivery is fine.', 'Sim, 5 reais por entrega é bom.'),
      no: them('en', 'No, that is too high for us.', 'Não, isso é muito alto para nós.'),
    },
  ],
  en: [
    {
      label: 'Propor terça-feira',
      line: me('en', 'What if the demo is on Tuesday at 9?', 'E se a demo for na terça-feira às 9?'),
      yes: them('pt', 'Sim, terça-feira está bom para nós.', 'Yes, Tuesday is good for us.'),
      no: them('pt', 'Terça-feira não funciona para nós.', "Tuesday doesn't work for us."),
    },
    {
      label: 'Oferecer R$ 5',
      line: me('en', 'Can we settle the price at 5 reais per delivery?', 'Podemos acertar o preço em 5 reais por entrega?'),
      yes: them('pt', 'Sim, 5 reais por entrega está bom para nós.', 'Yes, 5 reais per delivery is good for us.'),
      no: them('pt', 'Não podemos, é muito baixo para nós.', "We can't, it's too low for us."),
    },
  ],
};
export const offers = OFFERS[rehearsal.mine];
