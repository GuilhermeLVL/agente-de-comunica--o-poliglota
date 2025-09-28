import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Chat, LiveServerMessage, Modality } from "@google/genai";
import { SavedConversation, ChatMessage } from '../types';
import { MicrophoneIcon, PaperAirplaneIcon, SpeakerIcon } from './icons';
import { createBlob } from '../utils/audioUtils';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
type LiveSession = Awaited<ReturnType<typeof ai.live.connect>>;

interface ChatViewProps {
    conversation: SavedConversation | null;
}

const ChatView: React.FC<ChatViewProps> = ({ conversation }) => {
    const [chat, setChat] = useState<Chat | null>(null);
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isRecording, setIsRecording] = useState(false);

    const liveSessionRef = useRef<LiveSession | null>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory]);

    useEffect(() => {
        const initializeChat = () => {
            if (!conversation) {
                setChatHistory([]);
                setChat(null);
                return;
            }

            const conversationContext = conversation.dialogo.map(seg => 
                `${seg.fonte}: "${seg.texto_original}" (Tradução: "${seg.texto_traduzido}")`
            ).join('\n');

            const newChat = ai.chats.create({
                model: 'gemini-2.5-flash',
                config: {
                    systemInstruction: `You are a helpful assistant. The user wants to chat about a past conversation. This is the context of that conversation:\n\n${conversationContext}\n\nYour task is to answer the user's questions about this context. Be concise and helpful.`,
                },
            });
            setChat(newChat);
            setChatHistory([]);
        };
        initializeChat();
    }, [conversation]);

    const handleSendMessage = async (messageText: string) => {
        if (!chat || isLoading || !messageText.trim()) return;

        const userMessage: ChatMessage = { role: 'user', parts: [{ text: messageText }] };
        setChatHistory(prev => [...prev, userMessage]);
        setIsLoading(true);

        try {
            const responseStream = await chat.sendMessageStream({ message: messageText });
            let modelResponse = '';
            setChatHistory(prev => [...prev, { role: 'model', parts: [{ text: '' }] }]);

            for await (const chunk of responseStream) {
                modelResponse += chunk.text;
                setChatHistory(prev => {
                    const newHistory = [...prev];
                    newHistory[newHistory.length - 1].parts[0].text = modelResponse;
                    return newHistory;
                });
            }
        } catch (error) {
            console.error("Error sending message:", error);
            const errorMessage: ChatMessage = { role: 'model', parts: [{ text: "Desculpe, ocorreu um erro ao processar sua mensagem." }] };
            setChatHistory(prev => [...prev.slice(0, -1), errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleMicClick = async () => {
        if (isRecording) {
            liveSessionRef.current?.close();
            liveSessionRef.current = null;
            setIsRecording(false);
            return;
        }

        setIsRecording(true);
        let transcribedText = '';

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            // @ts-ignore
            const audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        const source = audioContext.createMediaStreamSource(stream);
                        const scriptProcessor = audioContext.createScriptProcessor(4096, 1, 1);
                        scriptProcessor.onaudioprocess = (event) => {
                            sessionPromise.then(session => session.sendRealtimeInput({ media: createBlob(event.inputBuffer.getChannelData(0))}));
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(audioContext.destination);
                    },
                    onmessage: (message: LiveServerMessage) => {
                        if (message.serverContent?.inputTranscription?.text) {
                            transcribedText += message.serverContent.inputTranscription.text;
                        }
                        if (message.serverContent?.turnComplete && transcribedText.trim()) {
                            handleSendMessage(transcribedText);
                            transcribedText = '';
                            liveSessionRef.current?.close();
                        }
                    },
                    onerror: (e) => { console.error('Chat audio error:', e); setIsRecording(false); },
                    onclose: () => {
                        stream.getTracks().forEach(track => track.stop());
                        setIsRecording(false);
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    inputAudioTranscription: {},
                },
            });
            liveSessionRef.current = await sessionPromise;
        } catch (error) {
            console.error("Failed to start mic recording:", error);
            setIsRecording(false);
        }
    };

    if (!conversation) {
        return (
            <div className="h-full flex items-center justify-center text-gray-500">
                <p>Selecione uma conversa da barra lateral para começar a conversar.</p>
            </div>
        );
    }
    
    return (
        <div className="flex flex-col h-full bg-gray-800/50">
            <header className="flex-shrink-0 p-4 border-b border-gray-700">
                <h2 className="text-lg font-semibold text-white">
                    Conversando sobre: <span className="text-cyan-400">{conversation.title}</span>
                </h2>
            </header>
            <main className="flex-1 overflow-y-auto p-6 space-y-4">
                {chatHistory.map((msg, index) => (
                    <div key={index} className={`flex items-start space-x-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        {msg.role === 'model' && <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center flex-shrink-0"><SpeakerIcon className="w-5 h-5 text-gray-300"/></div>}
                        <div className={`max-w-2xl p-4 rounded-lg shadow-md ${msg.role === 'user' ? 'bg-cyan-800/50' : 'bg-gray-700/60'}`}>
                            <p className="whitespace-pre-wrap">{msg.parts[0].text}</p>
                        </div>
                    </div>
                ))}
                {isLoading && (
                     <div className="flex items-start space-x-3 justify-start">
                        <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center flex-shrink-0"><SpeakerIcon className="w-5 h-5 text-gray-300"/></div>
                        <div className="max-w-2xl p-4 rounded-lg shadow-md bg-gray-700/60">
                           <div className="flex items-center space-x-2">
                                <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse delay-0"></div>
                                <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse delay-200"></div>
                                <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse delay-400"></div>
                           </div>
                        </div>
                    </div>
                )}
                <div ref={chatEndRef}></div>
            </main>
            <footer className="flex-shrink-0 p-4 bg-gray-800 border-t border-gray-700">
                <div className="flex items-center space-x-2">
                    <button
                        onClick={handleMicClick}
                        className={`p-3 rounded-full transition-colors ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-gray-600 text-gray-300 hover:bg-gray-500'}`}
                    >
                        <MicrophoneIcon className="w-6 h-6" />
                    </button>
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (handleSendMessage(input), setInput(''))}
                        placeholder="Faça uma pergunta sobre a conversa..."
                        className="flex-1 bg-gray-700 border border-gray-600 rounded-full py-3 px-5 text-white placeholder-gray-400 focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                        disabled={isLoading || isRecording}
                    />
                    <button
                        onClick={() => { handleSendMessage(input); setInput(''); }}
                        disabled={isLoading || !input.trim()}
                        className="p-3 bg-cyan-600 text-white rounded-full hover:bg-cyan-500 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors"
                    >
                        <PaperAirplaneIcon className="w-6 h-6" />
                    </button>
                </div>
            </footer>
        </div>
    );
};

export default ChatView;
