import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { db } from '../../lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';

interface NotificationsSettingsProps {
  onBack: () => void;
}

export const NotificationsSettings: React.FC<NotificationsSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [pauseAll, setPauseAll] = useState(false);
  const [postsStoriesComments, setPostsStoriesComments] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchSettings = async () => {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        const settings = data.settings || {};
        setPauseAll(settings.pauseAllNotifications ?? false);
        setPostsStoriesComments(settings.postsStoriesCommentsNotifications ?? true);
      }
      setLoading(false);
    };
    fetchSettings();
  }, [user]);

  const updateSettings = async (updates: any) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userRef, {
        'settings.pauseAllNotifications': updates.pauseAll ?? pauseAll,
        'settings.postsStoriesCommentsNotifications': updates.postsStoriesComments ?? postsStoriesComments
      });
    } catch (error) {
      console.error("Error updating settings:", error);
    }
  };

  const Toggle = ({ enabled, onToggle, label }: { enabled: boolean, onToggle: () => void, label: string }) => (
    <div className="flex items-center justify-between py-4 border-b border-zinc-50">
      <span className="text-[15px] font-medium text-zinc-900">{label}</span>
      <button 
        onClick={onToggle}
        className={`w-12 h-6 rounded-full transition-colors relative ${enabled ? 'bg-indigo-500' : 'bg-zinc-200'}`}
      >
        <motion.div 
          animate={{ x: enabled ? 26 : 2 }}
          className="w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-sm"
        />
      </button>
    </div>
  );

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Notifications</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-4">
        <Toggle 
          label="Pause All" 
          enabled={pauseAll} 
          onToggle={() => {
            const newVal = !pauseAll;
            setPauseAll(newVal);
            updateSettings({ pauseAll: newVal });
          }} 
        />
        <Toggle 
          label="Posts, Stories, and Comments" 
          enabled={postsStoriesComments} 
          onToggle={() => {
            const newVal = !postsStoriesComments;
            setPostsStoriesComments(newVal);
            updateSettings({ postsStoriesComments: newVal });
          }} 
        />
        
        <p className="mt-4 text-[13px] text-zinc-400 leading-relaxed font-black uppercase tracking-widest">
           Manage how you receive alerts from your audience.
        </p>
      </div>
    </div>
  );
};
