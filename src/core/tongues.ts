/**
 * Questions in Spanish and Chinese, rewritten with the Portuguese words the search knows. English needs no help: the search
 * already reads both languages of the meeting. A word that is not here goes on as it is, and then nothing is found.
 */
import type { Tongue } from '../lang.ts';
import { plain } from './text.ts';

const ES: Record<string, string> = Object.fromEntries(('demostracion:demonstracao demo:demonstracao precio:preco costo:preco coste:preco valor:preco contrato:contrato revisado:revisado datos:dados prueba:teste pruebas:teste entrega:entrega entregas:entrega ingeniero:engenheiro gerente:gerente jefe:gerente respuesta:resposta viaja:viajar viaje:viajar viajar:viajar multa:multa ' +
  'quien:quem quienes:quem tarea:tarefa tareas:tarefa responsable:responsavel manda:manda mandar:manda envia:manda enviar:manda pendiente:pendente pendientes:pendente falta:falta falto:falta decidio:decidido decidido:decidido decision:decidido decisiones:decidido acordo:combinado acordado:combinado acuerdo:combinado acordaron:combinado decidieron:decidido ' +
  'lunes:segunda martes:terca miercoles:quarta jueves:quinta viernes:sexta hoy:hoje manana:amanha').split(' ').map((p) => p.split(':') as [string, string]));
const ES_STOP = new Set('a al algo alguien como con cual cuales cuando cuanto cuanta cuesta de del dijeron dijo el ella ellos en es esta este esto fue fueron ha han hablaron hablo hay hizo la las le lo los mas me mi nos o para pero por que quedaron quedo se sera si sobre son su sus tiene un una va van y ya hacer hace hora dia'.split(' '));
const ZH: [string, string][] = ([['演示', 'demonstracao'], ['价格', 'preco'], ['报价', 'preco'], ['价钱', 'preco'], ['多少钱', 'preco'], ['费用', 'preco'], ['合同', 'contrato'], ['修订', 'revisado'], ['测试数据', 'dados teste'], ['数据', 'dados'], ['测试', 'teste'], ['配送', 'entrega'], ['每单', 'entrega'], ['交付', 'entrega'], ['工程师', 'engenheiro'], ['经理', 'gerente'], ['出差', 'viajar'], ['罚款', 'multa'], ['违约金', 'multa'], ['谁', 'quem'], ['任务', 'tarefa'], ['负责', 'responsavel'], ['决定', 'decidido'], ['商定', 'combinado'], ['约定', 'combinado'], ['说好', 'combinado'], ['未决', 'pendente'], ['没定', 'pendente'], ['待定', 'pendente'], ['没有答复', 'pendente'],
  ...'什么时候 什么 时候 哪天 几点 何时 多少 最后 最终 有没有 有人 提到 提过 说到 谈到 讨论 是 的 了 吗 呢 在 定 发 送 会 要 有 来 哪些 哪个 怎么 样 他们 我们 你 我 做 事 都 还 没 被 和 与'.split(' ').map((w) => [w, ''])] as [string, string][]).sort((a, b) => b[0].length - a[0].length);

export function hear(question: string, lang: Tongue): string {
  if (lang === 'es') return plain(question).replace(/[a-z]+/g, (w) => (ES_STOP.has(w) ? ' ' : ES[w] ?? w));
  if (lang !== 'zh' || !/\p{Script=Han}/u.test(question)) return question;
  let s = question;
  for (const [say, word] of ZH) s = s.replaceAll(say, ` ${word} `);
  // What was not understood counts as a word nobody said.
  return s.replace(/\p{Script=Han}+/gu, ' desconhecido ');
}
