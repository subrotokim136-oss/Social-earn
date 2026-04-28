import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, User, Search, Loader2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { collection, query, where, getDocs, deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';

interface BlockedSettingsProps {
  onBack: () => void;
}

export const BlockedSettings: React.FC<BlockedSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [blockedUsers, setBlockedUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'blocks'),
      where('blockerId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setBlockedUsers(list);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching blocked users:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const unblockUser = async (blockId: string) => {
    try {
      await deleteDoc(doc(db, 'blocks', blockId));
    } catch (error) {
      console.error("Error unblocking user:", error);
    }
  };

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 shrink-0">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Blocked</h1>
      </header>

      <div className="flex-1 overflow-y-auto pt-4 pb-10">
        <div className="px-5 mb-6">
            <p className="text-[13px] text-zinc-400 font-medium italic mb-6 leading-relaxed">
                You can unblock someone by tapping 'Unblock' next to their name. They won't be notified that you unblocked them.
            </p>
            
            <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300" size={18} />
                <input 
                    type="text" 
                    placeholder="Search blocked users" 
                    className="w-full h-12 bg-zinc-50 rounded-2xl pl-12 pr-4 text-sm font-medium focus:outline-none border border-zinc-50 focus:border-indigo-100 transition-all italic"
                />
            </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20 text-zinc-100">
            <Loader2 className="animate-spin" size={40} />
          </div>
        ) : blockedUsers.length === 0 ? (
          <div className="mt-20 text-center px-10">
            <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto mb-4 grayscale">
                <User size={30} className="text-zinc-200" />
            </div>
            <h3 className="text-lg font-black text-zinc-300 italic uppercase">No blocked users</h3>
            <p className="text-zinc-300 text-xs font-bold uppercase tracking-widest mt-2">Peace of mind achieved</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-50">
            <AnimatePresence>
                {blockedUsers.map((item) => (
                    <motion.div 
                        key={item.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="px-5 py-4 flex items-center justify-between"
                    >
                        <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 bg-zinc-100 rounded-full overflow-hidden border border-zinc-100 shrink-0">
                                {item.blockedPhotoURL ? (
                                    <img src={item.blockedPhotoURL} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                    <User className="w-full h-full p-3 text-zinc-300" />
                                )}
                            </div>
                            <div>
                                <h4 className="text-[15px] font-bold italic">{item.blockedName || 'Anonymous'}</h4>
                                <p className="text-[11px] text-zinc-400 font-bold uppercase tracking-widest">Blocked user</p>
                            </div>
                        </div>
                        <button 
                            onClick={() => unblockUser(item.id)}
                            className="px-5 py-2 bg-indigo-50 text-indigo-500 rounded-xl text-[12px] font-black uppercase tracking-wider hover:bg-indigo-100 transition-colors"
                        >
                            Unblock
                        </button>
                    </motion.div>
                ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};
