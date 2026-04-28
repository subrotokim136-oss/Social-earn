import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Heart, MessageCircle, Clock, Activity, Loader2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { collection, query, where, getDocs, limit, orderBy, collectionGroup } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';

interface YourActivitySettingsProps {
  onBack: () => void;
}

interface Interaction {
  id: string;
  type: 'like' | 'comment';
  timestamp: string;
  targetId: string;
}

export const YourActivitySettings: React.FC<YourActivitySettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [stats, setStats] = useState({ likes: 0, comments: 0, timeSpent: 0 });
  const [recentActions, setRecentActions] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActivity = async () => {
      if (!user) return;
      setLoading(true);
      try {
        // Fetch likes
        const likesQ = query(collection(db, 'likes'), where('userId', '==', user.uid));
        const likesSnap = await getDocs(likesQ);
        const totalLikes = likesSnap.size;

        // Fetch comments - using collectionGroup to find user's comments across all posts
        const commentsQ = query(collectionGroup(db, 'comments'), where('userId', '==', user.uid));
        const commentsSnap = await getDocs(commentsQ);
        const totalComments = commentsSnap.size;

        // Mock time spent (in a real app, this would be tracked in Firestore or local storage)
        const mockTimeSpent = Math.floor(Math.random() * 45) + 15;

        setStats({ likes: totalLikes, comments: totalComments, timeSpent: mockTimeSpent });

        // Compile recent actions
        const actions: Interaction[] = [];
        likesSnap.docs.slice(0, 5).forEach(doc => {
            actions.push({
                id: doc.id,
                type: 'like',
                timestamp: doc.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
                targetId: doc.data().postId
            });
        });
        commentsSnap.docs.slice(0, 5).forEach(doc => {
            actions.push({
                id: doc.id,
                type: 'comment',
                timestamp: doc.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
                targetId: doc.data().postId
            });
        });

        setRecentActions(actions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));

      } catch (error) {
        console.error("Error fetching activity:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();
  }, [user]);

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 shrink-0">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Your activity</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-8">
        <div className="mb-10 text-center">
            <div className="w-16 h-16 bg-pink-50 text-pink-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Activity size={32} />
            </div>
            <h2 className="text-xl font-bold mb-2">Interactions summary</h2>
            <p className="text-zinc-400 text-sm">See how you've been engaging with creators.</p>
        </div>

        {loading ? (
            <div className="flex justify-center py-10">
                <Loader2 className="animate-spin text-zinc-200" size={32} />
            </div>
        ) : (
            <div className="space-y-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-3 gap-3">
                    {[
                        { icon: <Heart size={18} />, value: stats.likes, label: 'Likes', color: 'text-pink-500', bg: 'bg-pink-50' },
                        { icon: <MessageCircle size={18} />, value: stats.comments, label: 'Comments', color: 'text-blue-500', bg: 'bg-blue-50' },
                        { icon: <Clock size={18} />, value: `${stats.timeSpent}m`, label: 'Time', color: 'text-orange-500', bg: 'bg-orange-50' },
                    ].map((stat, i) => (
                        <div key={i} className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100 flex flex-col items-center text-center">
                            <div className={`p-2 ${stat.bg} ${stat.color} rounded-xl mb-2`}>
                                {stat.icon}
                            </div>
                            <div className="text-lg font-black">{stat.value}</div>
                            <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{stat.label}</div>
                        </div>
                    ))}
                </div>

                {/* Recent Actions */}
                <div className="space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400 border-b border-zinc-50 pb-2">Recent Actions</h3>
                    <div className="space-y-3">
                        {recentActions.map((action) => (
                            <div key={action.id} className="flex items-center justify-between p-3.5 bg-zinc-50/50 rounded-2xl border border-zinc-50">
                                <div className="flex items-center space-x-3">
                                    <div className={`p-2 rounded-xl bg-white shadow-sm ${action.type === 'like' ? 'text-pink-500' : 'text-blue-500'}`}>
                                        {action.type === 'like' ? <Heart size={16} fill="currentColor" /> : <MessageCircle size={16} />}
                                    </div>
                                    <div className="text-[13px] font-medium">
                                        You {action.type === 'like' ? 'liked' : 'commented on'} a reel
                                    </div>
                                </div>
                                <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest">
                                    {new Date(action.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                                </span>
                            </div>
                        ))}
                        {recentActions.length === 0 && (
                            <p className="text-center py-6 text-sm text-zinc-400 italic">No recent activity found.</p>
                        )}
                    </div>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};
