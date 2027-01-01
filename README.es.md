# Poliglota

**Un intérprete para reuniones en dos idiomas. Cada lado lee en el suyo, y el acta guarda solo lo que los dos acordaron, con la frase exacta.**

[English](README.md) · [Português](README.pt-BR.md) · Español

![La mitad de arriba muestra la reunión en inglés, la de abajo en portugués. A la derecha, el acta dice que la demostración pasó del viernes al lunes, con una frase de cada lado](docs/readme/app.webp)

*La app reproduciendo la reunión de ejemplo. Sobre la línea, todo en inglés. Debajo, todo en portugués.*

**[Abrir la demostración interactiva](https://full-stack-ai-portfolio.vercel.app/projects?p=poliglota)**

La página está en español, inglés, portugués y chino. Quien lee en inglés queda del lado del inglés en la reunión. En español y chino, cada frase del ejemplo aparece también en el idioma de la persona.

Hecho con TypeScript, React, Whisper, modelos de traducción de Mozilla y WebAssembly. Gemini Live es opcional.

## El problema

En una reunión en el idioma del otro, la persona pierde detalles en el momento y después discute qué se decidió. Un resumen escrito por un modelo no lo resuelve, porque nadie sabe de qué frase salió.

Poliglota escucha dos canales separados: tu micrófono y la pestaña de la reunión. Eso le da algo que una grabación única no tiene. Sabe qué lado está hablando, y por eso puede exigir a los dos antes de anotar una decisión.

## Cómo funciona

1. **Entran dos canales.** El micrófono eres tú. El sonido de la pestaña compartida son ellos.
2. **Cada frase se escucha y se traduce.** Con modelos en tu computadora o con Gemini Live, detrás de la misma interfaz.
3. **El acta se escribe sola.** Un lado propone y el otro acepta: decisión. Alguien dice "yo lo envío": tarea. Alguien pide tiempo: punto sin respuesta.
4. **Todo apunta a una frase.** Haz clic en un punto y escuchas o ves la frase de donde salió.
5. **Tú preguntas, la app encuentra.** La respuesta es el fragmento. Si nadie habló del tema, lo dice.

## Arquitectura

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture.es-dark.svg">
  <img alt="Dos canales de sonido pasan por un intérprete que escucha y traduce. La conversación alimenta el acta y la búsqueda, y cada punto lleva la frase exacta." src="docs/readme/architecture.es.svg">
</picture>

Todo corre en el navegador. El único servidor es pequeño, cambia la clave de Google por un token que vence y solo hace falta para Gemini.

## Decisiones de diseño

| Decisión | Por qué | Lo que cuesta |
| :-- | :-- | :-- |
| Una decisión necesita los dos canales | Que una persona diga "entonces queda el viernes" no decide nada. Decide la respuesta del otro lado. | Se pierde el acuerdo por silencio o fuera de la reunión. |
| Las reglas escriben el acta por defecto | Corren con cada frase, no cuestan nada y dan siempre el mismo resultado. | Conocen formas comunes de proponer y aceptar en portugués e inglés. Una frase poco común se escapa. |
| El modelo de lenguaje solo redacta un borrador | Un modelo pequeño puede sustituir a las reglas, pero cada punto debe citar una frase real, palabra por palabra. El código lee fechas e importes de la cita. | Un punto bueno con una cita descuidada también se rechaza. |
| Primero los modelos locales | El sonido de una reunión es sensible. Whisper base y los modelos de Mozilla corren aquí tras una descarga. | Cerca de 150 MB, solo portugués e inglés, y más errores que un modelo grande. |
| Dos franjas de texto en lugar de un chat | La vista se queda quieta, siempre en tu idioma. | Las frases viejas se leen en la línea de tiempo, sin desplazamiento. |

## Patrones usados en el código

| Patrón | Dónde |
| :-- | :-- |
| Un contrato, varios motores | [`src/engines/types.ts`](src/engines/types.ts), [`local.ts`](src/engines/local.ts), [`gemini.ts`](src/engines/gemini.ts) |
| Núcleo puro, sin pantalla ni red | [`src/core/`](src/core) |
| Negociación como máquina de estados | [`src/core/minutes.ts`](src/core/minutes.ts) |
| Comprobación de lo que afirma un modelo | [`src/assistants/checker.ts`](src/assistants/checker.ts) |
| Corte de frases por energía, con un piso que sigue a la sala | [`src/audio/segmenter.ts`](src/audio/segmenter.ts) |
| Descarte del sonido del altavoz que entra por el micrófono | [`src/audio/echo.ts`](src/audio/echo.ts) |
| Credencial de vida corta | [`server/token.mjs`](server/token.mjs) |

## Dónde hay IA y dónde no

**La IA** convierte sonido en texto y texto al otro idioma. Si quieres, un modelo de lenguaje pequeño redacta un borrador del acta.

**El código** separa las frases, decide qué cuenta como acuerdo, lee fechas e importes, busca, y rechaza toda cita que no esté en la transcripción.

## Cómo se probó

- **84 pruebas** pasaron el 1 de enero de 2027. Cubren acuerdo de un solo lado, rechazo, "déjame ver", una decisión que cambia dos veces, cita inventada, almacenamiento roto y el servidor de tokens.
- El corte de frases y la protección contra eco se prueban con voz grabada, guardada en `tests/audio`.
- El intérprete local corrió en Chrome con una voz grabada en lugar del micrófono, y con el sonido de otra pestaña. Cada frase tardó cerca de 1 segundo en escucharse y menos de 0,4 en traducirse, en una máquina compartida de 2 núcleos.
- **La parte de Gemini se escribió a partir de la documentación actual y no corrió contra el servicio real.** El modelo opcional del acta se probó solo con respuestas falsas.

La reunión de ejemplo es ficticia y las voces son sintéticas. Las palabras y las traducciones en pantalla son lo que devolvieron los modelos locales, grabado y sin corregir. Elegí grabaciones de la voz que Whisper entendió.

## Cómo ejecutarlo

Necesitas Node 22.18 o más nuevo y Chrome.

```bash
npm install
npm run dev        # http://localhost:5173, con la reunión de ejemplo
```

Para tus reuniones en esta computadora, descarga los modelos una vez. Cada archivo se comprueba con un SHA-256 conocido.

```bash
npm run models     # cerca de 150 MB, en public/models
```

Para usar Gemini, deja la clave en el servidor de tokens:

```bash
GEMINI_API_KEY=... npm run token-server
```

```bash
npm test
npm run build
```

## Límites conocidos

- Whisper base se equivoca, más en portugués que en inglés. Con otras voces sintéticas oyó "contato" en lugar de "contrato" y perdió el día de una reunión.
- El modelo de traducción es pequeño y literal. Convirtió "Friday at three works for us" en "sexta às três obras para nós", o sea, habló de obras.
- La app conoce dos lados, y no quién es quién dentro de la reunión.
- Compartir una pestaña con sonido funciona en Chrome y en Edge. Safari y Firefox no lo ofrecen.
- Las reuniones guardadas quedan en este navegador. Borrar sus datos lo borra todo.

## Estructura del proyecto

```text
src/core/         el acta, la búsqueda y las reglas de texto
src/audio/        captura, corte de frases y protección contra eco
src/engines/      intérpretes: modelos locales y Gemini Live
src/assistants/   quién escribe el acta, y quién la comprueba
src/rehearsal/    la reunión de ejemplo grabada
src/ui/           pantallas
server/           servidor de tokens para Gemini
scripts/          descarga de los modelos y preparación de WebAssembly
```

## Créditos

[Whisper](https://github.com/openai/whisper) base en la exportación de [onnx-community](https://huggingface.co/onnx-community/whisper-base) (Apache 2.0), con [Transformers.js](https://github.com/huggingface/transformers.js). [Modelos de Firefox Translations](https://github.com/mozilla/firefox-translations-models) y [Bergamot](https://github.com/browsermt/bergamot-translator) (MPL 2.0). Voces hechas con [Piper](https://github.com/OHF-Voice/piper1-gpl), a partir de los conjuntos cadu (CC0) y LJ Speech (dominio público). Tipografía [Gabarito](https://fonts.google.com/specimen/Gabarito) (OFL).

## Licencia

[MIT](LICENSE). Hecho por [Guilherme Pinheiro de Oliveira](https://full-stack-ai-portfolio.vercel.app/).
