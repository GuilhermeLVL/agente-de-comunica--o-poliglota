import { useEffect, useMemo, useRef, useState } from 'react';
import { ask, type Answer } from '../core/ask.ts';
import { clock, sayDay, saySlots } from '../core/export.ts';
import type { Minutes, Quote, Utterance } from '../core/types.ts';
import { Icon } from './Icon.tsx';

const WHO = { me: 'Você', them: 'Eles' } as const;
type OnQuote = (q: Quote) => void;

function Said({ q, onQuote }: { q: Quote; onQuote: OnQuote }) {
  return <button type="button" className="said" data-who={q.channel} onClick={() => onQuote(q)} aria-label={`Ouvir ${WHO[q.channel]}, aos ${clock(q.at)}: ${q.text}`}><Icon name="play" size={18} /><span><b>{WHO[q.channel]}</b> {q.text}</span></button>;
}

const SENTENCE = {
  decision: (a: Extract<Answer, { kind: 'decision' }>) => <><h2>{a.topic}</h2><p className="val"><mark>{saySlots(a.slots)}</mark>{a.before && <s>{saySlots(a.before)}</s>}</p></>,
  task: (a: Extract<Answer, { kind: 'task' }>) => <><h2>{a.what}</h2><p className="val"><mark>{[WHO[a.who], sayDay(a.due)].filter(Boolean).join(', ')}</mark></p></>,
  open: (a: Extract<Answer, { kind: 'open' }>) => <><h2>{a.topic}</h2><p>Não foi decidido. {a.slots.length > 0 && `Falaram em ${saySlots(a.slots)}. `}Falta resposta {a.waitingOn === 'me' ? 'sua' : 'deles'}.</p></>,
};
function Reply({ q, a, onQuote, onBack }: { q: string; a: Answer; onQuote: OnQuote; onBack: () => void }) {
  const h = useRef<HTMLButtonElement>(null);
  useEffect(() => h.current?.focus({ preventScroll: true }), [a]);
  return (
    <div className="reply" aria-live="polite">
      <button type="button" className="back" ref={h} onClick={onBack}><Icon name="back" /> Voltar à ata</button>
      <p className="q">{q}</p>
      {a.kind === 'decision' ? SENTENCE.decision(a) : a.kind === 'task' ? SENTENCE.task(a) : a.kind === 'open' ? SENTENCE.open(a)
        : a.kind === 'none' ? <><h2>Ninguém falou disso.</h2><p>Procurei em todas as falas, nas duas línguas. Prefiro dizer isso a inventar.</p></>
        : <h2>{a.kind === 'passage' ? 'Achei este trecho' : a.of === 'tasks' ? 'O que cada um ficou de fazer' : a.of === 'open' ? 'O que ficou sem resposta' : 'O que foi combinado'}</h2>}
      {a.quotes.length > 0 && <div className="quotes">{a.quotes.map((x) => <Said key={x.utteranceId + x.text} q={x} onQuote={onQuote} />)}</div>}
    </div>
  );
}

const TIPS = ['Quando é a demonstração?', 'Qual ficou o preço?', 'Falaram de multa?'];

export function Sheet({ minutes, talk, onQuote, started, tips = TIPS, children }: { minutes: Minutes; talk: Utterance[]; onQuote: OnQuote; started: boolean; tips?: string[]; children?: React.ReactNode }) {
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const answer = useMemo(() => (asked ? ask(asked, talk, minutes) : null), [asked, talk, minutes]);
  const empty = !minutes.decisions.length && !minutes.tasks.length && !minutes.open.length;
  useEffect(() => { if (!talk.length) setAsked(''); }, [talk.length]);
  return (
    <aside className="sheet" aria-label="Ata da reunião">
      <div className="body">
        {answer ? <Reply q={asked} a={answer} onQuote={onQuote} onBack={() => setAsked('')} />
          : empty ? (
            <div className="rule">
              <h1>{started ? 'Ouvindo os dois lados' : 'A ata se escreve sozinha'}</h1>
              <div className="pair" aria-hidden="true"><i data-who="me">Um lado propõe</i><i data-who="them">O outro aceita</i><i className="ok">Vira decisão</i></div>
              <p>Cada item guarda a fala exata, para você ouvir de novo.</p>
            </div>
          ) : (
            <>
              {minutes.decisions.length > 0 && <section><h2>Decidido</h2>{minutes.decisions.map((d) => (
                <article key={d.id} className="dec">
                  <h3>{d.topic}</h3>
                  <p className="val"><mark key={saySlots(d.slots)}>{saySlots(d.slots)}</mark>{d.previous.length > 0 && <s>{saySlots(d.previous.at(-1)!.slots)}</s>}</p>
                  {d.quotes.map((q) => <Said key={q.utteranceId} q={q} onQuote={onQuote} />)}
                </article>))}</section>}
              {minutes.tasks.length > 0 && <section><h2>Tarefas</h2><ul>{minutes.tasks.map((t) => <li key={t.id}><button type="button" className="row" onClick={() => onQuote(t.quote)}><b>{t.what}</b><span data-who={t.who}>{[WHO[t.who], sayDay(t.due)].filter(Boolean).join(', ')}</span></button></li>)}</ul></section>}
              {minutes.open.length > 0 && <section><h2>Sem resposta</h2><ul>{minutes.open.map((o) => <li key={o.id}><button type="button" className="row" onClick={() => onQuote(o.quote)}><b>{o.topic}{o.slots.length > 0 && `, ${saySlots(o.slots)}`}</b><span className="wait">Esperando {o.waitingOn === 'me' ? 'você' : 'eles'}</span></button></li>)}</ul></section>}
            </>
          )}
      </div>
      {children}
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { setAsked(text.trim()); setText(''); } }} data-off={!talk.length || undefined}>
        {!answer && talk.length > 2 && tips.length > 0 && <div className="tips">{tips.map((t) => <button type="button" key={t} onClick={() => setAsked(t)}>{t}</button>)}</div>}
        <div className="field"><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Pergunte sobre a reunião" aria-label="Pergunte sobre a reunião" disabled={!talk.length} maxLength={200} /><button type="submit" aria-label="Perguntar" disabled={!text.trim()}><Icon name="send" /></button></div>
      </form>
    </aside>
  );
}
