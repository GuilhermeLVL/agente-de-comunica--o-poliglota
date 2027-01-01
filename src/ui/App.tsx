import { lazy, Suspense, useMemo, useState } from 'react';
import { takeMinutes } from '../core/minutes.ts';
import { lang, t } from '../lang.ts';
import type { Quote } from '../core/types.ts';
import { offers, rehearsal } from '../rehearsal/index.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
import { Stage, toLine } from './Stage.tsx';
import { Tape } from './Tape.tsx';
import { useIdleStart } from './useIdleStart.ts';
import { useRehearsal } from './useRehearsal.ts';

/** The static page leaves capture out: it has no models and no token server. */
const DEMO = import.meta.env.MODE === 'demo';
const LiveRoom = DEMO ? null : lazy(() => import('./LiveRoom.tsx'));

export function App() {
  const [room, setRoom] = useState<'rehearsal' | 'live'>('rehearsal');
  if (room === 'live' && LiveRoom) return <Suspense fallback={<p className="loading">Abrindo</p>}><LiveRoom onLeave={() => setRoom('rehearsal')} /></Suspense>;
  return <Rehearsal onLive={DEMO ? undefined : () => setRoom('live')} />;
}

function Rehearsal({ onLive }: { onLive?: () => void }) {
  const r = useRehearsal();
  const [mark, setMark] = useState<Quote | null>(null);
  /** Where the meeting was when a passage was replayed. The minutes stay there, they do not go back in time. */
  const [held, setHeld] = useState<number | null>(null);
  const now = held ?? r.time;
  const [offer, setOffer] = useState<number | null>(null);
  const started = r.time > 0 || r.playing;
  const [byItself, setByItself] = useState(false);
  useIdleStart(DEMO && !started, () => { setByItself(true); r.playMuted(); });

  const said = useMemo(() => r.all.filter((u) => u.end <= now + 0.15 || u.id.startsWith('x')), [r.all, now]);
  const count = said.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const [talk, minutes] = useMemo(() => [said, takeMinutes(said)], [count, r.all]);

  const shown = mark ? r.all.find((u) => u.id === mark.utteranceId)! : r.extra.length && !r.playing && r.over ? r.extra.at(-1)! : [...r.all].reverse().find((u) => !u.id.startsWith('x') && u.start <= r.time) ?? null;
  const i = shown ? r.all.indexOf(shown) : -1;
  const line = shown ? toLine(shown, (r.time - shown.start) / (shown.end - shown.start), r.playing && !mark) : null;
  const before = i > 0 && !mark ? toLine(r.all[i - 1]!) : null;

  const go = (q: Quote) => { const u = r.all.find((x) => x.id === q.utteranceId); if (!u) return; setHeld(now); setMark(q); if (!u.id.startsWith('x')) r.play(Math.max(0, u.start - 0.1), u.end + 0.1); };
  const free = () => { setMark(null); setHeld(null); };
  const resume = () => {
    if (mark) { free(); if (now >= rehearsal.duration - 0.3) r.end(); else r.play(now); }
    else if (r.playing) r.pause(); else r.play();
  };
  const end = () => { free(); r.end(); };
  const waiting = offer !== null;

  return (
    <div className="app" data-started={started || undefined}>
      <Stage mine={rehearsal.mine} theirs={rehearsal.theirs} line={started ? line : null} before={before} mark={mark?.text}
        top={!started && <p className="now hello">{rehearsal.mine === 'en' ? 'Eles falam português.' : 'They speak English.'}</p>}
        tape={<Tape talk={r.all.slice(0, started ? undefined : 0)} peaks={rehearsal.peaks} time={r.time} span={[0, r.duration]} minutes={minutes} onSeek={(t) => { free(); r.seek(t); }} />}
        bottom={!started ? (
          <div className="start">
            <p className="now hello">{rehearsal.mine === 'en' ? 'Você fala inglês.' : 'Você fala português.'}</p>
            {(lang === 'es' || lang === 'zh') && <p className="cap">{t('A reunião é em inglês e português. Cada fala aparece também na sua língua.')}</p>}
            <div className="acts"><button type="button" className="main" onClick={() => r.play(0)}><Icon name="play" /> Ouvir a reunião</button>{onLive && <button type="button" onClick={onLive}><Icon name="mic" /> Usar na minha reunião</button>}</div>
          </div>
        ) : (
          <div className="acts">
            {r.over && !r.playing && !mark ? (waiting ? <>
              <span>E eles?</span>
              <button type="button" className="main" onClick={() => { r.say(offers[offer]!.yes); setOffer(null); }}>Aceitam</button>
              <button type="button" onClick={() => { r.say(offers[offer]!.no); setOffer(null); }}>Recusam</button>
            </> : <>
              {offers.map((o, k) => <button type="button" key={o.label} onClick={() => { r.say(o.line); setOffer(k); }}>{o.label}</button>)}
              <button type="button" className="round" onClick={() => { r.clearExtra(); free(); r.play(0); }} aria-label="Ouvir do começo" title="Ouvir do começo"><Icon name="play" /></button>
            </>) : <>
              <button type="button" className="main" onClick={resume}><Icon name={mark ? 'back' : r.playing ? 'pause' : 'play'} /> {mark ? 'Voltar para onde estava' : r.playing ? 'Pausar' : 'Continuar'}</button>
              {byItself && r.muted ? <button type="button" onClick={() => { setByItself(false); r.setMuted(false); }}><Icon name="sound" /> Ligar o som</button> : <button type="button" className="round" onClick={() => r.setMuted(!r.muted)} aria-pressed={r.muted} aria-label="Sem som" title="Sem som"><Icon name={r.muted ? 'mute' : 'sound'} /></button>}
              <button type="button" onClick={end}><Icon name="end" /> Ir para o fim</button>
            </>}
          </div>
        )} />
      <Sheet minutes={minutes} talk={talk} onQuote={go} started={started} />
      <p className="note">Reunião fictícia, com vozes sintéticas. A escuta e a tradução foram gravadas dos modelos locais do app. A ata e a busca rodam agora.</p>
    </div>
  );
}
