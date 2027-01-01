import type { ReactNode } from 'react';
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

function Band({ side, line, before, mark, children }: { side: Channel; line: Line | null; before: Line | null; mark?: string; children?: ReactNode }) {
  const pick = (l: Line) => (side === 'me' ? l.mine : l.theirs);
  const speaking = line?.channel === side;
  // The speaker's words follow the voice. The translation comes right after, on the other side.
  const upTo = !line ? 0 : speaking ? line.heard / 0.96 : (line.heard - (1 - STEP)) / STEP;
  const size = line ? pick(line).length : 0;
  return (
    <section className={`band ${side}`} lang={side === 'me' ? 'pt-BR' : 'en'} aria-label={side === 'me' ? 'Você, em português' : 'Eles, em inglês'}>
      <p className="who" data-on={(speaking && line.live) || undefined}><i /><i /><i />{side === 'me' ? 'Você' : 'Eles'}</p>
      {before && <p className="before" aria-hidden="true">{pick(before)}</p>}
      {line && <p className="now" key={line.id} data-speaking={speaking || undefined} data-size={size > 62 ? 'long' : undefined}><Words text={pick(line)} upTo={line.live ? upTo : 1} mark={mark} /></p>}
      {children}
    </section>
  );
}

export function Stage({ line, before, mark, tape, top, bottom }: { line: Line | null; before: Line | null; mark?: string; tape: ReactNode; top?: ReactNode; bottom?: ReactNode }) {
  return (
    <main className="stage">
      <Band side="them" line={line} before={before} mark={mark}>{top}</Band>
      {tape}
      <Band side="me" line={line} before={before} mark={mark}>{bottom}</Band>
    </main>
  );
}
