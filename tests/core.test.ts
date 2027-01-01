import { describe, expect, it } from 'vitest';
import { ask, isLiteral } from '../src/core/ask.ts';
import { toMarkdown } from '../src/core/export.ts';
import { takeMinutes } from '../src/core/minutes.ts';
import { mergeSlots, slots } from '../src/core/slots.ts';
import { plain, sentences, similarity } from '../src/core/text.ts';
import { rehearsal } from '../src/rehearsal/index.ts';

const T = rehearsal.utterances, M = takeMinutes(T);
const keys = (t: string) => slots(t).map((s) => s.key);

describe('days, hours and amounts', () => {
  it.each([
    ['na sexta-feira às 15 horas', ['fri', '15:00']], ['Friday at 3 pm', ['fri', '15:00']], ['segunda, às dez da manhã', ['mon', '10:00']], ["Monday at 10 o'clock", ['mon', '10:00']],
    ['às três da tarde', ['15:00']], ['às 14h30', ['14:30']], ['no dia 05/03', ['05/03']], ['quatro reais por envio', ['BRL 4.00']], ['R$ 1.250,50', ['BRL 1250.50']], ['US$ 99', ['USD 99.00']], ['hoje', ['today']],
  ])('%s', (t, want) => expect(keys(t)).toEqual(want));
  it('does not read a price as an hour', () => expect(keys('Ficou em 4 reais')).toEqual(['BRL 4.00']));
  it('does not invent values', () => expect(keys('Vamos falar do contrato revisado.')).toEqual([]));
  it('a new amount replaces the old one', () => expect(mergeSlots(slots('4 reais'), slots('5 reais')).map((s) => s.key)).toEqual(['BRL 5.00']));
});

describe('text', () => {
  it('plain keeps the length, so offsets match the original', () => { const s = 'Às três, não é? “Ação”'; expect(plain(s)).toHaveLength([...s].length); });
  it('splits sentences without breaking numbers', () => expect(sentences('Custa R$ 4.20 hoje. Tudo bem?').map((s) => s.text)).toEqual(['Custa R$ 4.20 hoje.', 'Tudo bem?']));
  it('similarity goes from 0 to 1', () => { expect(similarity('a b c', 'a b c')).toBe(1); expect(similarity('casa azul', 'dog')).toBe(0); });
});

describe('questions', () => {
  it('answers with the current decision and both quotes', () => { const a = ask('Quando é a demonstração?', T, M); expect(a.kind).toBe('decision'); expect(a.quotes.map((q) => q.channel).sort()).toEqual(['me', 'them']); });
  it('says what is still open', () => expect(ask('Qual ficou o preço?', T, M).kind).toBe('open'));
  it('finds who does it', () => expect(ask('Quem manda o contrato?', T, M)).toMatchObject({ kind: 'task', who: 'them' }));
  it('falls back to the passage', () => expect(ask('O engenheiro vai viajar?', T, M)).toMatchObject({ kind: 'passage' }));
  it.each(['Falaram de multa?', 'Alguém falou de férias?', 'Qual é o CNPJ deles?', '', '???'])('admits it: %s', (q) => expect(ask(q, T, M)).toEqual({ kind: 'none', quotes: [] }));
});

it('a quote is literal only if the words are there, in order', () => {
  expect(isLiteral('Friday at 3 is good', T[2])).toBe(true);
  expect(isLiteral('Friday is good', T[2])).toBe(false);
  expect(isLiteral('', T[2])).toBe(false);
  expect(isLiteral('Friday', undefined)).toBe(false);
});

it('exports the minutes with the quotes', () => {
  const md = toMarkdown('Reunião', M);
  expect(md).toContain('**Demonstração**: segunda, 10h (antes: sexta, 15h)');
  expect(md).toContain('**Contrato revisto**: Eles, até quarta');
  expect(md).toContain('Falta resposta deles.');
});
