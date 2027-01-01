/**
 * The page is written in Portuguese and shown in the reader's language. `public/idioma/idioma.js` swaps the text on the way
 * to the screen, with one dictionary per language. These helpers are for text that is put together in pieces.
 */
export type Tongue = 'pt' | 'en' | 'es' | 'zh';
interface Idioma { lang: Tongue; t(s: string, v?: Record<string, unknown>): string; traduz(s: string, part?: boolean): string }
const I = (globalThis as { Idioma?: Idioma }).Idioma;
export const lang: Tongue = I?.lang ?? 'pt';
/** A sentence with {gaps}. In Portuguese it only fills them in. */
export const t = (s: string, v?: Record<string, unknown>): string => (I ? I.t(s, v) : s.replace(/\{(\w+)\}/g, (x, n: string) => (v && n in v ? String(v[n]) : x)));
/** A short piece, such as an amount, in the reader's format. */
export const tr = (s: string): string => I?.traduz(s, true) ?? s;
/** What is inside is already right: words that were said, or text that came from `t`. */
export const RAW = { 'data-sem-traducao': '' } as const;
