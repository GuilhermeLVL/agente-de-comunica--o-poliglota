# Poliglota

**An interpreter for meetings in two languages. Each side reads in its own, and the minutes keep only what both sides agreed on, with the exact words.**

English · [Português](README.pt-BR.md) · [Español](README.es.md)

![The top half shows the meeting in English, the bottom half in Portuguese. On the right, the minutes say the demo moved from Friday to Monday, with one quote from each side](docs/readme/app.webp)

*The app playing its example meeting. Above the line, everything is in English. Below it, everything is in Portuguese.*

**[Try the interactive demo](https://full-stack-ai-portfolio.vercel.app/projects?p=poliglota)**

The page is in English, Portuguese, Spanish and Chinese. Read it in English and you sit on the English side of the meeting. In Spanish and Chinese, each line of the example also comes in your language.

Built with TypeScript, React, Whisper, Mozilla's translation models and WebAssembly. Gemini Live is optional.

## The problem

In a meeting held in someone else's language, people lose details live and later argue about what was decided. A summary written by a model does not settle it, because nobody can tell which sentence it came from.

Poliglota listens to two separate channels: your microphone and the meeting tab. That gives it something a single recording does not have. It knows which side is talking, so it can require both sides before writing down a decision.

## How it works

1. **Two channels come in.** The microphone is you. The sound of the shared tab is them.
2. **Each line is heard and translated.** By models on your computer or by Gemini Live, behind the same interface.
3. **The minutes write themselves.** One side proposes and the other accepts: decision. Somebody says "I will send": task. Somebody asks for time: open item.
4. **Everything points to a sentence.** Click an item and you hear or see the line it came from.
5. **You ask, it finds.** The answer is the passage. If nobody spoke about it, it says so.

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture-dark.svg">
  <img alt="Two audio channels go through an interpreter that hears and translates. The conversation feeds the minutes and the search, and every item carries an exact quote." src="docs/readme/architecture.svg">
</picture>

Everything runs in the browser. The only server is a small one that trades the Google key for a short-lived token, and it is needed only for Gemini.

## Design decisions

| Decision | Why | What it costs |
| :-- | :-- | :-- |
| A decision needs both channels | One person saying "then it is Friday" decides nothing. The reply from the other side does. | Agreements given by silence or outside the meeting are missed. |
| Rules write the minutes by default | They run on each new line, cost nothing and always give the same result. | They know common ways of proposing and accepting in Portuguese and English. Unusual phrasing slips by. |
| A language model only drafts | A small model can replace the rules, but each item must quote a real line word for word. Dates and amounts are read from the quote by code. | Good items with a sloppy quote are refused too. |
| Local models first | The sound of a meeting is sensitive. Whisper base and Mozilla's models run here after one download. | About 150 MB, Portuguese and English only, and more mistakes than a large model. |
| Two rows of text, not a chat | Your eyes stay in one place, always in your language. | Older lines are read on the timeline, not by scrolling. |

## Patterns in the code

| Pattern | Where |
| :-- | :-- |
| One contract, several engines | [`src/engines/types.ts`](src/engines/types.ts), [`local.ts`](src/engines/local.ts), [`gemini.ts`](src/engines/gemini.ts) |
| Pure core, with no screen or network | [`src/core/`](src/core) |
| Negotiation as a state machine | [`src/core/minutes.ts`](src/core/minutes.ts) |
| Checking what a model claims | [`src/assistants/checker.ts`](src/assistants/checker.ts) |
| Cutting speech by energy, with a floor that follows the room | [`src/audio/segmenter.ts`](src/audio/segmenter.ts) |
| Dropping speaker sound that leaks into the microphone | [`src/audio/echo.ts`](src/audio/echo.ts) |
| Short-lived credentials | [`server/token.mjs`](server/token.mjs) |

## Where AI is used, and where it is not

**AI** turns sound into text and text into the other language. Optionally, a small language model drafts the minutes.

**Code** splits the lines, decides what counts as an agreement, reads dates and amounts, searches, and refuses any quote that is not in the transcript.

## How it was tested

- **84 tests** passed on 1 January 2027. They cover one-sided agreements, refusals, "let me check", a decision that changes twice, invented quotes, broken storage and the token server.
- The segmenter and the echo guard are tested on recorded speech, kept in `tests/audio`.
- The local interpreter was run in Chrome with a recorded voice as the microphone, and with the sound of another tab. Each line took about 1 second to hear and under 0.4 to translate on a shared 2-core machine.
- **The Gemini path was written from the current documentation and has not been run against the real service.** The optional minutes model was tested only with fake answers.

The example meeting is fictional and its voices are synthetic. The words and translations you see are what the local models returned, recorded and not corrected. I picked takes of the voice that Whisper understood.

## Run it

You need Node 22.18 or newer and Chrome.

```bash
npm install
npm run dev        # http://localhost:5173, with the example meeting
```

For your own meetings on this computer, download the models once. Each file is checked against a known SHA-256.

```bash
npm run models     # about 150 MB, to public/models
```

To use Gemini instead, keep the key in the token server:

```bash
GEMINI_API_KEY=... npm run token-server
```

```bash
npm test
npm run build
```

## Known limits

- Whisper base makes mistakes, more in Portuguese than in English. With other synthetic voices it heard "contrato" as "contato" and lost the day of a meeting.
- The translation model is small and literal. It turned "Friday at three works for us" into "sexta às três obras para nós".
- The app knows two sides, not who is who inside the meeting.
- Sharing a tab with sound works in Chrome and Edge. Safari and Firefox do not offer it.
- Saved meetings live in this browser. Clearing its data deletes them.

## Project structure

```text
src/core/         the minutes, the search and the text rules
src/audio/        capture, segmenter and echo guard
src/engines/      interpreters: local models and Gemini Live
src/assistants/   who writes the minutes, and the checker
src/rehearsal/    the recorded example meeting
src/ui/           screens
server/           token server for Gemini
scripts/          model download and WebAssembly setup
```

## Credits

[Whisper](https://github.com/openai/whisper) base in the [onnx-community](https://huggingface.co/onnx-community/whisper-base) export (Apache 2.0), through [Transformers.js](https://github.com/huggingface/transformers.js). [Firefox Translations models](https://github.com/mozilla/firefox-translations-models) and [Bergamot](https://github.com/browsermt/bergamot-translator) (MPL 2.0). Voices made with [Piper](https://github.com/OHF-Voice/piper1-gpl), from the cadu (CC0) and LJ Speech (public domain) datasets. [Gabarito](https://fonts.google.com/specimen/Gabarito) typeface (OFL).

## License

[MIT](LICENSE). Built by [Guilherme Pinheiro de Oliveira](https://full-stack-ai-portfolio.vercel.app/).
