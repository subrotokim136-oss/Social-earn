import React, { useEffect, useState } from 'react';
import { db, toggleFollow, checkFollowStatus, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, limit, getDocs, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { motion } from 'motion/react';
import { Search, Loader2, UserPlus, UserCheck, CheckCircle2 } from 'lucide-react';

interface RecommendedUser {
  uid: string;
  displayName: string;
  photoURL: string;
  bio: string;
  isVerified?: boolean;
}

interface DiscoveryViewProps {
  onNavigateToProfile: (userId: string) => void;
}

export const DiscoveryView: React.FC<DiscoveryViewProps> = ({ onNavigateToProfile }) => {
  const { user } = useAuth();
  const [users, setUsers] = useState<RecommendedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchUsers = async () => {
      if (!user) return;
      setLoading(true);
      try {
        const q = query(collection(db, 'users'), limit(10));
        const querySnapshot = await getDocs(q);
        const fetchedUsers: RecommendedUser[] = [];
        querySnapshot.forEach((doc) => {
          if (doc.id !== user?.uid) {
            fetchedUsers.push(doc.data() as RecommendedUser);
          }
        });
        setUsers(fetchedUsers);

        // Check follow status for each user
        if (user) {
            const statusMap: Record<string, boolean> = {};
            for (const u of fetchedUsers) {
                statusMap[u.uid] = await checkFollowStatus(user.uid, u.uid);
            }
            setFollowingMap(statusMap);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'users');
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [user]);

  const handleFollowToggle = async (targetUserId: string) => {
    if (!user) return;
    const isCurrentlyFollowing = followingMap[targetUserId];
    
    try {
        setFollowingMap(prev => ({ ...prev, [targetUserId]: !isCurrentlyFollowing }));
        await toggleFollow(user.uid, targetUserId, isCurrentlyFollowing);
    } catch (error) {
        setFollowingMap(prev => ({ ...prev, [targetUserId]: isCurrentlyFollowing }));
        console.error("Failed to toggle follow:", error);
    }
  };

  return (
    <div className="pb-24 animate-in fade-in duration-500">
      <div className="p-4 sticky top-[60px] bg-gray-50 z-30">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input 
            type="text" 
            placeholder="Search creators..." 
            className="w-full h-11 pl-10 pr-4 bg-white border border-zinc-100 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-black"
          />
        </div>
      </div>

      <div className="px-4 mt-2">
        <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest pl-1 mb-4">Suggested for you</h3>
        
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="animate-spin text-zinc-200" size={24} />
          </div>
        ) : (
          <div className="space-y-3">
            {users.map((u) => (
              <div key={u.uid} className="bg-white p-3 rounded-2xl border border-zinc-50 flex items-center justify-between">
                <div 
                  onClick={() => onNavigateToProfile(u.uid)}
                  className="flex items-center space-x-3 cursor-pointer group"
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-100 italic active:scale-95 transition-transform">
                    {u.photoURL ? (
                      <img src={u.photoURL} alt={u.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-200 text-xs font-bold">
                        {u.displayName[0]}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center space-x-1">
                      <div className="text-sm font-bold group-hover:underline">{u.displayName}</div>
                      {u.isVerified && (
                        <CheckCircle2 size={12} className="text-blue-500" />
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 line-clamp-1 max-w-[150px]">{u.bio || 'New Creator'}</div>
                  </div>
                </div>
                
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleFollowToggle(u.uid)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    followingMap[u.uid] 
                    ? 'bg-zinc-100 text-zinc-600' 
                    : 'bg-black text-white shadow-lg shadow-zinc-100'
                  }`}
                >
                  {followingMap[u.uid] ? (
                    <div className="flex items-center space-x-1">
                        <UserCheck size={14} />
                        <span>Following</span>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1">
                        <UserPlus size={14} />
                        <span>Follow</span>
                    </div>
                  )}
                </motion.button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
