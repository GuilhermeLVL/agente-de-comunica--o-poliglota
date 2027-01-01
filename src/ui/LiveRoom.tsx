import { useEffect, useMemo, useState } from 'react';
import { toMarkdown } from '../core/export.ts';
import { openaiCompatible } from '../assistants/openai-compatible.ts';
import { takeMinutes } from '../core/minutes.ts';
import { lang, t } from '../lang.ts';
import type { Minutes, Quote, Utterance } from '../core/types.ts';
import { gemini } from '../engines/gemini.ts';
import { local } from '../engines/local.ts';
import { deleteMeeting, listMeetings, saveMeeting, type SavedMeeting } from '../store/meetings.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
import { Stage, toLine } from './Stage.tsx';
import { Tape } from './Tape.tsx';
import { useLive } from './useLive.ts';

const ENGINES = [
  { engine: local, name: 'Neste computador', about: 'Nada sai daqui. Português e inglês.' },
  { engine: gemini, name: 'Gemini', about: 'O som vai para o Google. Mais línguas.' },
] as const;
/** Whoever reads the page in English speaks English. The minutes read Portuguese and English, so the other side is Portuguese. */
const MINE = lang === 'en' ? 'en' : 'pt';
const LANGS = MINE === 'en' ? ([['pt', 'português']] as const) : [['en', 'inglês'], ['es', 'espanhol'], ['fr', 'francês'], ['de', 'alemão'], ['it', 'italiano'], ['ja', 'japonês'], ['zh', 'chinês']] as const;

/** Optional. A language model that drafts the minutes when the meeting ends, for example Ollama on this computer. */
const DRAFTER = import.meta.env.VITE_MINUTES_URL ? openaiCompatible({ baseUrl: String(import.meta.env.VITE_MINUTES_URL), model: String(import.meta.env.VITE_MINUTES_MODEL ?? 'qwen3:4b'), topics: { pt: 'Portuguese', en: 'English', es: 'Spanish', zh: 'Simplified Chinese' }[lang] }) : null;

