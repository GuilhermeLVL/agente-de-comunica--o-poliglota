# Agente de Comunicação Poliglota 

**Traduza e analise conversas de áudio em tempo real com o poder da IA.**

Este projeto é uma aplicação de desktop moderna que atua como um assistente de comunicação, projetado para quebrar barreiras de idioma em tempo real. Ele captura áudio tanto do seu microfone quanto da saída de som do seu sistema (como em uma reunião online), transcreve o que é dito e traduz para o idioma de sua escolha instantaneamente.

Além disso, todas as conversas podem ser salvas, e você pode usar um chat com IA para fazer perguntas e extrair insights do conteúdo de diálogos passados.

## ✨ Funcionalidades Principais

*   **Tradução em Tempo Real:** Utiliza a API Gemini para obter transcrição e tradução de baixa latência, exibindo o texto original e o traduzido na tela à medida que a conversa acontece.
*   **Captura de Áudio Dupla:** Monitora simultaneamente a sua voz (via microfone) e o áudio de outras pessoas (via saída de som do sistema), diferenciando visualmente quem está falando.
*   **Histórico de Conversas:** Salve sessões de transcrição com um título personalizado. Todas as conversas ficam armazenadas localmente no seu navegador para privacidade e fácil acesso.
*   **Chat com Contexto:** Selecione uma conversa salva e faça perguntas a um assistente de IA. Pergunte coisas como "Faça um resumo dos pontos principais", "Quais foram as decisões tomadas?" ou "Quando o tópico X foi mencionado?".
*   **Tradução Rápida "Aperte e Fale":** Uma ferramenta para traduzir rapidamente uma frase falada sem precisar iniciar uma sessão de captura completa.
*   **Interface Intuitiva:** Um design limpo e moderno construído com TailwindCSS, com seleção fácil de dispositivos de áudio e idioma de destino.

## 🚀 Stack Tecnológica

*   **Frontend:** React.js, TypeScript
*   **Estilização:** TailwindCSS
*   **API de IA:** Google Gemini API (especificamente o modelo `gemini-2.5-flash-native-audio-preview-09-2025` para streaming e `gemini-2.5-flash` para o chat).
*   **Web APIs:**
    *   `Web Audio API`: Para processamento de áudio em tempo real.
    *   `MediaDevices (getUserMedia / getDisplayMedia)`: Para capturar streams de áudio do microfone e do sistema.
*   **Armazenamento:** `localStorage` do navegador para salvar as configurações do usuário e o histórico de conversas.

## ⚙️ Como Funciona

A aplicação é um *Single Page Application (SPA)* que roda inteiramente no navegador.

1.  **Captura de Áudio:**
    *   **Microfone:** `navigator.mediaDevices.getUserMedia()` é usado para capturar o áudio do dispositivo de entrada selecionado.
    *   **Áudio do Sistema:** Uma técnica com `navigator.mediaDevices.getDisplayMedia()` é empregada. O navegador solicita o compartilhamento de uma tela ou aba, mas o aplicativo captura apenas a *trilha de áudio* associada, descartando o vídeo. Isso permite capturar o áudio de uma chamada do Zoom, Google Meet ou qualquer outra mídia.

2.  **Processamento e Streaming:**
    *   O áudio bruto capturado é processado usando a `Web Audio API` e convertido para o formato PCM exigido pela API Gemini.
    *   A aplicação estabelece uma conexão WebSocket persistente com a API Gemini através do método `ai.live.connect()`.
    *   Os pedaços de áudio são enviados continuamente via WebSocket.

3.  **Transcrição e Tradução:**
    *   A API Gemini processa o áudio em tempo real e envia de volta mensagens contendo o texto transcrito (fala original) e o texto traduzido (saída do modelo).
    *   Uma `systemInstruction` cuidadosamente elaborada instrui o modelo a atuar puramente como um tradutor para o idioma alvo.
    *   A UI é atualizada dinamicamente para exibir os segmentos da conversa.

4.  **Salvamento e Chat:**
    *   Quando o usuário salva uma conversa, o array de segmentos de diálogo é serializado como JSON e salvo no `localStorage`.
    *   Na aba de Chat, ao selecionar uma conversa, o conteúdo dela é formatado e enviado como contexto inicial para uma nova sessão de chat com o modelo Gemini. Isso permite que as respostas do assistente sejam baseadas no conteúdo daquela conversa específica.

## 📁 Estrutura dos Arquivos

```
/
├── index.html                # Ponto de entrada HTML
├── index.tsx                 # Ponto de entrada do React, renderiza o App
├── App.tsx                   # Componente principal, gerencia as telas e o estado global
├── types.ts                  # Definições de tipos e interfaces TypeScript
├── constants.ts              # Constantes (ex: lista de idiomas)
├── metadata.json             # Metadados da aplicação
│
├── components/
│   ├── TranscriptionView.tsx # Lida com a captura de áudio, transcrição e UI principal
│   ├── HistoryView.tsx       # Barra lateral que exibe a lista de conversas salvas
│   ├── ChatView.tsx          # Interface de chat para interagir com o histórico
│   └── icons.tsx             # Componentes de ícones SVG
│
└── utils/
    └── audioUtils.ts         # Funções utilitárias para processamento de áudio
```

## 🔑 Configuração da API Key

Este projeto requer uma chave de API do Google Gemini. O código está configurado para ler a chave diretamente da variável de ambiente `process.env.API_KEY` no ambiente de execução. Certifique-se de que esta variável esteja disponível para que a aplicação possa se autenticar com sucesso.
