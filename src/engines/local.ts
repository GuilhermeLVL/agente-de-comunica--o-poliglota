/**
 * LOCAL INTERPRETER. Everything on this computer: energy segmenter, Whisper base (77 MB) and Mozilla's translation models.
 * Each channel has its own segmenter, so two people talking at once do not get mixed up.
 */
import { listen, rms } from '../audio/capture.ts';
import { EchoGuard } from '../audio/echo.ts';
import { Segmenter, type Segment } from '../audio/segmenter.ts';
import type { Channel, Utterance } from '../core/types.ts';
import { hasPair, MODELS, pairOf, Translator } from './translator.ts';
import type { Interpreter } from './types.ts';

const BASE = import.meta.env?.BASE_URL ?? '/';
const abs = (p: string) => new URL(p, location.href).href;

class Speech {
  private readonly worker = new Worker(new URL('./speech-worker.ts', import.meta.url), { type: 'module' });
  private n = 0;
  private readonly wait = new Map<number, [(t: string) => void, (e: Error) => void]>();
  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; text?: string; error?: string }>) => { const w = this.wait.get(data.id); this.wait.delete(data.id); if (data.error) w?.[1](new Error(data.error)); else w?.[0](data.text ?? ''); };
    this.worker.onerror = (e) => { for (const [, f] of this.wait.values()) f(new Error(e.message || 'O modelo de fala parou.')); this.wait.clear(); };
  }
  private call(m: Record<string, unknown>, move: Transferable[] = []) { return new Promise<string>((ok, no) => { this.wait.set(++this.n, [ok, no]); this.worker.postMessage({ ...m, id: this.n }, move); }); }
  /** The library only looks for optional files when the model folder is a path, not a full address. */
  load() { return this.call({ type: 'load', models: new URL(abs(`${MODELS}/`)).pathname, ort: abs(`${BASE}ort/`) }); }
  hear(s: Float32Array, lang: string) { return this.call({ type: 'hear', samples: s, lang }, [s.buffer]); }
  close() { this.worker.terminate(); }
}

/** Whisper fills silence with stock phrases or repeats itself. Those lines are dropped. */
export const isNoise = (t: string) => {
  const s = t.trim();
  if (!/\p{L}/u.test(s) || /^[[(*♪].*[\])*♪]$/.test(s)) return true;
  const w = s.toLowerCase().split(/[\s,.]+/).filter(Boolean);
  return w.length >= 6 && new Set(w).size <= Math.ceil(w.length / 4);
};

export const local: Interpreter = {
  id: 'local', local: true,
  async ready({ myLang, theirLang }) {
    const a = pairOf(myLang, theirLang), b = pairOf(theirLang, myLang);
    if (!a || !b) return { ok: false, why: 'O modo local traduz só entre português e inglês.' };
    const voice = await fetch(`${MODELS}/whisper-base/config.json`, { method: 'HEAD' }).catch(() => null);
    const has = !!voice?.ok && !(voice.headers.get('content-type') ?? '').includes('html') && (await hasPair(a)) && (await hasPair(b));
    return has ? { ok: true } : { ok: false, why: 'Os modelos ainda não foram baixados. Rode npm run models uma vez.' };
  },
  async start(setup, on) {
    on.onStatus('loading', 'Carregando os modelos');
    const speech = new Speech(), tr = new Translator();
    const langs: Record<Channel, [string, string]> = { me: [setup.myLang, setup.theirLang], them: [setup.theirLang, setup.myLang] };
    const closers: (() => Promise<void>)[] = [];
    const shut = async () => { await Promise.all(closers.map((c) => c())); closers.length = 0; };
    try {
      await Promise.all([speech.load(), tr.load(pairOf(...langs.me)!), tr.load(pairOf(...langs.them)!)]);
      const guard = new EchoGuard();
      let queue: Promise<void> = Promise.resolve(), n = 0;
      const segs = { me: new Segmenter(), them: new Segmenter() };
      const handle = (channel: Channel, s: Segment) => {
        if (channel === 'me' && setup.tab && guard.isEcho(s.start, s.end)) return;
        queue = queue.then(async () => {
          const [from, to] = langs[channel];
          const text = await speech.hear(s.samples, from.slice(0, 2));
          if (isNoise(text)) return;
          on.onPartial(channel, text, '');
          const u: Utterance = { id: `u${++n}`, channel, lang: from, text, translation: await tr.translate(pairOf(from, to)!, text), start: s.start, end: s.end };
          on.onUtterance(u);
        }).catch((e: Error) => on.onError(e.message));
      };
      const open = async (channel: Channel, stream?: MediaStream) => {
        if (!stream) return;
        closers.push(await listen(stream, (b) => { const l = rms(b); guard.push(channel, l); on.onLevel(channel, l); for (const s of segs[channel].push(b)) handle(channel, s); }));
      };
      await Promise.all([open('me', setup.mic), open('them', setup.tab)]);
      on.onStatus('listening');
      return {
        async stop() {
          await shut();
          for (const c of ['me', 'them'] as const) { const s = segs[c].flush(); if (s) handle(c, s); }
          await queue; speech.close(); tr.close(); on.onStatus('stopped');
        },
      };
    } catch (e) { await shut(); speech.close(); tr.close(); throw e; }
  },
};
