import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Grid, Film, Loader2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';

interface ArchiveSettingsProps {
  onBack: () => void;
}

interface ArchivedItem {
  id: string;
  imageUrl: string;
  isReel?: boolean;
}

export const ArchiveSettings: React.FC<ArchiveSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'posts' | 'reels'>('posts');
  const [items, setItems] = useState<ArchivedItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchArchived = async () => {
      if (!user) return;
      setLoading(true);
      try {
        const q = query(
          collection(db, 'posts'),
          where('authorId', '==', user.uid),
          where('isArchived', '==', true),
          orderBy('createdAt', 'desc')
        );
        const snap = await getDocs(q);
        const fetched = snap.docs.map(doc => ({
          id: doc.id,
          imageUrl: doc.data().imageUrl,
          isReel: doc.data().isReel
        }));
        
        if (activeTab === 'posts') {
          setItems(fetched.filter(i => !i.isReel));
        } else {
          setItems(fetched.filter(i => i.isReel));
        }
      } catch (error) {
        console.error("Error fetching archive:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchArchived();
  }, [user, activeTab]);

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 shrink-0">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Archive</h1>
      </header>

      <div className="flex border-b border-zinc-50 shrink-0">
        <button 
          onClick={() => setActiveTab('posts')}
          className={`flex-1 py-3.5 text-sm font-bold border-b-2 transition-colors ${activeTab === 'posts' ? 'border-black text-black' : 'border-transparent text-zinc-400'}`}
        >
          Posts
        </button>
        <button 
          onClick={() => setActiveTab('reels')}
          className={`flex-1 py-3.5 text-sm font-bold border-b-2 transition-colors ${activeTab === 'reels' ? 'border-black text-black' : 'border-transparent text-zinc-400'}`}
        >
          Reels
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="animate-spin text-zinc-200" size={24} />
          </div>
        ) : items.length > 0 ? (
          <div className="grid grid-cols-3 gap-[1px]">
            {items.map((item) => (
              <div key={item.id} className="aspect-square bg-zinc-100 relative">
                <img src={item.imageUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                {item.isReel && (
                  <div className="absolute top-2 right-2 text-white">
                    <Film size={14} />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 px-10 text-center space-y-4">
            <div className="w-16 h-16 bg-zinc-50 rounded-2xl flex items-center justify-center text-zinc-200">
              {activeTab === 'posts' ? <Grid size={32} /> : <Film size={32} />}
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-zinc-900">No archived {activeTab}</h4>
              <p className="text-xs text-zinc-500 max-w-[200px] mx-auto leading-relaxed">
                Posts and reels you archive will appear here. No one but you can see them.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
