import { describe, expect, it } from 'vitest';
import { check } from '../src/assistants/checker.ts';
import { openaiCompatible } from '../src/assistants/openai-compatible.ts';
import { rehearsal } from '../src/rehearsal/index.ts';

const T = rehearsal.utterances;
const good = { topic: 'Demonstração', quotes: [{ line: 'u12', text: 'a demonstração fica para segunda-feira, às 10 da manhã' }, { line: 'u13', text: "Monday at 10 o'clock is perfect" }] };

describe('the checker, against a model that makes things up', () => {
  it('keeps what is quoted word for word and reads the date itself', () => {
    const { minutes, refused } = check({ decisions: [good] }, T);
    expect(refused).toBe(0);
    expect(minutes.decisions[0]!.slots.map((s) => s.key)).toEqual(['mon', '10:00']);
  });
  it('refuses invented quotes, wrong lines and one-sided decisions', () => {
    const { minutes, refused } = check({
      decisions: [{ topic: 'Preço', quotes: [{ line: 'u8', text: 'Podemos fechar em 4 reais' }, { line: 'u9', text: 'Four is fine for us' }] }, { topic: 'Demo', quotes: [good.quotes[0]!] }, { topic: 'Demo', quotes: [{ line: 'u99', text: 'x' }, good.quotes[1]!] }],
      tasks: [{ what: 'Pagar a multa', quote: { line: 'u5', text: 'I will pay the fine' } }],
    }, T);
    expect(minutes).toEqual({ decisions: [], tasks: [], open: [] });
    expect(refused).toBe(4);
  });
});

describe('small model behind an OpenAI-compatible address', () => {
  const reply = (content: string, status = 200) => (async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })) as typeof fetch;
  const taker = (f: typeof fetch) => openaiCompatible({ baseUrl: 'http://localhost:11434/v1', model: 'small', fetcher: f });
  it('knows when it runs on this computer', () => {
    expect(taker(reply('{}')).local).toBe(true);
    expect(openaiCompatible({ baseUrl: 'https://localhost.example.com/v1', model: 'x' }).local).toBe(false);
  });
  it('passes the answer through the checker', async () => {
    const r = await taker(reply('```json\n' + JSON.stringify({ decisions: [good, { topic: 'Falso', quotes: [] }] }) + '\n```')).take(T);
    expect(r.minutes.decisions).toHaveLength(1);
    expect(r.refused).toBe(1);
  });
  it('fails out loud', async () => {
    await expect(taker(reply('oi')).take(T)).rejects.toThrow('formato');
    await expect(taker(reply('{}', 500)).take(T)).rejects.toThrow('500');
  });
});
