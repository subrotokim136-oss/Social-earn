import React, { useState, useEffect } from 'react';
import { Heart, Send, X, User, MessageCircle, UserPlus, Wallet } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot, orderBy, limit, doc, updateDoc, writeBatch, getDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';

interface Notification {
  id: string;
  type: 'like' | 'comment' | 'follow';
  fromUserId: string;
  fromUserName: string;
  fromUserPhotoURL: string;
  toUserId: string;
  postId?: string;
  read: boolean;
  createdAt: any;
}

interface HeaderProps {
  onNavigateToProfile: (userId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onNavigateToProfile }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [balance, setBalance] = useState<number>(0);

  useEffect(() => {
    if (!user) return;

    // Listen to notifications
    const q = query(
      collection(db, 'notifications'),
      where('toUserId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const unsubscribeNotifications = onSnapshot(q, (snapshot) => {
      const fetchedNotifications: Notification[] = [];
      let count = 0;
      snapshot.forEach((doc) => {
        const data = doc.data() as Notification;
        fetchedNotifications.push({ ...data, id: doc.id });
        if (!data.read) count++;
      });
      setNotifications(fetchedNotifications);
      setUnreadCount(count);
    }, (error) => {
      console.error("Error fetching notifications:", error);
    });

    // Listen to user balance
    const userRef = doc(db, 'users', user.uid);
    const unsubscribeUser = onSnapshot(userRef, (doc) => {
      if (doc.exists()) {
        setBalance(doc.data().balance || 0);
      }
    });

    return () => {
      unsubscribeNotifications();
      unsubscribeUser();
    };
  }, [user]);

  const markAllAsRead = async () => {
    if (!user || unreadCount === 0) return;
    
    const unread = notifications.filter(n => !n.read);
    const batch = writeBatch(db);
    
    unread.forEach(n => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    
    try {
      await batch.commit();
    } catch (error) {
      console.error("Error marking as read:", error);
    }
  };

  const toggleNotifications = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      markAllAsRead();
    }
  };

  return (
    <header className="w-full h-[60px] bg-white border-b border-[#F4F4F5] flex items-center justify-between px-4 sm:px-5">
      <div className="flex items-center space-x-3">
        <h1 className="text-[20px] sm:text-[22px] font-[900] italic tracking-[-0.5px]">Social<span className="text-zinc-400">Earn</span></h1>
        <div className="flex items-center bg-zinc-900 text-white px-3 py-1 rounded-full space-x-1.5 shadow-lg shadow-zinc-200">
           <div className="w-4 h-4 bg-green-400 rounded-full flex items-center justify-center text-[10px] text-black font-black">₹</div>
           <span className="text-xs font-black tracking-tight">{balance.toLocaleString('en-IN')}</span>
        </div>
      </div>
      <div className="flex items-center space-x-4 sm:space-x-5">
        <div className="relative">
          <motion.button 
            whileTap={{ scale: 0.9 }}
            onClick={toggleNotifications}
            className="relative p-1"
            aria-label="Notifications"
          >
            <Heart 
              size={24} 
              strokeWidth={2} 
              className={unreadCount > 0 ? "fill-red-500 text-red-500" : "text-black"} 
            />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </motion.button>

          <AnimatePresence>
            {isOpen && (
              <>
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsOpen(false)}
                  className="fixed inset-0 z-40"
                />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-80 bg-white border border-zinc-100 rounded-2xl shadow-2xl z-50 overflow-hidden"
                >
                  <div className="p-4 border-b border-zinc-50 flex items-center justify-between bg-zinc-50/50">
                    <h3 className="font-bold text-sm uppercase tracking-widest text-zinc-400">Activity</h3>
                    <button onClick={() => setIsOpen(false)} className="text-zinc-400 hover:text-black">
                      <X size={18} />
                    </button>
                  </div>
                  
                  <div className="max-h-[70vh] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-12 flex flex-col items-center justify-center text-zinc-300">
                        <Heart size={40} className="mb-3 opacity-20" />
                        <p className="text-sm font-medium">No activity yet</p>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div 
                          key={n.id} 
                          onClick={() => {
                            onNavigateToProfile(n.fromUserId);
                            setIsOpen(false);
                          }}
                          className={`p-4 flex items-start space-x-3 hover:bg-zinc-50 transition-colors cursor-pointer ${!n.read ? 'bg-zinc-50/30' : ''}`}
                        >
                          <div className="w-10 h-10 rounded-full bg-zinc-100 flex-shrink-0 overflow-hidden border border-zinc-100">
                            {n.fromUserPhotoURL ? (
                              <img src={n.fromUserPhotoURL} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <User size={20} className="m-2.5 text-zinc-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm leading-tight">
                              <span className="font-bold">{n.fromUserName}</span>{' '}
                              <span className="text-zinc-600">
                                {n.type === 'like' && 'liked your post'}
                                {n.type === 'comment' && 'commented on your post'}
                                {n.type === 'follow' && 'started following you'}
                              </span>
                            </p>
                            <div className="flex items-center mt-1 space-x-2">
                              {n.type === 'like' && <Heart size={10} className="text-red-500 fill-red-500" />}
                              {n.type === 'comment' && <MessageCircle size={10} className="text-blue-500 fill-blue-500" />}
                              {n.type === 'follow' && <UserPlus size={10} className="text-green-500" />}
                              <span className="text-[10px] text-zinc-400 uppercase font-black">
                                {n.createdAt?.toDate ? 
                                  (() => {
                                    const date = n.createdAt.toDate();
                                    const diff = Date.now() - date.getTime();
                                    const mins = Math.floor(diff / 60000);
                                    const hours = Math.floor(mins / 60);
                                    const days = Math.floor(hours / 24);
                                    
                                    if (mins < 1) return 'just now';
                                    if (mins < 60) return `${mins}m`;
                                    if (hours < 24) return `${hours}h`;
                                    return `${days}d`;
                                  })() : 
                                  'some time ago'}
                              </span>
                            </div>
                          </div>
                          {!n.read && (
                            <div className="w-2 h-2 rounded-full bg-red-500 mt-2" />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        <motion.button 
          whileTap={{ scale: 0.9 }}
          aria-label="Direct Messages"
        >
          <Send size={24} strokeWidth={2} />
        </motion.button>
      </div>
    </header>
  );
};
