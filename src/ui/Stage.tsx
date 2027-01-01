import type { ReactNode } from 'react';
import { gloss } from '../core/export.ts';
import { lang, RAW } from '../lang.ts';
import type { Channel, Utterance } from '../core/types.ts';

export interface Line { id: string; channel: Channel; mine: string; theirs: string; /** 0 to 1: how much of the speech was already heard. */ heard: number; live: boolean }

/** The same line in the two languages. Above, always theirs. Below, always yours. */
export const toLine = (u: Utterance, heard = 1, live = false): Line => ({ id: u.id, channel: u.channel, mine: u.channel === 'me' ? u.text : u.translation, theirs: u.channel === 'me' ? u.translation : u.text, heard, live });

const STEP = 0.72;
function Words({ text, upTo, mark }: { text: string; upTo: number; mark?: string }) {
  const at = mark ? text.indexOf(mark) : -1;
  if (at >= 0 && mark) return <>{text.slice(0, at)}<mark>{mark}</mark>{text.slice(at + mark.length)}</>;
  const w = text.split(/(\s+)/);
  const n = Math.ceil(upTo * w.length);
  return <>{w.map((t, i) => <span key={i} data-off={i >= n || undefined}>{t}</span>)}</>;
}

export const NAMES: Record<string, string> = { pt: 'português', en: 'inglês', es: 'espanhol', fr: 'francês', de: 'alemão', it: 'italiano', ja: 'japonês', zh: 'chinês' };
function Band({ side, line, before, mark, tongue, help, children }: { side: Channel; line: Line | null; before: Line | null; mark?: string; tongue: string; help?: string; children?: ReactNode }) {
  const pick = (l: Line) => (side === 'me' ? l.mine : l.theirs);
  const speaking = line?.channel === side;
  // The speaker's words follow the voice. The translation comes right after, on the other side.
  const upTo = !line ? 0 : speaking ? line.heard / 0.96 : (line.heard - (1 - STEP)) / STEP;
  const size = line ? pick(line).length : 0;
  return (
    <section className={`band ${side}`} aria-label={`${side === 'me' ? 'Você' : 'Eles'}, em ${NAMES[tongue] ?? tongue}`}>
      <p className="who" data-on={(speaking && line.live) || undefined}><i /><i /><i />{side === 'me' ? 'Você' : 'Eles'}</p>
      {before && <p className="before" aria-hidden="true" lang={tongue} {...RAW}>{pick(before)}</p>}
      {line && <p {...RAW} lang={tongue} className="now" key={line.id} data-speaking={speaking || undefined} data-size={size > 62 ? 'long' : undefined}><Words text={pick(line)} upTo={line.live ? upTo : 1} mark={mark} /></p>}
      {line && help && <p className="cap" key={`c${line.id}`} {...RAW}>{help}</p>}
      {children}
    </section>
  );
}

/** In Spanish and Chinese the two sides keep their languages, and the line comes once more in the reader's. */
export function Stage({ line, before, mark, tape, top, bottom, mine = 'pt', theirs = 'en' }: { mine?: string; theirs?: string; line: Line | null; before: Line | null; mark?: string; tape: ReactNode; top?: ReactNode; bottom?: ReactNode }) {
  const help = (lang === 'es' || lang === 'zh') && line ? gloss(line.channel === 'me' ? line.mine : line.theirs) : '';
  return (
    <main className="stage">
      <Band side="them" tongue={theirs} line={line} before={before} mark={mark}>{top}</Band>
      {tape}
      <Band side="me" tongue={mine} help={help} line={line} before={before} mark={mark}>{bottom}</Band>
    </main>
  );
}
