import React, { useState, useEffect, useRef, useCallback } from 'react';
// Fix: Import HarmCategory and HarmBlockThreshold for safetySettings
import { GoogleGenAI, LiveServerMessage, Modality, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { SegmentoDeDialogo, Fonte, Configuracao } from '../types';
import { SUPPORTED_LANGUAGES } from '../constants';
import { MicrophoneIcon, SpeakerIcon, StopCircleIcon, PlayCircleIcon, DownloadIcon, ChevronDownIcon, XMarkIcon, InformationCircleIcon } from './icons';
import { createBlob } from '../utils/audioUtils';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

type LiveSession = Awaited<ReturnType<typeof ai.live.connect>>;

interface TranscriptionViewProps {
    onSave: (conversation: SegmentoDeDialogo[], title: string) => void;
}

const TranscriptionView: React.FC<TranscriptionViewProps> = ({ onSave }) => {
    const [settings, setSettings] = useState<Configuracao>({
        id_dispositivo_entrada_selecionado: 'default',
        idioma_alvo_padrao: 'en-US',
    });
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [isCapturing, setIsCapturing] = useState(false);
    const [status, setStatus] = useState('Pronto');
    const [conversation, setConversation] = useState<SegmentoDeDialogo[]>([]);
    
    const [activeUserSegment, setActiveUserSegment] = useState<Partial<SegmentoDeDialogo> | null>(null);
    const [activeSystemSegment, setActiveSystemSegment] = useState<Partial<SegmentoDeDialogo> | null>(null);

    const [isQuickTranslateRecording, setIsQuickTranslateRecording] = useState(false);
    const [quickTranslateResult, setQuickTranslateResult] = useState<{ original: string; translated: string } | null>(null);
    const [isSystemAudioCapturing, setIsSystemAudioCapturing] = useState(false);
    
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [saveTitle, setSaveTitle] = useState('');

    const userSessionRef = useRef<LiveSession | null>(null);
    const systemSessionRef = useRef<LiveSession | null>(null);
    const quickTranslateSessionRef = useRef<LiveSession | null>(null);
    
    const userAudioContextRef = useRef<AudioContext | null>(null);
    const systemAudioContextRef = useRef<AudioContext | null>(null);
    const userScriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const systemScriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const userMediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const systemMediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const systemStreamRef = useRef<MediaStream | null>(null);

    const conversationEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const loadSettings = () => {
            const savedSettings = localStorage.getItem('app_configuracao');
            if (savedSettings) {
                setSettings(JSON.parse(savedSettings));
            }
        };
        loadSettings();

        const getAudioDevices = async () => {
            try {
                await navigator.mediaDevices.getUserMedia({ audio: true });
                const allDevices = await navigator.mediaDevices.enumerateDevices();
                setDevices(allDevices.filter(device => device.kind === 'audioinput'));
            } catch (error) {
                console.error('Error accessing audio devices:', error);
                setStatus('Erro ao acessar microfone');
            }
        };
        getAudioDevices();
    }, []);
    
    useEffect(() => {
        localStorage.setItem('app_configuracao', JSON.stringify(settings));
    }, [settings]);

    useEffect(() => {
        conversationEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [conversation, activeUserSegment, activeSystemSegment]);

    const handleSettingChange = <K extends keyof Configuracao,>(key: K, value: Configuracao[K]) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const getFinalTranslation = useCallback(async (text: string, targetLanguageCode: string): Promise<string> => {
        if (!text) return "";
        const targetLanguage = SUPPORTED_LANGUAGES.find(l => l.code === targetLanguageCode)?.name || targetLanguageCode;
        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: `Translate the following text to ${targetLanguage}. Provide ONLY the translation, without any additional text, explanations, or quotation marks.\n\nText: "${text}"`,
                 config: {
                    // Fix: Use HarmCategory and HarmBlockThreshold enums for safetySettings
                    safetySettings: [
                        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                    ],
                }
            });
            return response.text.trim();
        } catch (error) {
            console.error('Error in getFinalTranslation:', error);
            return `[Erro na tradução]`;
        }
    }, []);

    const processMessage = useCallback((
        message: LiveServerMessage,
        fonte: Fonte,
        setActiveSegment: React.Dispatch<React.SetStateAction<Partial<SegmentoDeDialogo> | null>>
    ) => {
        const { inputTranscription, outputTranscription, turnComplete } = message.serverContent || {};
        
        setActiveSegment(prevActiveSegment => {
            if (turnComplete) {
                if (prevActiveSegment?.texto_original?.trim()) {
                    const segmentToFinalize = { ...prevActiveSegment };
                    const finalOriginalText = segmentToFinalize.texto_original!.trim();
                    
                    const segmentId = `${Date.now()}-${Math.random()}`;
                    const initialSegment: SegmentoDeDialogo = {
                        fonte: segmentToFinalize.fonte!,
                        texto_original: finalOriginalText,
                        texto_traduzido: segmentToFinalize.texto_traduzido || '...',
                        idioma_detectado: 'auto',
                        id: segmentId,
                        timestamp: new Date().toISOString(),
                    };
                    setConversation(prevConvo => [...prevConvo, initialSegment]);

                    getFinalTranslation(finalOriginalText, settings.idioma_alvo_padrao)
                        .then(finalTranslation => {
                            setConversation(prevConvo => prevConvo.map(seg => 
                                seg.id === segmentId 
                                    ? { ...seg, texto_traduzido: finalTranslation }
                                    : seg
                            ));
                        });
                }
                return null;
            }

            if (inputTranscription?.text || outputTranscription?.text) {
                const current = prevActiveSegment ? { ...prevActiveSegment } : { fonte, texto_original: '', texto_traduzido: '' };
                current.texto_original += (inputTranscription?.text || '');
                current.texto_traduzido += (outputTranscription?.text || '');
                return current;
            }
            
            return prevActiveSegment;
        });
    }, [getFinalTranslation, settings.idioma_alvo_padrao]);
    
    const cleanupAudioChain = (
        contextRef: React.MutableRefObject<AudioContext | null>,
        sourceRef: React.MutableRefObject<MediaStreamAudioSourceNode | null>,
        processorRef: React.MutableRefObject<ScriptProcessorNode | null>
    ) => {
        processorRef.current?.disconnect();
        sourceRef.current?.disconnect();
        processorRef.current = null;
        sourceRef.current = null;
    };
    
    const toggleSystemAudioCapture = async () => {
        if (isSystemAudioCapturing) {
            systemStreamRef.current?.getTracks().forEach(track => track.stop());
            systemStreamRef.current = null;
            setIsSystemAudioCapturing(false);
            setStatus("Captura de áudio do sistema parada.");
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
            const audioTrack = stream.getAudioTracks()[0];
            if (!audioTrack) {
                alert("Você precisa compartilhar o áudio para que a captura do sistema funcione. Por favor, tente novamente e marque a opção 'Compartilhar áudio da aba' ou 'Compartilhar áudio do sistema'.");
                stream.getTracks().forEach(track => track.stop());
                return;
            }

            systemStreamRef.current = new MediaStream([audioTrack]);
            setIsSystemAudioCapturing(true);
            setStatus("Áudio do sistema pronto para captura.");

            audioTrack.onended = () => {
                if (isCapturing) {
                    stopCapture();
                }
                setIsSystemAudioCapturing(false);
                systemStreamRef.current = null;
                setStatus("Compartilhamento de tela/áudio parado.");
            };
        } catch (error) {
            console.error("Failed to get system audio stream:", error);
            setStatus("Falha ao capturar áudio do sistema.");
        }
    };

    const startCapture = async () => {
        setIsCapturing(true);
        setStatus('Iniciando...');
        setConversation([]);
        setActiveUserSegment(null);
        setActiveSystemSegment(null);

        // --- Start User Audio Capture ---
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: settings.id_dispositivo_entrada_selecionado }});
            // @ts-ignore
            userAudioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });

            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setStatus('Microfone conectado. Escutando...');
                        userMediaStreamSourceRef.current = userAudioContextRef.current!.createMediaStreamSource(stream);
                        userScriptProcessorRef.current = userAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        userScriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            sessionPromise.then((session) => session.sendRealtimeInput({ media: createBlob(inputData) }));
                        };
                        userMediaStreamSourceRef.current.connect(userScriptProcessorRef.current);
                        userScriptProcessorRef.current.connect(userAudioContextRef.current!.destination);
                    },
                    onmessage: (message) => processMessage(message, Fonte.USUARIO, setActiveUserSegment),
                    onerror: (e) => { console.error('User session error:', e); setStatus('Erro no microfone.'); stopCapture(); },
                    onclose: () => { stream.getTracks().forEach(track => track.stop()); cleanupAudioChain(userAudioContextRef, userMediaStreamSourceRef, userScriptProcessorRef); }
                },
                config: {
                    responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {},
                    systemInstruction: `You are a real-time translator. Your task is to translate the user's speech into the language with the code ${settings.idioma_alvo_padrao}. You must respond by speaking ONLY the translated text, without any additional commentary or introduction.`,
                },
            });
            userSessionRef.current = await sessionPromise;
        } catch (error) {
            console.error('Failed to start user capture:', error);
            setStatus('Falha ao capturar microfone');
            setIsCapturing(false);
            return;
        }

        // --- Start System Audio Capture ---
        if (isSystemAudioCapturing && systemStreamRef.current) {
            try {
                const stream = systemStreamRef.current;
                // @ts-ignore
                systemAudioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
                
                const sessionPromise = ai.live.connect({
                    model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                    callbacks: {
                        onopen: () => { setStatus('Microfone e Sistema conectados. Escutando...'); },
                        onmessage: (message) => processMessage(message, Fonte.SISTEMA, setActiveSystemSegment),
                        onerror: (e) => { console.error('System session error:', e); setStatus('Erro no áudio do sistema.'); },
                        onclose: () => { cleanupAudioChain(systemAudioContextRef, systemMediaStreamSourceRef, systemScriptProcessorRef); }
                    },
                    config: {
                        responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {},
                        systemInstruction: `You are a real-time translator. Your task is to translate the system audio into the language with the code ${settings.idioma_alvo_padrao}. You must respond by speaking ONLY the translated text, without any additional commentary or introduction.`,
                    },
                });

                systemMediaStreamSourceRef.current = systemAudioContextRef.current!.createMediaStreamSource(stream);
                systemScriptProcessorRef.current = systemAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                systemScriptProcessorRef.current.onaudioprocess = (event) => {
                    sessionPromise.then((session) => session.sendRealtimeInput({ media: createBlob(event.inputBuffer.getChannelData(0)) }));
                };
                systemMediaStreamSourceRef.current.connect(systemScriptProcessorRef.current);
                systemScriptProcessorRef.current.connect(systemAudioContextRef.current!.destination);
                
                systemSessionRef.current = await sessionPromise;
            } catch(error) {
                console.error('Failed to start system capture:', error);
                setStatus('Falha ao capturar áudio do sistema');
            }
        }
    };
    
    const stopCapture = useCallback(() => {
        setIsCapturing(false);
        setStatus('Pronto');
        
        userSessionRef.current?.close();
        userSessionRef.current = null;

        systemSessionRef.current?.close();
        systemSessionRef.current = null;

        setActiveUserSegment(null);
        setActiveSystemSegment(null);
    }, []);
    
     const handleQuickTranslateMouseDown = async () => {
        if (isCapturing) return;
        setIsQuickTranslateRecording(true);
        setQuickTranslateResult({ original: '', translated: '' });

        let audioContext: AudioContext | null = null;
        let mediaStreamSource: MediaStreamAudioSourceNode | null = null;
        let scriptProcessor: ScriptProcessorNode | null = null;
        let stream: MediaStream | null = null;

        const cleanup = () => {
            scriptProcessor?.disconnect();
            mediaStreamSource?.disconnect();
            stream?.getTracks().forEach(track => track.stop());
        };

        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            // @ts-ignore
            audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        mediaStreamSource = audioContext!.createMediaStreamSource(stream!);
                        scriptProcessor = audioContext!.createScriptProcessor(4096, 1, 1);
                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            sessionPromise.then((session) => session.sendRealtimeInput({ media: createBlob(audioProcessingEvent.inputBuffer.getChannelData(0)) }));
                        };
                        mediaStreamSource.connect(scriptProcessor);
                        scriptProcessor.connect(audioContext!.destination);
                    },
                    onmessage: (message: LiveServerMessage) => {
                        const { inputTranscription, outputTranscription, turnComplete } = message.serverContent || {};
                        
                        setQuickTranslateResult(prev => ({
                            original: (prev?.original || '') + (inputTranscription?.text || ''),
                            translated: (prev?.translated || '') + (outputTranscription?.text || '')
                        }));

                        if(turnComplete) {
                           handleQuickTranslateMouseUp();
                        }
                    },
                    onerror: (e) => { console.error('Quick translate error:', e); setIsQuickTranslateRecording(false); cleanup(); },
                    onclose: cleanup,
                },
                config: {
                    responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {},
                    systemInstruction: `You are a real-time translator. Your task is to translate the user's speech into the language with the code ${settings.idioma_alvo_padrao}. You must respond by speaking ONLY the translated text, without any additional commentary or introduction.`,
                },
            });
            quickTranslateSessionRef.current = await sessionPromise;
        } catch (error) {
            console.error('Failed to start quick translate:', error);
            setIsQuickTranslateRecording(false);
        }
    };

    const handleQuickTranslateMouseUp = () => {
        if (quickTranslateSessionRef.current) {
            quickTranslateSessionRef.current.close();
            quickTranslateSessionRef.current = null;
        }
        setIsQuickTranslateRecording(false);
    };

    const handleOpenSaveModal = () => {
        if (conversation.length > 0 && !isCapturing) {
            setSaveTitle(`Conversa de ${new Date().toLocaleDateString('pt-BR')}`);
            setIsSaveModalOpen(true);
        }
    };

    const handleConfirmSave = () => {
        if (saveTitle.trim()) {
            onSave(conversation, saveTitle.trim());
            setIsSaveModalOpen(false);
            setSaveTitle('');
        }
    };


    const ConversationBubble = ({ segment }: { segment: Partial<SegmentoDeDialogo> }) => (
        <div className={`flex items-end space-x-3 ${segment.fonte === Fonte.USUARIO ? 'justify-end' : 'justify-start'}`}>
           {segment.fonte === Fonte.SISTEMA && <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center flex-shrink-0"><SpeakerIcon className="w-5 h-5 text-gray-300"/></div>}
            <div className={`max-w-2xl p-4 rounded-lg shadow-md transition-all duration-300 ${segment.fonte === Fonte.USUARIO ? 'bg-cyan-800/50 rounded-br-none' : 'bg-gray-700/60 rounded-bl-none'}`}>
                <p className="text-gray-400 text-sm min-h-[20px]">{segment.texto_original}</p>
                <p className="text-lg mt-1 min-h-[28px]">{segment.texto_traduzido}</p>
                {segment.timestamp && <p className="text-xs text-gray-500 text-right mt-2">{new Date(segment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
            </div>
            {segment.fonte === Fonte.USUARIO && <div className="w-8 h-8 rounded-full bg-cyan-700 flex items-center justify-center flex-shrink-0"><MicrophoneIcon className="w-5 h-5 text-cyan-200"/></div>}
        </div>
    )

    return (
        <div className="flex flex-col h-full">
            <div className="flex-shrink-0 flex items-center justify-between p-4 bg-gray-800 border-b border-gray-700">
                <div className="flex items-center space-x-4">
                    <div className="relative">
                        <MicrophoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <select
                            value={settings.id_dispositivo_entrada_selecionado}
                            onChange={(e) => handleSettingChange('id_dispositivo_entrada_selecionado', e.target.value)}
                            disabled={isCapturing}
                            className="bg-gray-700 border border-gray-600 rounded-md pl-10 pr-4 py-2 text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none appearance-none"
                        >
                            {devices.map(device => (
                                <option key={device.deviceId} value={device.deviceId}>{device.label || `Microphone ${devices.indexOf(device) + 1}`}</option>
                            ))}
                        </select>
                    </div>
                    
                     <div className="flex items-center space-x-2">
                        <button
                            onClick={toggleSystemAudioCapture}
                            disabled={isCapturing}
                            className={`flex items-center space-x-2 px-3 py-2 text-sm rounded-md border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                                isSystemAudioCapturing ? 'bg-green-600 border-green-500 text-white' : 'bg-gray-700 border-gray-600 hover:bg-gray-600'
                            }`}
                        >
                            <SpeakerIcon className="w-5 h-5" />
                            <span>{isSystemAudioCapturing ? 'Áudio do Sistema Ativo' : 'Capturar Áudio do Sistema'}</span>
                        </button>
                         <div className="relative group">
                            <InformationCircleIcon className="w-5 h-5 text-gray-400 cursor-help" />
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-2 text-sm text-white bg-gray-600 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                Para capturar o áudio do sistema (de uma reunião, por ex.), o navegador exige o compartilhamento da tela/aba onde o som está. Nenhum vídeo é gravado.
                                <svg className="absolute text-gray-600 h-2 w-full left-0 top-full" x="0px" y="0px" viewBox="0 0 255 255"><polygon className="fill-current" points="0,0 127.5,127.5 255,0"/></svg>
                            </div>
                        </div>
                     </div>

                     <div className="relative">
                        <select
                            value={settings.idioma_alvo_padrao}
                            onChange={(e) => handleSettingChange('idioma_alvo_padrao', e.target.value)}
                            disabled={isCapturing}
                            className="bg-gray-700 border border-gray-600 rounded-md pl-4 pr-8 py-2 text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none appearance-none"
                        >
                            {SUPPORTED_LANGUAGES.map(lang => ( <option key={lang.code} value={lang.code}>{lang.name}</option> ))}
                        </select>
                        <ChevronDownIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    </div>
                </div>
                <div className="w-56 text-center text-sm font-medium text-yellow-400">{status}</div>
            </div>

            <main className="flex-1 overflow-y-auto p-6 space-y-4">
                {conversation.map((seg) => ( <ConversationBubble key={seg.id} segment={seg} /> ))}
                {activeUserSegment && <ConversationBubble segment={activeUserSegment} />}
                {activeSystemSegment && <ConversationBubble segment={activeSystemSegment} />}

                {conversation.length === 0 && !isCapturing && !activeUserSegment && !activeSystemSegment && (
                    <div className="text-center text-gray-500 pt-20">
                        <p className="text-lg">A transcrição da sua conversa aparecerá aqui.</p>
                        <p className="mt-2">Selecione suas fontes de áudio e clique em "Iniciar Captura" para começar.</p>
                    </div>
                )}
                <div ref={conversationEndRef} />
            </main>

            <footer className="flex-shrink-0 p-4 bg-gray-800/80 backdrop-blur-sm border-t border-gray-700 flex items-center justify-center space-x-6">
                {isCapturing ? (
                    <button onClick={stopCapture} className="flex items-center space-x-2 px-6 py-3 bg-red-600 text-white rounded-full font-semibold hover:bg-red-500 transition-all text-lg shadow-lg">
                        <StopCircleIcon className="w-6 h-6" /> <span>Parar Captura</span>
                    </button>
                ) : (
                    <button onClick={startCapture} className="flex items-center space-x-2 px-6 py-3 bg-cyan-600 text-white rounded-full font-semibold hover:bg-cyan-500 transition-all text-lg shadow-lg">
                        <PlayCircleIcon className="w-6 h-6" /> <span>Iniciar Captura</span>
                    </button>
                )}
                 <button 
                    onMouseDown={handleQuickTranslateMouseDown} onMouseUp={handleQuickTranslateMouseUp}
                    onTouchStart={handleQuickTranslateMouseDown} onTouchEnd={handleQuickTranslateMouseUp}
                    className={`px-6 py-3 rounded-full font-semibold transition-all text-lg shadow-lg flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed ${isQuickTranslateRecording ? 'bg-yellow-500 text-black animate-pulse' : 'bg-gray-600 text-white hover:bg-gray-500'}`}
                    disabled={isCapturing}
                >
                    <MicrophoneIcon className="w-6 h-6" /> <span>{isQuickTranslateRecording ? 'Gravando...' : 'Aperte e Fale'}</span>
                </button>
                <button onClick={handleOpenSaveModal} disabled={conversation.length === 0 || isCapturing} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-500 transition-colors disabled:opacity-50 flex items-center space-x-2">
                    <DownloadIcon className="w-5 h-5"/> <span>Salvar</span>
                </button>
            </footer>

            {quickTranslateResult && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setQuickTranslateResult(null)}>
                    <div className="bg-gray-800 rounded-xl shadow-2xl p-8 max-w-2xl w-full relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setQuickTranslateResult(null)} className="absolute top-4 right-4 text-gray-400 hover:text-white">
                            <XMarkIcon className="w-6 h-6" />
                        </button>
                        <h2 className="text-2xl font-bold text-cyan-400 mb-4">Tradução Rápida</h2>
                        <div className="space-y-4">
                            <div>
                                <p className="text-sm text-gray-400 mb-1">Original:</p>
                                <p className="text-lg bg-gray-700/50 p-3 rounded-md min-h-[52px]">{quickTranslateResult.original}</p>
                            </div>
                            <div>
                                <p className="text-sm text-cyan-300 mb-1">Tradução:</p>
                                <p className="text-xl font-semibold bg-cyan-800/40 p-3 rounded-md min-h-[56px]">{quickTranslateResult.translated}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {isSaveModalOpen && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-50">
                    <div className="bg-gray-800 rounded-xl shadow-2xl p-6 max-w-md w-full">
                        <h2 className="text-xl font-bold text-cyan-400 mb-4">Salvar Conversa</h2>
                        <div className="space-y-4">
                            <label htmlFor="conversation-title" className="block text-sm font-medium text-gray-300">
                                Título da Conversa
                            </label>
                            <input
                                type="text"
                                id="conversation-title"
                                value={saveTitle}
                                onChange={(e) => setSaveTitle(e.target.value)}
                                className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-white placeholder-gray-400 focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                            />
                        </div>
                        <div className="mt-6 flex justify-end space-x-3">
                            <button
                                onClick={() => setIsSaveModalOpen(false)}
                                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-500 transition-colors"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleConfirmSave}
                                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-500 transition-colors"
                            >
                                Salvar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TranscriptionView;