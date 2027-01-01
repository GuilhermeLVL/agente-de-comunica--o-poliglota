import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EchoGuard } from '../src/audio/echo.ts';
import { Segmenter } from '../src/audio/segmenter.ts';
import { toBase64Pcm } from '../src/engines/gemini.ts';
import { isNoise } from '../src/engines/local.ts';
import { pairOf } from '../src/engines/translator.ts';
import { TurnAssembler } from '../src/engines/turns.ts';

const wav = (n: string) => { const b = readFileSync(new URL(`./audio/${n}.wav`, import.meta.url)); const at = b.indexOf('data') + 8; return Float32Array.from({ length: (b.length - at) >> 1 }, (_, i) => b.readInt16LE(at + i * 2) / 32768); };
const cut = (x: Float32Array, size: number) => { const s = new Segmenter(); const out = []; for (let i = 0; i < x.length; i += size) out.push(...s.push(x.slice(i, i + size))); const f = s.flush(); if (f) out.push(f); return out; };
const levels = (x: Float32Array) => Array.from({ length: Math.floor(x.length / 1600) }, (_, i) => Math.sqrt(x.slice(i * 1600, (i + 1) * 1600).reduce((a, v) => a + v * v, 0) / 1600));
const me = wav('me'), them = wav('them');

describe('segmenter, on real recordings', () => {
  it('finds the lines and where they start', () => {
    const s = cut(them, 1600);
    expect(s.map((x) => Math.round(x.start))).toEqual([0, 10]);
    expect(s[0]!.end - s[0]!.start).toBeGreaterThan(3);
  });
  it('gives the same cut whatever the block size', () => expect(cut(me, 800).map((s) => s.start)).toEqual(cut(me, 4096).map((s) => s.start)));
  it('ignores silence and a short click', () => { const x = new Float32Array(48000); x.fill(0.5, 20000, 20900); expect(cut(x, 1600)).toEqual([]); });
  it('closes a line that never stops', () => { const x = Float32Array.from({ length: 16000 * 45 }, (_, i) => Math.sin(i / 5) * 0.3); const s = cut(x, 1600); expect(s.length).toBeGreaterThan(1); expect(Math.max(...s.map((v) => v.end - v.start))).toBeLessThanOrEqual(20.1); });
});

describe('echo guard, on real recordings', () => {
  const guard = (mic: number[]) => { const g = new EchoGuard(); levels(them).forEach((v, i) => { g.push('them', v); g.push('me', mic[i] ?? 0); }); return g; };
  const line = cut(them, 1600)[0]!;
  it('drops the meeting sound that leaks into the microphone', () => {
    const leak = levels(them).map((_, i, a) => (a[i - 1] ?? 0) * 0.3 + 0.003);
    expect(guard(leak).isEcho(line.start, line.end)).toBe(true);
  });
  it('keeps your own voice', () => { const mine = cut(me, 1600)[0]!; expect(guard(levels(me)).isEcho(mine.start, mine.end)).toBe(false); });
});

describe('engines, without network', () => {
  it('joins loose pieces into one line', () => {
    const t = new TurnAssembler('them', 'en');
    t.add(1, 'Friday '); t.add(1.4, 'at three', 'Sexta '); t.add(2, undefined, 'às três');
    expect(t.close()).toEqual({ id: 'them1', channel: 'them', lang: 'en', text: 'Friday at three', translation: 'Sexta às três', start: 1, end: 1.4 });
    expect(t.close()).toBeNull();
  });
  it('turns sound into 16-bit PCM without overflow', () => { const b = Buffer.from(toBase64Pcm(Float32Array.from([0, 1, -1, 2])), 'base64'); expect([0, 2, 4, 6].map((i) => b.readInt16LE(i))).toEqual([0, 32767, -32768, 32767]); });
  it('drops what Whisper says on silence', () => { expect(isNoise('[Música]')).toBe(true); expect(isNoise('...')).toBe(true); expect(isNoise('obrigado obrigado obrigado obrigado obrigado obrigado')).toBe(true); expect(isNoise('Vamos fechar na sexta.')).toBe(false); });
  it('knows which pairs run locally', () => { expect(pairOf('pt-BR', 'en-US')).toBe('pt>en'); expect(pairOf('pt', 'fr')).toBeNull(); });
});
