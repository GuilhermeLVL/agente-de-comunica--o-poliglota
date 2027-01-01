import { useCallback, useRef, useState } from 'react';
import { NoSoundShared, openMic, openTab } from '../audio/capture.ts';
import type { Channel, Utterance } from '../core/types.ts';
import type { Interpreter, Session } from '../engines/types.ts';

export type LiveState = 'idle' | 'loading' | 'listening' | 'stopping' | 'stopped';
const why = (e: unknown) => {
  if (e instanceof NoSoundShared) return 'A aba foi compartilhada sem som. Tente de novo e marque a opção de compartilhar o áudio.';
  const n = e instanceof DOMException ? e.name : '';
  if (n === 'NotAllowedError') return 'O navegador não recebeu permissão para ouvir. Libere o microfone ou a aba e tente de novo.';
  if (n === 'NotFoundError') return 'Nenhum microfone foi encontrado.';
  return e instanceof Error ? e.message : 'Não foi possível começar.';
};

export function useLive() {
  const [state, setState] = useState<LiveState>('idle');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState('');
  const [talk, setTalk] = useState<Utterance[]>([]);
  const [partial, setPartial] = useState<Partial<Record<Channel, { text: string; translation: string }>>>({});
  const [time, setTime] = useState(0);
  const peaks = useRef<Record<Channel, number[]>>({ me: [], them: [] });
  const session = useRef<Session | null>(null);
  const clock = useRef(0);

  const start = useCallback(async (engine: Interpreter, langs: { myLang: string; theirLang: string }, use: { mic: boolean; tab: boolean }) => {
    setError(''); setTalk([]); setPartial({}); setTime(0); peaks.current = { me: [], them: [] }; setState('loading'); setDetail('Pedindo acesso ao som');
    const streams: MediaStream[] = [];
    try {
      // The tab picker needs the click that just happened, so it goes first.
      const tab = use.tab ? await openTab() : undefined; if (tab) streams.push(tab);
      const mic = use.mic ? await openMic() : undefined; if (mic) streams.push(mic);
      tab?.getAudioTracks()[0]?.addEventListener('ended', () => setError('O compartilhamento da aba terminou. Só o seu microfone continua.'));
      session.current = await engine.start({ ...langs, mic, tab }, {
        onPartial: (c, text, translation) => setPartial((p) => ({ ...p, [c]: { text, translation } })),
        onUtterance: (u) => { setTalk((t) => [...t, u].sort((a, b) => a.start - b.start)); setPartial((p) => ({ ...p, [u.channel]: undefined })); },
        onLevel: (c, l) => { const p = peaks.current[c]; const at = Math.floor((performance.now() - clock.current) / 100); while (p.length < at) p.push(0); p[at] = l; },
        onStatus: (s, d) => { setDetail(d ?? ''); if (s === 'listening') setState('listening'); },
        onError: setError,
      });
      clock.current = performance.now();
      const id = window.setInterval(() => { if (!session.current) return clearInterval(id); setTime((performance.now() - clock.current) / 1000); }, 100);
    } catch (e) { streams.forEach((s) => s.getTracks().forEach((t) => t.stop())); setError(why(e)); setState('idle'); }
  }, []);
  const stop = useCallback(async () => {
    setState('stopping'); setDetail('Terminando a última fala');
    const s = session.current; session.current = null;
    try { await s?.stop(); } catch (e) { setError(why(e)); }
    setPartial({}); setState('stopped');
  }, []);
  return { state, detail, error, talk, partial, time, peaks: peaks.current, start, stop };
}
