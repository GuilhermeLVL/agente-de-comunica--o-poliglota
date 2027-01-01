import { plain, sentences } from './text.ts';

/** What a sentence does in a negotiation. One sentence can do two things: "Works for us, Monday then". */
export type Act = 'propose' | 'accept' | 'reject' | 'defer' | 'commit' | 'ask';

const VERBS_PT = 'envi|mand|prepar|cuid|faz|faco|lig|escrev|confirm|revis|marc|pass|entreg|organiz|verific|atualiz|resolv|apresent';
const VERBS_EN = 'send|share|prepare|handle|take care|call|write|confirm|review|book|schedule|deliver|update|fix|set up|check|present|bring|draft';
const RULES: [Act, RegExp][] = [
  ['defer', /\b(preciso|precisamos|tenho que|temos que) (ver|verificar|confirmar|checar|falar|conversar|validar)\b|\b(vou|vamos) (ver|verificar|confirmar|checar|pensar)\b|\bte (retorno|aviso)\b|\b(need|have) to (check|ask|confirm|talk|think)\b|\b(let me|i'll|i will) (check|ask|confirm|get back)\b|\bget back to you\b|\bnot sure yet\b/],
  ['reject', /\bnao (da|consigo|conseguimos|podemos|posso|funciona|rola|serve)\b|\b(muito|fica) (caro|cedo|tarde|alto|ruim)\b|\b(can't|cannot|won't|doesn't) (do|work|make|accept)\b|\bnot possible\b|\btoo (late|expensive|high|early|much)\b/],
  ['accept', /^(sim|claro|ok|okay|fechado|combinado|perfeito|otimo|beleza|certo|yes|sure|perfect|deal|agreed|great|absolutely)\b|\b(pode ser|por mim|esta bom|ta bom|concordo|de acordo|funciona para)\b|\b(works for|sounds good|(is|are) (good|fine|ok|okay|perfect)|that's fine|i agree|we agree|good for us)\b/],
  ['commit', new RegExp(`\\b(eu|nos|a gente) (mesmo )?(vou |vamos |vai )?(${VERBS_PT})\\w*|\\bvou (${VERBS_PT})\\w*|\\b(i|we)('ll| will| am going to| are going to) (${VERBS_EN})\\b`)],
  ['propose', /\b(vamos|podemos|que tal|e se|a gente pode|podia ser|sugiro|proponho|fica (para|em|por)|melhor)\b|\b(let's|let us|can we|could we|shall we|how about|what if|we can|we could|we should|i suggest|i propose)\b/],
];

export interface Sentence { text: string; start: number; end: number; acts: Act[] }

/** Reads the original words, in Portuguese or in English. */
export function readActs(text: string): Sentence[] {
  return sentences(text).map((s) => {
    const t = plain(s.text);
    const acts = RULES.filter(([, re]) => re.test(t)).map(([a]) => a);
    if (s.text.trim().endsWith('?')) acts.push('ask');
    // Promising to check is asking for time, not taking on a task or making an offer.
    return { ...s, acts: acts.includes('defer') ? acts.filter((a) => a !== 'commit' && a !== 'propose') : acts };
  });
}
