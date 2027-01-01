/** Lowercase, no accents. Keeps length, so offsets found here are valid in the original string. */
export const plain = (s: string) => [...s].map((c) => c.normalize('NFD')[0]?.toLowerCase() ?? c).join('').replace(/[\u2018\u2019]/g, "'");

const STOP = new Set(
  ('a o as os um uma uns umas de do da dos das em no na nos nas por para pra pelo pela com sem que e ou mas se ao aos eu voce voces nos eles elas ele ela a gente me te lhe meu minha minhas meus minhas seu sua nosso nossa ' +
    'isso isto esse essa este esta aquilo ser estar ter ir vai vamos vou foi era fica ficou ficar ficamos pode podem podemos poder entao ja la ai aqui so mais menos muito tudo bem sim nao ate sobre quem qual quais houve alguem quando quanto quantos onde como porque ' +
    'oi ola obrigado obrigada perfeito otimo claro combinado fechado certo manha tarde noite hora horas dia coisa funciona precisa preciso disse falou ' +
    'the an of in on at by for to from with without that and or but if i you we they he she it my your our their his her is are was were be been will would can could should do does did have has had not no yes ok okay ' +
    'then so just more one thing hi hello thanks thank let lets us what who which when where how why about this these those there here perfect great sure fine works work need').split(' '),
);
const ALIAS: Record<string, string> = { demo: 'demonstracao', demonstration: 'demonstracao', preco: 'preco', valor: 'preco', custo: 'preco', custa: 'preco', price: 'preco', envio: 'envio', shipment: 'envio', contract: 'contrato', demonstrar: 'demonstracao' };

/** Crude Portuguese and English stem: enough to match singular with plural and verb endings. */
export function stem(w: string): string {
  if (ALIAS[w]) return ALIAS[w];
  return w.length > 5 ? w.replace(/(oes|aes|ais|eis|es|s|ed|ing|ar|er|ir|ou|ada|ado|adas|ados)$/, '') : w.replace(/s$/, '');
}
export const words = (s: string) => plain(s).match(/[a-z0-9]+/g) ?? [];
export const keywords = (s: string) => words(s).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
export const isStop = (w: string) => STOP.has(plain(w));

export interface Span { text: string; start: number; end: number }
/** Splits into sentences without breaking "R$ 4.20" or "10.5". */
export function sentences(text: string): Span[] {
  const out: Span[] = [];
  const re = /[^.!?]+(?:[.!?](?=\d)[^.!?]*)*[.!?]*/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const lead = m[0].length - m[0].trimStart().length;
    const t = m[0].trim();
    if (/\p{L}|\d/u.test(t)) out.push({ text: t, start: m.index + lead, end: m.index + lead + t.length });
  }
  return out;
}
/** Share of words two strings have in common (Dice), 0 to 1. */
export function similarity(a: string, b: string): number {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return 0;
  const left = new Map<string, number>();
  for (const w of x) left.set(w, (left.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of y) { const n = left.get(w) ?? 0; if (n) { hit += 1; left.set(w, n - 1); } }
  return (2 * hit) / (x.length + y.length);
}
