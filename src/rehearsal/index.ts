/**
 * A 54 second meeting that never happened. The voices are synthetic (Piper, public domain data). The words and the translations
 * are what this app's local models returned when they heard them, recorded once. Nobody corrected them.
 */
import type { Channel, Utterance } from '../core/types.ts';
import data from './meeting.json';
import audio from './meeting.mp3?url';

export const rehearsal = { audio, duration: data.duration, peaks: data.peaks as Record<Channel, number[]>, utterances: data.utterances as Utterance[] };

/** Lines to go on with the meeting. Their translations were also recorded from the local model. */
export const offers: { label: string; line: Omit<Utterance, 'id' | 'start' | 'end'>; yes: Omit<Utterance, 'id' | 'start' | 'end'>; no: Omit<Utterance, 'id' | 'start' | 'end'> }[] = [
  {
    label: 'Propor terça-feira',
    line: { channel: 'me', lang: 'pt', text: 'E se a demonstração for na terça-feira, às 9 horas?', translation: 'What if the demonstration is on Tuesday at 9 a.m.?' },
    yes: { channel: 'them', lang: 'en', text: 'Yes, Tuesday is fine for us.', translation: 'Sim, a terça-feira é boa para nós.' },
    no: { channel: 'them', lang: 'en', text: 'Tuesday is not possible for us.', translation: 'Terça-feira não é possível para nós.' },
  },
  {
    label: 'Oferecer R$ 5',
    line: { channel: 'me', lang: 'pt', text: 'Podemos fechar o preço em 5 reais por entrega?', translation: 'Can we close the price in 5 reais per delivery?' },
    yes: { channel: 'them', lang: 'en', text: 'Yes, 5 reais per delivery is fine.', translation: 'Sim, 5 reais por entrega é bom.' },
    no: { channel: 'them', lang: 'en', text: 'No, that is too high for us.', translation: 'Não, isso é muito alto para nós.' },
  },
];
