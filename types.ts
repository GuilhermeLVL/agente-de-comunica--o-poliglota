export enum Fonte {
  USUARIO = 'USUARIO',
  SISTEMA = 'SISTEMA',
}

export interface SegmentoDeDialogo {
  id: string;
  timestamp: string;
  fonte: Fonte;
  idioma_detectado: string;
  texto_original: string;
  texto_traduzido: string;
}

export interface Configuracao {
  id_dispositivo_entrada_selecionado: string;
  idioma_alvo_padrao: string;
}

export interface SavedConversation {
  id: string;
  title: string;
  createdAt: string;
  dialogo: SegmentoDeDialogo[];
}

export interface ChatMessage {
    role: 'user' | 'model';
    parts: { text: string }[];
}