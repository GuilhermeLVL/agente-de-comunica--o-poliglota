/** Mozilla's translation models (the ones inside Firefox), running in a worker through WebAssembly. About 36 MB per direction. */
export const MODELS = `${import.meta.env?.BASE_URL ?? '/'}models`;
const PAIRS = { 'pt>en': 'pten', 'en>pt': 'enpt' } as const;
export type Pair = keyof typeof PAIRS;
export const pairOf = (from: string, to: string): Pair | null => { const k = `${from.slice(0, 2)}>${to.slice(0, 2)}`; return k in PAIRS ? (k as Pair) : null; };
const files = (p: Pair) => ['model.bin', 'lex.bin', 'vocab.spm'].map((f) => `${MODELS}/bergamot/${PAIRS[p]}/${f}`);

export async function hasPair(p: Pair): Promise<boolean> {
  const r = await fetch(files(p)[0]!, { method: 'HEAD' }).catch(() => null);
  return !!r?.ok && !(r.headers.get('content-type') ?? '').includes('html');
}

export class Translator {
  private readonly worker = new Worker(`${import.meta.env?.BASE_URL ?? '/'}bergamot/translator-worker.js`);
  private n = 0;
  private readonly wait = new Map<number, [(v: unknown) => void, (e: Error) => void]>();
  private started: Promise<unknown> | null = null;
  private readonly loaded = new Map<Pair, Promise<unknown>>();

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; result?: unknown; error?: { message: string } }>) => {
      const w = this.wait.get(data.id); this.wait.delete(data.id);
      if (data.error) w?.[1](new Error(data.error.message)); else w?.[0](data.result);
    };
    this.worker.onerror = (e) => { for (const [, fail] of this.wait.values()) fail(new Error(e.message || 'O tradutor local parou.')); this.wait.clear(); };
  }
  private call(name: string, ...args: unknown[]) {
    return new Promise<unknown>((ok, fail) => { this.wait.set(++this.n, [ok, fail]); this.worker.postMessage({ id: this.n, name, args }); });
  }
  load(pair: Pair): Promise<unknown> {
    this.started ??= this.call('initialize', { cacheSize: 0 });
    let p = this.loaded.get(pair);
    if (!p) {
      const [from, to] = pair.split('>');
      p = (async () => {
        const [model, shortlist, vocab] = await Promise.all(files(pair).map(async (f) => { const r = await fetch(f); if (!r.ok) throw new Error(`Falta o arquivo ${f}.`); return r.arrayBuffer(); }));
        await this.started;
        await this.call('loadTranslationModel', { from, to }, { model, shortlist, vocabs: [vocab] });
      })();
      p.catch(() => this.loaded.delete(pair));
      this.loaded.set(pair, p);
    }
    return p;
  }
  async translate(pair: Pair, text: string): Promise<string> {
    await this.load(pair);
    const [from, to] = pair.split('>');
    const r = (await this.call('translate', { models: [{ from, to }], texts: [{ text, html: false }] })) as { target: { text: string } }[];
    return r[0]?.target.text ?? '';
  }
  close() { this.worker.terminate(); }
}
