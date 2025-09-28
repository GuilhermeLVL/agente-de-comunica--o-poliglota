import React, { useState, useEffect, useCallback } from 'react';
import TranscriptionView from './components/TranscriptionView';
import HistoryView from './components/HistoryView';
import ChatView from './components/ChatView';
import { SavedConversation, SegmentoDeDialogo } from './types';
import { BookOpenIcon, ChatBubbleLeftRightIcon } from './components/icons';

enum View {
    TRANSCRIPTION = 'TRANSCRIPTION',
    CHAT = 'CHAT',
}

const App: React.FC = () => {
    const [view, setView] = useState<View>(View.TRANSCRIPTION);
    const [conversations, setConversations] = useState<SavedConversation[]>([]);
    const [selectedConversation, setSelectedConversation] = useState<SavedConversation | null>(null);

    useEffect(() => {
        try {
            const saved = localStorage.getItem('conversations');
            if (saved) {
                const parsedConversations: SavedConversation[] = JSON.parse(saved);
                parsedConversations.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                setConversations(parsedConversations);
            }
        } catch (error) {
            console.error("Failed to load or parse conversations from localStorage", error);
            setConversations([]);
        }
    }, []);
    
    const saveConversationsToStorage = (convos: SavedConversation[]) => {
        try {
            localStorage.setItem('conversations', JSON.stringify(convos));
        } catch (error) {
            console.error("Failed to save conversations to localStorage", error);
            alert("Erro: Não foi possível salvar as conversas. O armazenamento local pode estar cheio ou desativado.");
        }
    };

    const handleSaveConversation = useCallback((dialogo: SegmentoDeDialogo[], title: string) => {
        if (dialogo.length === 0) {
            alert("Não há nada para salvar.");
            return;
        }

        const newConversation: SavedConversation = {
            id: Date.now().toString(),
            title,
            createdAt: new Date().toISOString(),
            dialogo,
        };
        
        setConversations(prev => {
            const updatedConversations = [newConversation, ...prev];
            saveConversationsToStorage(updatedConversations);
            return updatedConversations;
        });

        alert('Conversa salva com sucesso!');
        setView(View.CHAT);
        setSelectedConversation(newConversation);
    }, []);

    const handleDeleteConversation = useCallback((id: string) => {
        if (window.confirm("Tem certeza de que deseja excluir esta conversa? Esta ação não pode ser desfeita.")) {
            if (selectedConversation?.id === id) {
                setSelectedConversation(null);
            }
            setConversations(prev => {
                const updatedConversations = prev.filter(c => c.id !== id);
                saveConversationsToStorage(updatedConversations);
                return updatedConversations;
            });
        }
    }, [selectedConversation]);

    const handleSelectConversation = useCallback((conversation: SavedConversation) => {
        setSelectedConversation(conversation);
        setView(View.CHAT);
    }, []);

    return (
        <div className="bg-gray-900 text-white h-screen flex flex-col font-sans antialiased">
            <header className="flex-shrink-0 flex items-center justify-between p-4 bg-gray-800/80 backdrop-blur-sm border-b border-gray-700 z-10">
                <h1 className="text-xl font-bold text-cyan-400">Tradutor IA em Tempo Real</h1>
                <nav className="flex items-center space-x-2 bg-gray-700/50 p-1 rounded-lg">
                    <button
                        onClick={() => setView(View.TRANSCRIPTION)}
                        className={`flex items-center space-x-2 px-3 py-1.5 text-sm rounded-md transition-colors ${view === View.TRANSCRIPTION ? 'bg-cyan-600 text-white shadow-md' : 'text-gray-300 hover:bg-gray-600/50'}`}
                        aria-label="Mudar para a visualização de tradução ao vivo"
                    >
                        <BookOpenIcon className="w-5 h-5" />
                        <span>Tradução ao Vivo</span>
                    </button>
                    <button
                        onClick={() => {
                            setView(View.CHAT);
                            if (!selectedConversation && conversations.length > 0) {
                                setSelectedConversation(conversations[0]);
                            }
                        }}
                        className={`flex items-center space-x-2 px-3 py-1.5 text-sm rounded-md transition-colors ${view === View.CHAT ? 'bg-cyan-600 text-white shadow-md' : 'text-gray-300 hover:bg-gray-600/50'}`}
                         aria-label="Mudar para a visualização de histórico e chat"
                    >
                        <ChatBubbleLeftRightIcon className="w-5 h-5" />
                        <span>Histórico & Chat</span>
                    </button>
                </nav>
            </header>
            <div className="flex-1 flex overflow-hidden">
                {view === View.TRANSCRIPTION ? (
                    <div className="flex-1 flex flex-col">
                      <TranscriptionView onSave={handleSaveConversation} />
                    </div>
                ) : (
                    <>
                        <HistoryView
                            conversations={conversations}
                            onSelect={handleSelectConversation}
                            onDelete={handleDeleteConversation}
                            selectedConversationId={selectedConversation?.id}
                        />
                        <main className="flex-1 bg-gray-900">
                            <ChatView conversation={selectedConversation} />
                        </main>
                    </>
                )}
            </div>
        </div>
    );
};

export default App;