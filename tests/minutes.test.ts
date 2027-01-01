import { describe, expect, it } from 'vitest';
import { takeMinutes } from '../src/core/minutes.ts';
import { rehearsal } from '../src/rehearsal/index.ts';
import { talk } from './talk.ts';

const keys = (s: { key: string }[]) => s.map((x) => x.key);

describe('the recorded meeting, as the local models heard it', () => {
  const m = takeMinutes(rehearsal.utterances);
  it('keeps the last agreement and remembers the one before', () => {
    expect(m.decisions).toHaveLength(1);
    expect(keys(m.decisions[0]!.slots)).toEqual(['mon', '10:00']);
    expect(m.decisions[0]!.previous.map((p) => keys(p.slots))).toEqual([['fri', '15:00']]);
  });
  it('finds who does what, and by when', () => {
    expect(m.tasks.map((t) => [t.who, t.what, t.due?.key])).toEqual([['them', 'Contrato revisto', 'wed'], ['me', 'Dados de teste', 'today']]);
  });
  it('leaves the price open, because they asked for time', () => {
    expect(m.open.map((o) => [o.topic, o.reason, o.waitingOn, keys(o.slots)])).toEqual([['Preço por entrega', 'deferred', 'them', ['BRL 4.00']]]);
  });
  it('every quote is a literal slice of the line it points to, one from each side', () => {
    for (const d of m.decisions) {
      expect(new Set(d.quotes.map((q) => q.channel)).size).toBe(2);
      for (const q of d.quotes) expect(rehearsal.utterances.find((u) => u.id === q.utteranceId)!.text).toContain(q.text);
    }
  });
  it('mid-meeting, shows only what was agreed so far', () => {
    expect(keys(takeMinutes(rehearsal.utterances.slice(0, 3)).decisions[0]!.slots)).toEqual(['fri', '15:00']);
    expect(takeMinutes(rehearsal.utterances.slice(0, 2)).decisions).toEqual([]);
  });
});

describe('what counts as a decision', () => {
  it('one side alone never decides', () => {
    const m = takeMinutes(talk(['me', 'Vamos marcar o treinamento na quinta.', "Let's book the training on Thursday."], ['me', 'Perfeito, quinta então.', 'Perfect, Thursday then.']));
    expect(m.decisions).toEqual([]);
    expect(m.open.map((o) => [o.topic, o.reason])).toEqual([['Treinamento', 'proposed']]);
  });
  it('a refusal drops the proposal and keeps what was agreed', () => {
    const m = takeMinutes(talk(['me', 'Vamos marcar o treinamento na quinta.', "Let's book the training on Thursday."], ['them', 'Sounds good.', 'Parece bom.'], ['me', 'E se o treinamento for na sexta?', 'What if the training is on Friday?'], ['them', "Friday is not possible for us.", 'Sexta não é possível para nós.']));
    expect(keys(m.decisions[0]!.slots)).toEqual(['thu']);
    expect(m.decisions[0]!.previous).toEqual([]);
  });
  it('a late "great" does not accept something proposed long before', () => {
    const m = takeMinutes(talk(['me', 'Vamos marcar o treinamento na quinta.', "Let's book the training on Thursday."], ['them', 'Our office moved last month.', 'Nosso escritório mudou no mês passado.'], ['me', 'Que legal, ficou longe?', 'Nice, is it far?'], ['them', 'Great.', 'Ótimo.']));
    expect(m.decisions).toEqual([]);
  });
  it('"let me check" is not a yes', () => {
    const m = takeMinutes(talk(['me', 'Podemos fechar a multa em 500 reais?', 'Can we close the fine at 500 reais?'], ['them', 'Sure, let me check with my boss.', 'Claro, deixe-me verificar com meu chefe.']));
    expect(m.decisions).toEqual([]);
    expect(m.open[0]).toMatchObject({ reason: 'deferred', waitingOn: 'them' });
  });
  it('a new day drops the old hour', () => {
    const m = takeMinutes(talk(['me', 'Vamos fazer a visita na terça, às 9 da manhã.', "Let's do the visit on Tuesday at 9 am."], ['them', 'That works for us.', 'Funciona para nós.'], ['them', 'Can we move the visit to Wednesday?', 'Podemos mudar a visita para quarta?'], ['me', 'Pode ser.', 'It could be.']));
    expect(keys(m.decisions[0]!.slots)).toEqual(['wed']);
  });
  it('small talk leaves the minutes empty', () => {
    expect(takeMinutes(talk(['them', 'Hi, can you hear me?', 'Oi, você consegue me ouvir?'], ['me', 'Consigo sim, bom dia.', 'I can, good morning.']))).toEqual({ decisions: [], tasks: [], open: [] });
  });
  it('an empty meeting is fine', () => expect(takeMinutes([])).toEqual({ decisions: [], tasks: [], open: [] }));
});
