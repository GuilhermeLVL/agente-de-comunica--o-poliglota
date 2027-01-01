/**
 * API INTERPRETER. Gemini Live Translate, one connection per channel, so each side has its own target language.
 * The browser never sees the API key: it asks `server/token.mjs` for a token that lasts minutes and works once.
 */
import { GoogleGenAI, Modality, type LiveServerMessage, type Session as Live } from '@google/genai';
import { listen, rms } from '../audio/capture.ts';
import type { Channel } from '../core/types.ts';
import { TurnAssembler } from './turns.ts';
import type { Interpreter } from './types.ts';

const QUIET = 1300;
export function toBase64Pcm(block: Float32Array): string {
  const out = new Int16Array(block.length);
  block.forEach((v, i) => { const c = Math.max(-1, Math.min(1, v)); out[i] = c < 0 ? c * 32768 : c * 32767; });
  let s = '';
  for (const b of new Uint8Array(out.buffer)) s += String.fromCharCode(b);
  return btoa(s);
}
async function token(target: string): Promise<{ token: string; model: string }> {
  const r = await fetch('/api/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ target }) }).catch(() => null);
  if (!r?.ok) throw new Error('O servidor de token não respondeu. Rode npm run token-server.');
  return (await r.json()) as { token: string; model: string };
}

export const gemini: Interpreter = {
  id: 'gemini', local: false,
  async ready() {
    const r = await fetch('/api/health').catch(() => null);
    return r?.ok && (r.headers.get('content-type') ?? '').includes('json') ? { ok: true } : { ok: false, why: 'Precisa do servidor de token ligado, com a sua chave do Google nele.' };
  },
  async start(setup, on) {
    on.onStatus('loading', 'Conectando');
    const t0 = performance.now();
    const closers: (() => Promise<void> | void)[] = [];
    const open = async (channel: Channel, stream: MediaStream | undefined, from: string, to: string) => {
      if (!stream) return;
      const { token: key, model } = await token(to);
      const ai = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: 'v1beta' } });
      const turn = new TurnAssembler(channel, from);
      let timer = 0, closed = false;
      const flush = () => { const u = turn.close(); if (u) on.onUtterance(u); };
      const live: Live = await ai.live.connect({
        model,
        config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {}, translationConfig: { targetLanguageCode: to.slice(0, 2), echoTargetLanguage: false } },
        callbacks: {
          onmessage: (m: LiveServerMessage) => {
            const c = m.serverContent; if (!c) return;
            turn.add((performance.now() - t0) / 1000, c.inputTranscription?.text, c.outputTranscription?.text);
            if (!turn.empty) on.onPartial(channel, turn.partial.text, turn.partial.translation);
            clearTimeout(timer); if (c.turnComplete) flush(); else timer = window.setTimeout(flush, QUIET);
          },
          onerror: (e) => on.onError(e.message || 'A conexão com o Gemini falhou.'),
          onclose: () => { clearTimeout(timer); flush(); if (!closed) on.onError(channel === 'me' ? 'A conexão do seu microfone caiu.' : 'A conexão do som da reunião caiu.'); },
        },
      });
      const stopMic = await listen(stream, (b) => { on.onLevel(channel, rms(b)); if (!closed) live.sendRealtimeInput({ audio: { data: toBase64Pcm(b), mimeType: 'audio/pcm;rate=16000' } }); });
      closers.push(async () => { closed = true; await stopMic(); live.close(); });
    };
    try { await Promise.all([open('me', setup.mic, setup.myLang, setup.theirLang), open('them', setup.tab, setup.theirLang, setup.myLang)]); }
    catch (e) { await Promise.all(closers.map((c) => c())); throw e; }
    on.onStatus('listening');
    return { async stop() { await Promise.all(closers.map((c) => c())); on.onStatus('stopped'); } };
  },
};
