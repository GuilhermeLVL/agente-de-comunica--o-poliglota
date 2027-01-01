# Poliglota

**Um intérprete para reuniões em duas línguas. Cada lado lê na sua, e a ata guarda só o que os dois combinaram, com a fala exata.**

[English](README.md) · Português · [Español](README.es.md)

![A metade de cima mostra a reunião em inglês, a de baixo em português. À direita, a ata diz que a demonstração passou de sexta para segunda, com uma fala de cada lado](docs/readme/app.webp)

*O app tocando a reunião de exemplo. Acima da linha, tudo em inglês. Abaixo, tudo em português.*

**[Abrir a demonstração interativa](https://full-stack-ai-portfolio.vercel.app/projects?p=poliglota)**

A página está em português, inglês, espanhol e chinês. Quem lê em inglês fica do lado do inglês na reunião. Em espanhol e chinês, cada fala do exemplo aparece também na língua da pessoa.

Feito com TypeScript, React, Whisper, modelos de tradução da Mozilla e WebAssembly. O Gemini Live é opcional.

## O problema

Numa reunião na língua do outro, a pessoa perde detalhe na hora e depois discute o que foi decidido. Um resumo escrito por um modelo não resolve, porque ninguém sabe de qual frase ele saiu.

O Poliglota ouve dois canais separados: o seu microfone e a aba da reunião. Isso dá a ele algo que uma gravação única não tem. Ele sabe qual lado está falando, e por isso pode exigir os dois antes de anotar uma decisão.

## Como funciona

1. **Entram dois canais.** O microfone é você. O som da aba compartilhada são eles.
2. **Cada fala é ouvida e traduzida.** Por modelos no seu computador ou pelo Gemini Live, atrás da mesma interface.
3. **A ata se escreve sozinha.** Um lado propõe e o outro aceita: decisão. Alguém diz "eu envio": tarefa. Alguém pede tempo: item sem resposta.
4. **Tudo aponta para uma frase.** Clique num item e você ouve ou vê a fala de onde ele saiu.
5. **Você pergunta, ele acha.** A resposta é o trecho. Se ninguém falou do assunto, ele diz isso.

## Arquitetura

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture.pt-BR-dark.svg">
  <img alt="Dois canais de som passam por um intérprete que ouve e traduz. A conversa alimenta a ata e a busca, e cada item leva a fala exata." src="docs/readme/architecture.pt-BR.svg">
</picture>

Tudo roda no navegador. O único servidor é pequeno, troca a chave do Google por um token que expira e só é preciso para o Gemini.

## Decisões de projeto

| Decisão | Por quê | O que custa |
| :-- | :-- | :-- |
| Uma decisão precisa dos dois canais | Uma pessoa dizendo "então fica sexta" não decide nada. A resposta do outro lado decide. | Acordo por silêncio ou fora da reunião se perde. |
| Regras escrevem a ata por padrão | Rodam a cada fala, não custam nada e dão sempre o mesmo resultado. | Conhecem jeitos comuns de propor e aceitar em português e inglês. Frase incomum escapa. |
| O modelo de linguagem só rascunha | Um modelo pequeno pode substituir as regras, mas cada item precisa citar uma fala real, palavra por palavra. Datas e valores são lidos da citação por código. | Item bom com citação descuidada também é recusado. |
| Modelos locais primeiro | O som de uma reunião é sensível. Whisper base e os modelos da Mozilla rodam aqui depois de um download. | Cerca de 150 MB, só português e inglês, e mais erros que um modelo grande. |
| Duas faixas de texto em vez de um chat | O olho fica parado, sempre na sua língua. | Falas antigas são lidas pela linha do tempo, sem rolagem. |

## Padrões usados no código

| Padrão | Onde |
| :-- | :-- |
| Um contrato, vários motores | [`src/engines/types.ts`](src/engines/types.ts), [`local.ts`](src/engines/local.ts), [`gemini.ts`](src/engines/gemini.ts) |
| Núcleo puro, sem tela nem rede | [`src/core/`](src/core) |
| Negociação como máquina de estados | [`src/core/minutes.ts`](src/core/minutes.ts) |
| Conferência do que um modelo afirma | [`src/assistants/checker.ts`](src/assistants/checker.ts) |
| Corte de fala por energia, com piso que segue a sala | [`src/audio/segmenter.ts`](src/audio/segmenter.ts) |
| Descarte do som da caixa que vaza no microfone | [`src/audio/echo.ts`](src/audio/echo.ts) |
| Credencial de vida curta | [`server/token.mjs`](server/token.mjs) |

## Onde há IA, e onde não há

**A IA** transforma som em texto e texto na outra língua. Se você quiser, um modelo de linguagem pequeno rascunha a ata.

**O código** separa as falas, decide o que conta como acordo, lê datas e valores, busca, e recusa citação que não está na transcrição.

## Como foi testado

- **84 testes** passaram em 1º de janeiro de 2027. Eles cobrem acordo de um lado só, recusa, "deixa eu ver", decisão que muda duas vezes, citação inventada, armazenamento quebrado e o servidor de token.
- O corte de fala e a trava de eco são testados com voz gravada, guardada em `tests/audio`.
- O intérprete local rodou no Chrome com uma voz gravada no lugar do microfone, e com o som de outra aba. Cada fala levou cerca de 1 segundo para ser ouvida e menos de 0,4 para ser traduzida, numa máquina compartilhada de 2 núcleos.
- **O caminho do Gemini foi escrito a partir da documentação atual e não rodou contra o serviço real.** O modelo opcional da ata foi testado só com respostas falsas.

A reunião de exemplo é fictícia e as vozes são sintéticas. As palavras e as traduções da tela são o que os modelos locais devolveram, gravado e sem correção. Escolhi gravações da voz que o Whisper entendeu.

## Como rodar

Você precisa de Node 22.18 ou mais novo e do Chrome.

```bash
npm install
npm run dev        # http://localhost:5173, com a reunião de exemplo
```

Para as suas reuniões neste computador, baixe os modelos uma vez. Cada arquivo é conferido por um SHA-256 conhecido.

```bash
npm run models     # cerca de 150 MB, em public/models
```

Para usar o Gemini, deixe a chave no servidor de token:

```bash
GEMINI_API_KEY=... npm run token-server
```

```bash
npm test
npm run build
```

## Limites conhecidos

- O Whisper base erra, mais em português que em inglês. Com outras vozes sintéticas ele ouviu "contato" no lugar de "contrato" e perdeu o dia de uma reunião.
- O modelo de tradução é pequeno e literal. Ele transformou "Friday at three works for us" em "sexta às três obras para nós".
- O app conhece dois lados, e não quem é quem dentro da reunião.
- Compartilhar uma aba com som funciona no Chrome e no Edge. Safari e Firefox não oferecem isso.
- As reuniões guardadas ficam neste navegador. Limpar os dados dele apaga tudo.

## Estrutura do projeto

```text
src/core/         a ata, a busca e as regras de texto
src/audio/        captura, corte de fala e trava de eco
src/engines/      intérpretes: modelos locais e Gemini Live
src/assistants/   quem escreve a ata, e o conferente
src/rehearsal/    a reunião de exemplo gravada
src/ui/           telas
server/           servidor de token para o Gemini
scripts/          download dos modelos e preparo do WebAssembly
```

## Créditos

[Whisper](https://github.com/openai/whisper) base na exportação da [onnx-community](https://huggingface.co/onnx-community/whisper-base) (Apache 2.0), pelo [Transformers.js](https://github.com/huggingface/transformers.js). [Modelos do Firefox Translations](https://github.com/mozilla/firefox-translations-models) e [Bergamot](https://github.com/browsermt/bergamot-translator) (MPL 2.0). Vozes feitas com o [Piper](https://github.com/OHF-Voice/piper1-gpl), a partir dos conjuntos cadu (CC0) e LJ Speech (domínio público). Fonte [Gabarito](https://fonts.google.com/specimen/Gabarito) (OFL).

## Licença

[MIT](LICENSE). Feito por [Guilherme Pinheiro de Oliveira](https://full-stack-ai-portfolio.vercel.app/).