/** Your own meeting. Three moments: choose, listen, keep. */
export default function LiveRoom({ onLeave }: { onLeave: () => void }) {
  const live = useLive();
  const [pick, setPick] = useState(0);
  const [their, setTheir] = useState<string>(MINE === 'en' ? 'pt' : 'en');
  const [use, setUse] = useState({ mic: true, tab: true });
  const [ready, setReady] = useState<{ ok: boolean; why: string } | null>(null);
  const [saved, setSaved] = useState<SavedMeeting[]>(() => listMeetings());
  const [open, setOpen] = useState<SavedMeeting | null>(null);
  const [mark, setMark] = useState<Quote | null>(null);
  const [notice, setNotice] = useState('');
  const [kept, setKept] = useState(false);
  const { engine } = ENGINES[pick]!;

  useEffect(() => {
    let on = true; setReady(null);
    void engine.ready({ myLang: MINE, theirLang: their }).then((r) => on && setReady(r.ok ? { ok: true, why: '' } : r));
    return () => { on = false; };
  }, [engine, their]);

  const talk: Utterance[] = open?.talk ?? live.talk;
  const byRules = useMemo(() => takeMinutes(talk), [talk]);
  const [draft, setDraft] = useState<Minutes | null>(null);
  useEffect(() => setDraft(null), [talk]);
  const minutes = draft ?? byRules;
  const write = async () => {
    setNotice(DRAFTER!.local ? 'O modelo está escrevendo.' : 'O modelo está escrevendo. O texto foi para o endereço configurado.');
    try { const r = await DRAFTER!.take(talk); setDraft(r.minutes); setNotice(r.refused ? `${r.refused} ${r.refused > 1 ? 'itens foram recusados' : 'item foi recusado'} por falta de fala exata.` : 'Ata escrita. Todos os itens têm a fala exata.'); }
    catch (e) { setNotice(`${e instanceof Error ? e.message : 'O modelo falhou.'} A ata por regras continua valendo.`); }
  };
  const choosing = !open && live.state === 'idle';
  const listening = live.state === 'listening';
  const shown = mark ? talk.find((u) => u.id === mark.utteranceId) ?? null : talk.at(-1) ?? null;
  const partial = !mark && (live.partial.them ? { c: 'them' as const, ...live.partial.them } : live.partial.me ? { c: 'me' as const, ...live.partial.me } : null);
  const line = partial ? toLine({ id: `p-${partial.c}`, channel: partial.c, lang: '', text: partial.text, translation: partial.translation || '…', start: 0, end: 0 }) : shown ? toLine(shown) : null;
  const before = partial ? shown && toLine(shown) : shown && talk.indexOf(shown) > 0 ? toLine(talk[talk.indexOf(shown) - 1]!) : null;
  const end = Math.max(live.time, talk.at(-1)?.end ?? 0);
  const title = open?.title ?? t('Reunião de {dia}', { dia: new Date().toLocaleDateString({ pt: 'pt-BR', en: 'en', es: 'es', zh: 'zh-CN' }[lang], { day: 'numeric', month: 'long' }) });

  const keep = () => {
    const ok = saveMeeting({ id: crypto.randomUUID(), title, createdAt: new Date().toISOString(), talk });
    setKept(ok); setSaved(listMeetings()); setNotice(ok ? 'Guardada neste navegador.' : 'O navegador está sem espaço. Copie a ata antes de fechar.');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(toMarkdown(title, minutes)); setNotice('Ata copiada.'); } catch { setNotice('O navegador não deixou copiar.'); } };

  return (
    <div className="app live" data-started>
      <Stage mine={MINE} theirs={their} line={choosing ? null : line} before={choosing ? null : before} mark={mark?.text}
        top={choosing && <div className="choose">
          <div role="radiogroup" aria-label="Quem traduz">{ENGINES.map((e, i) => <button type="button" key={e.name} role="radio" aria-checked={pick === i} onClick={() => setPick(i)}><b>{e.name}</b><span>{e.about}</span></button>)}</div>
        </div>}
        tape={<Tape talk={talk} peaks={live.peaks} time={end} span={[Math.max(0, end - 60), Math.max(60, end)]} minutes={minutes} />}
        bottom={<>
          {choosing && <div className="choose">
            <div>
              <button type="button" role="switch" aria-checked={use.mic} onClick={() => setUse((u) => ({ ...u, mic: !u.mic }))}><Icon name="mic" /><b>Seu microfone</b></button>
              <button type="button" role="switch" aria-checked={use.tab} onClick={() => setUse((u) => ({ ...u, tab: !u.tab }))}><Icon name="tab" /><b>Som da aba</b></button>
              <label>Eles falam<select value={their} onChange={(e) => setTheir(e.target.value)}>{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
            </div>
          </div>}
          <div className="acts">
            {choosing && <><button type="button" className="main" disabled={!ready?.ok || (!use.mic && !use.tab)} onClick={() => void live.start(engine, { myLang: MINE, theirLang: their }, use)}>Começar a ouvir</button><button type="button" onClick={onLeave}>Voltar ao exemplo</button></>}
            {(live.state === 'loading' || live.state === 'stopping') && <span role="status">{`${live.detail}…`}</span>}
            {listening && <button type="button" className="main" onClick={() => void live.stop()}>Terminar a reunião</button>}
            {(live.state === 'stopped' || open) && <>{!open && talk.length > 0 && !kept && <button type="button" className="main" onClick={keep}>Guardar</button>}{DRAFTER && <button type="button" onClick={() => void write()} disabled={!talk.length}>Ata pelo modelo</button>}<button type="button" onClick={() => void copy()} disabled={!talk.length}>Copiar a ata</button><button type="button" onClick={() => { setOpen(null); setMark(null); setNotice(''); onLeave(); }}>Sair</button></>}
          </div>
          <p className="warn" role="alert">{live.error || (choosing && ready && !ready.ok ? ready.why : notice)}</p>
        </>} />
      <Sheet minutes={minutes} talk={talk} onQuote={setMark} started={!choosing} tips={[]}>
        {choosing && saved.length > 0 && <ul className="saved" aria-label="Reuniões guardadas">{saved.map((m) => <li key={m.id}><button type="button" className="row" onClick={() => { setOpen(m); setMark(null); }}><b>{m.title}</b><span>{`${m.talk.length} falas`}</span></button><button type="button" className="del" aria-label={`Apagar ${m.title}`} onClick={() => { if (confirm(t('Apagar "{titulo}"? Não dá para desfazer.', { titulo: m.title }))) { deleteMeeting(m.id); setSaved(listMeetings()); } }}><Icon name="trash" /></button></li>)}</ul>}
      </Sheet>
    </div>
  );
}
