import React, { useEffect, useState, useRef } from 'react';
import { db, sendMessage, createOrGetChat } from '../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  where,
  DocumentData,
  doc,
  getDoc,
  limit,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { Send, ChevronLeft, MessageSquare, Loader2, Search, UserCircle2, CheckCircle2, Smile, X } from 'lucide-react';

interface Chat {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageAt: string;
  updatedAt: string;
}

interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
}

interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  isVerified?: boolean;
  isOnline?: boolean;
  lastSeen?: any;
}

const COMMON_EMOJIS = ['😊', '😂', '🔥', '❤️', '🙌', '😍', '✨', '💯', '🙏', '👍', '😎', '🎉', '👋', '💬'];

export const MessageView: React.FC = () => {
    const { user } = useAuth();
    const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
    const [chats, setChats] = useState<Chat[]>([]);
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputText, setInputText] = useState('');
    const [loading, setLoading] = useState(true);
    const [chatProfiles, setChatProfiles] = useState<Record<string, UserProfile>>({});
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Fetch Chats
    useEffect(() => {
        if (!user) return;
        
        const q = query(
            collection(db, 'chats'),
            where('participants', 'array-contains', user.uid),
            orderBy('updatedAt', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedChats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Chat));
            setChats(fetchedChats);
            setLoading(false);
            
            // Watch participant profiles for real-time status
            fetchedChats.forEach(chat => {
                const otherParticipantId = chat.participants.find(p => p !== user.uid);
                if (otherParticipantId) {
                    const profileRef = doc(db, 'users', otherParticipantId);
                    onSnapshot(profileRef, (snap) => {
                        if (snap.exists()) {
                            setChatProfiles(prev => ({ ...prev, [otherParticipantId]: snap.data() as UserProfile }));
                        }
                    });
                }
            });
        }, (error) => {
            console.error("Error fetching chats:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    // Fetch Messages when a chat is selected
    useEffect(() => {
        if (!selectedChatId) {
            setMessages([]);
            return;
        }

        const q = query(
            collection(db, 'chats', selectedChatId, 'messages'),
            orderBy('createdAt', 'asc'),
            limit(100)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedMessages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
            setMessages(fetchedMessages);
            setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        }, (error) => {
            console.error("Error fetching messages:", error);
        });

        return () => unsubscribe();
    }, [selectedChatId]);

    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!inputText.trim() || !selectedChatId || !user) return;

        const text = inputText;
        setInputText('');
        setShowEmojiPicker(false);
        try {
            await sendMessage(selectedChatId, user.uid, text);
        } catch (error) {
            console.error("Failed to send message:", error);
            setInputText(text); // Rollback
        }
    };

    const addEmoji = (emoji: string) => {
        setInputText(prev => prev + emoji);
    };

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] px-10 text-center space-y-6">
                <div className="w-20 h-20 bg-zinc-50 rounded-[28px] flex items-center justify-center text-zinc-200">
                    <MessageSquare size={40} />
                </div>
                <div className="space-y-2">
                    <h3 className="font-bold text-lg">Your Inbox is Waiting</h3>
                    <p className="text-sm text-zinc-500">Sign in to start conversations with your favorite creators.</p>
                </div>
            </div>
        );
    }

    if (selectedChatId) {
        const currentChat = chats.find(c => c.id === selectedChatId);
        const otherParticipantId = currentChat?.participants.find(p => p !== user.uid);
        const profile = otherParticipantId ? chatProfiles[otherParticipantId] : null;

        return (
            <motion.div 
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                className="fixed inset-0 z-50 bg-white flex flex-col"
            >
                {/* Chat Header */}
                <div className="px-4 h-16 border-b border-zinc-100 flex items-center justify-between bg-white shrink-0">
                    <div className="flex items-center space-x-3">
                        <button 
                            onClick={() => setSelectedChatId(null)}
                            className="p-2 -ml-2 rounded-full hover:bg-zinc-50 transition-colors"
                        >
                            <ChevronLeft size={24} />
                        </button>
                        <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-zinc-100 overflow-hidden flex items-center justify-center relative">
                                {profile?.photoURL ? (
                                    <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                    <UserCircle2 className="text-zinc-300" size={24} />
                                )}
                                {profile?.isOnline && (
                                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                                )}
                            </div>
                            <div>
                                <div className="flex items-center space-x-1">
                                    <h4 className="text-sm font-bold">{profile?.displayName || 'Chat'}</h4>
                                    {profile?.isVerified && (
                                        <CheckCircle2 size={14} className="text-blue-500" />
                                    )}
                                </div>
                                <div className="flex items-center space-x-1">
                                    <div className={`w-1.5 h-1.5 rounded-full ${profile?.isOnline ? 'bg-green-500' : 'bg-zinc-300'}`} />
                                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                                        {profile?.isOnline ? 'Active Now' : 'Offline'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Messages List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
                    {messages.map((msg) => (
                        <div 
                            key={msg.id} 
                            className={`flex ${msg.senderId === user.uid ? 'justify-end' : 'justify-start'}`}
                        >
                            <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-[15px] ${
                                msg.senderId === user.uid 
                                ? 'bg-zinc-900 text-white rounded-br-none' 
                                : 'bg-zinc-100 text-zinc-800 rounded-bl-none'
                            }`}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                {/* Message Input */}
                <div className="p-4 bg-white border-t border-zinc-100 shrink-0">
                    <form onSubmit={handleSend} className="flex items-center space-x-3">
                        <button 
                            type="button"
                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                            className={`p-2 rounded-full transition-colors ${showEmojiPicker ? 'bg-zinc-100 text-black' : 'text-zinc-400 hover:text-zinc-600'}`}
                        >
                            <Smile size={24} />
                        </button>
                        <div className="flex-1 relative">
                            <input 
                                type="text"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                placeholder="Message..."
                                className="w-full h-12 pl-5 pr-12 bg-zinc-50 border border-transparent rounded-full text-[15px] focus:outline-none focus:bg-white focus:border-zinc-200 transition-all font-medium"
                            />
                        </div>
                        {(inputText.trim() || showEmojiPicker) ? (
                            <motion.button 
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                type="submit"
                                className="w-10 h-10 bg-black text-white rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                            >
                                <Send size={18} />
                            </motion.button>
                        ) : null}
                    </form>
                    <AnimatePresence>
                        {showEmojiPicker && (
                            <motion.div 
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="mt-4 pt-4 border-t border-zinc-50 overflow-hidden"
                            >
                                <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-hide">
                                    {COMMON_EMOJIS.map(emoji => (
                                        <button 
                                            key={emoji}
                                            onClick={() => addEmoji(emoji)}
                                            className="text-xl p-2 hover:bg-zinc-50 rounded-xl transition-colors"
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                    <div className="h-6" />
                </div>
            </motion.div>
        );
    }

    return (
        <div className="pb-24 animate-in fade-in duration-500 flex flex-col min-h-screen bg-white">
            <div className="px-6 py-8 space-y-1">
                <div className="flex items-center justify-between">
                    <h2 className="text-3xl font-black italic tracking-tighter">MESSAGES</h2>
                    <div className="w-8 h-8 bg-zinc-50 rounded-full flex items-center justify-center">
                        <MessageSquare size={18} className="text-zinc-400" />
                    </div>
                </div>
                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] pl-0.5">Direct Conversations</p>
            </div>

            <div className="px-6 mb-8">
                <div className="relative">
                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300" />
                    <input 
                        type="text" 
                        placeholder="Search conversations"
                        className="w-full h-12 pl-12 pr-4 bg-zinc-50 border-none rounded-2xl text-[14px] font-medium focus:outline-none placeholder:text-zinc-300"
                    />
                </div>
            </div>

            <div className="flex-1 px-4">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="animate-spin text-zinc-100" size={32} />
                    </div>
                ) : chats.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center px-10 space-y-5">
                        <div className="w-20 h-20 bg-zinc-50 rounded-[32px] flex items-center justify-center text-zinc-100">
                            <MessageSquare size={40} />
                        </div>
                        <div className="space-y-2">
                            <h4 className="font-bold text-lg">No Messages</h4>
                            <p className="text-sm text-zinc-400 leading-relaxed max-w-[240px] mx-auto font-medium">Start chatting with creators to grow your profile together.</p>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-1">
                        {chats.map((chat) => {
                            const otherParticipantId = chat.participants.find(p => p !== user.uid);
                            const profile = otherParticipantId ? chatProfiles[otherParticipantId] : null;
                            
                            return (
                                <motion.div 
                                    key={chat.id} 
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => setSelectedChatId(chat.id)}
                                    className="p-3 flex items-center space-x-4 hover:bg-zinc-50/50 rounded-2xl transition-colors cursor-pointer active:bg-zinc-50"
                                >
                                    <div className="w-16 h-16 rounded-full bg-zinc-50 border border-zinc-100 flex items-center justify-center overflow-hidden shrink-0 relative">
                                        {profile?.photoURL ? (
                                            <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                        ) : (
                                            <div className="text-zinc-200 font-black text-2xl uppercase">{profile?.displayName?.[0] || '?'}</div>
                                        )}
                                        {profile?.isOnline && (
                                            <div className="absolute bottom-1 right-1 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-center mb-0.5">
                                            <div className="flex items-center space-x-1.5">
                                                <h4 className="text-[15px] font-bold truncate">{profile?.displayName || 'Social Creator'}</h4>
                                                {profile?.isVerified && (
                                                    <CheckCircle2 size={14} className="text-blue-500 fill-blue-500/10" />
                                                )}
                                            </div>
                                            <span className="text-[11px] text-zinc-400 font-medium">
                                                {chat.lastMessageAt ? new Date(chat.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <p className="text-[13px] text-zinc-400 truncate font-medium flex-1">
                                                {chat.lastMessage || 'Send a message...'}
                                            </p>
                                            {profile?.isOnline && (
                                                <span className="text-[9px] font-black text-green-500 uppercase tracking-widest ml-2 shrink-0">Online</span>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};
