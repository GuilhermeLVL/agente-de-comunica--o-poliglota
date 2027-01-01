import { isStop, keywords, plain } from './text.ts';

const TIME = /^(segunda|terca|quarta|quinta|sexta|sabado|domingo|feira|hoje|amanha|hora|horas|manha|tarde|noite|reais|real|dolares|euros|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|\d+.*)$/;
const NUMERAL = /^(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte)$/;
const VERB = /(amos|emos|imos|ando|endo|indo|ria|riam|ir|ar|er)$|^(envio|mando|faco|preciso|vou|quer|quero|disse|acho|fica|foi|vai|mover|mudar|passar|comecar|enviar|fazer|fechar)$/;

/** Words that identify the subject, without days, hours and amounts. */
export const topicWords = (pivot: string) => new Set(keywords(pivot).filter((w) => !TIME.test(w) && !NUMERAL.test(w) && !VERB.test(w)));

/** The first noun phrase after an article: "o contrato revisado", "a demonstração", "preço por entrega". */
export function topicName(pivot: string, { needsArticle = false } = {}): string {
  const toks = [...pivot.matchAll(/[\p{L}-]+|\d+/gu)].map((m) => m[0]);
  const ok = (w: string | undefined) => !!w && !TIME.test(plain(w).replace(/-feira$/, '')) && !NUMERAL.test(plain(w)) && !isStop(w) && !VERB.test(plain(w)) && w.length > 2;
  const from = (i: number): string => {
    const out = [toks[i]!];
    for (let j = i + 1; j < toks.length && out.length < 4; j++) {
      if (ok(toks[j])) out.push(toks[j]!);
      else if (/^(de|do|da|dos|das|por|para)$/i.test(toks[j]!) && ok(toks[j + 1])) out.push(toks[j]!, toks[++j]!);
      else break;
    }
    return out.join(' ');
  };
  for (let i = 0; i < toks.length; i++) if (/^(o|a|os|as|do|da|dos|das|ao|no|na|meu|nosso|nossa)$/i.test(toks[i]!) && ok(toks[i + 1])) return from(i + 1);
  if (!needsArticle) for (let i = 0; i < toks.length; i++) if (ok(toks[i])) return from(i);
  return '';
}
