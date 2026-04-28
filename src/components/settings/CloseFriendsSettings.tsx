import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Search, UserCircle2, CheckCircle2, Loader2, Star, Check } from 'lucide-react';
import { db } from '../../lib/firebase';
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { auth } from '../../lib/firebase';

interface CloseFriendsSettingsProps {
  onBack: () => void;
}

interface UserSummary {
  uid: string;
  displayName: string;
  photoURL: string;
  isVerified?: boolean;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const CloseFriendsSettings: React.FC<CloseFriendsSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [following, setFollowing] = useState<UserSummary[]>([]);
  const [closeFriends, setCloseFriends] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;
      setLoading(true);
      try {
        // Fetch current close friends
        const userSnap = await getDoc(doc(db, 'users', user.uid));
        if (userSnap.exists()) {
          setCloseFriends(userSnap.data().closeFriends || []);
        }

        // Fetch following list
        const q = query(collection(db, 'follows'), where('followerId', '==', user.uid));
        const followSnap = await getDocs(q);
        const followedIds = followSnap.docs.map(doc => doc.data().followedId);

        const usersData: UserSummary[] = [];
        for (const id of followedIds) {
          const uSnap = await getDoc(doc(db, 'users', id));
          if (uSnap.exists()) {
              const data = uSnap.data();
              usersData.push({
                  uid: id,
                  displayName: data.displayName || 'Creator',
                  photoURL: data.photoURL || '',
                  isVerified: data.isVerified
              });
          }
        }
        setFollowing(usersData);
      } catch (error) {
        console.error("Error fetching close friends data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  const toggleCloseFriend = (uid: string) => {
    setCloseFriends(prev => 
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        closeFriends: closeFriends
      });
      alert("Close Friends list updated!");
      onBack();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const filteredFollowing = following.filter(f => 
    f.displayName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center">
            <button onClick={onBack} className="p-2 -ml-2">
                <ChevronLeft size={28} />
            </button>
            <h1 className="text-lg font-bold ml-4">Close Friends</h1>
        </div>
        <button 
            onClick={handleSave}
            disabled={saving}
            className="text-blue-500 font-bold text-sm px-2 disabled:opacity-50"
        >
            {saving ? <Loader2 className="animate-spin" size={18} /> : 'Done'}
        </button>
      </header>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="p-6 space-y-4">
            <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-16 h-16 bg-green-50 text-green-500 rounded-[24px] flex items-center justify-center">
                    <Star size={32} fill="currentColor" />
                </div>
                <h2 className="text-xl font-bold">Choose your close friends</h2>
                <p className="text-zinc-400 text-[13px] leading-relaxed max-w-[280px]">
                    We don't send notifications when you edit your Close Friends list.
                </p>
            </div>

            <div className="relative">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300" />
                <input 
                    type="text" 
                    placeholder="Search people"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-11 pl-11 pr-4 bg-zinc-50 border-none rounded-xl text-[14px] focus:outline-none placeholder:text-zinc-300 font-medium"
                />
            </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6">
            {loading ? (
                <div className="flex justify-center py-20">
                    <Loader2 className="animate-spin text-zinc-100" size={32} />
                </div>
            ) : filteredFollowing.length > 0 ? (
                <div className="space-y-5 pb-10">
                    {filteredFollowing.map((u) => (
                        <div key={u.uid} className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-50 border border-zinc-100">
                                    {u.photoURL ? (
                                        <img src={u.photoURL} alt={u.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-zinc-200">
                                            <UserCircle2 size={24} />
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <div className="flex items-center space-x-1">
                                        <span className="text-[14px] font-bold">{u.displayName}</span>
                                        {u.isVerified && <CheckCircle2 size={12} className="text-blue-500" />}
                                    </div>
                                    <p className="text-[11px] text-zinc-400 font-medium">New Creator</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => toggleCloseFriend(u.uid)}
                                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                                    closeFriends.includes(u.uid) 
                                    ? 'bg-green-500 border-green-500 text-white' 
                                    : 'border-zinc-200'
                                }`}
                            >
                                {closeFriends.includes(u.uid) && <Check size={14} strokeWidth={4} />}
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="py-20 text-center space-y-4">
                    <div className="w-14 h-14 bg-zinc-50 rounded-full flex items-center justify-center mx-auto text-zinc-200">
                        <Search size={28} />
                    </div>
                    <p className="text-sm text-zinc-400 font-medium">No results found</p>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};
