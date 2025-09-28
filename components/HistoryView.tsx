import React from 'react';
import { SavedConversation } from '../types';
import { TrashIcon, ChatBubbleLeftRightIcon } from './icons';

interface HistoryViewProps {
    conversations: SavedConversation[];
    onSelect: (conversation: SavedConversation) => void;
    onDelete: (id: string) => void;
    selectedConversationId?: string | null;
}

const HistoryView: React.FC<HistoryViewProps> = ({ conversations, onSelect, onDelete, selectedConversationId }) => {

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    return (
        <aside className="w-80 bg-gray-800/60 border-r border-gray-700 flex flex-col">
            <h2 className="text-lg font-semibold p-4 border-b border-gray-700 text-white">Conversas Salvas</h2>
            <div className="flex-1 overflow-y-auto">
                {conversations.length === 0 ? (
                    <p className="text-gray-500 text-center p-4">Nenhuma conversa salva ainda.</p>
                ) : (
                    <ul>
                        {conversations.map(convo => (
                            <li
                                key={convo.id}
                                className={`border-b border-gray-700 transition-colors ${selectedConversationId === convo.id ? 'bg-cyan-900/50' : 'hover:bg-gray-700/50'}`}
                            >
                                <div className="p-4 cursor-pointer" onClick={() => onSelect(convo)}>
                                    <div className="flex justify-between items-start">
                                        <div className="flex-1">
                                            <h3 className="font-semibold text-gray-200 truncate">{convo.title}</h3>
                                            <p className="text-sm text-gray-400">{formatDate(convo.createdAt)}</p>
                                        </div>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onDelete(convo.id);
                                            }}
                                            className="p-1 text-gray-500 hover:text-red-400 rounded-full hover:bg-gray-600"
                                            aria-label="Deletar conversa"
                                        >
                                            <TrashIcon className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </aside>
    );
};

export default HistoryView;
