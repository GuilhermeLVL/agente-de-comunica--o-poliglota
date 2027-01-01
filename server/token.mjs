/**
 * Small server that keeps the Google key out of the browser. It trades the key for a token that starts one session
 * within a minute and expires soon after. Run: GEMINI_API_KEY=... npm run token-server
 */
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const MODEL = process.env.GEMINI_LIVE_MODEL ?? 'gemini-3.5-live-translate-preview';
const LANGS = new Set(['pt', 'en', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru']);

/** `mint` is injected so the tests never touch the network. */
export function handler({ mint, origin }) {
  return async (req, res) => {
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
    // Only the app's own page may ask for a token.
    if (req.headers.origin && req.headers.origin !== origin) return send(403, { error: 'origin' });
    if (req.method === 'GET' && req.url === '/api/health') return send(200, { ok: true, model: MODEL });
    if (req.method !== 'POST' || req.url !== '/api/token') return send(404, { error: 'not found' });
    let raw = '';
    for await (const c of req) { raw += c; if (raw.length > 1000) return send(413, { error: 'too large' }); }
    let target;
    try { target = String(JSON.parse(raw).target ?? '').slice(0, 2); } catch { return send(400, { error: 'json' }); }
    if (!LANGS.has(target)) return send(400, { error: 'language' });
    try { return send(200, { token: await mint(target), model: MODEL }); } catch (e) { console.error('Could not create the token:', e?.status ?? e?.name ?? 'error'); return send(502, { error: 'the provider refused the token' }); }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) { console.error('Set GEMINI_API_KEY in the environment.'); process.exit(1); }
  const { GoogleGenAI, Modality } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: 'v1beta' } });
  const mint = async (target) => {
    const t = await ai.authTokens.create({ config: {
      uses: 1, newSessionExpireTime: new Date(Date.now() + 60_000).toISOString(), expireTime: new Date(Date.now() + 2 * 3600_000).toISOString(),
      liveConnectConstraints: { model: MODEL, config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {}, translationConfig: { targetLanguageCode: target, echoTargetLanguage: false } } },
    } });
    return t.name;
  };
  const port = Number(process.env.PORT ?? 8787);
  createServer(handler({ mint, origin: process.env.APP_ORIGIN ?? 'http://localhost:5173' })).listen(port, '127.0.0.1', () => console.log(`Token server on http://127.0.0.1:${port}`));
}
