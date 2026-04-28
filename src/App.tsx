import { useEffect, useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { ProfileView } from './components/ProfileView';
import { DiscoveryView } from './components/DiscoveryView';
import { FeedView } from './components/FeedView';
import { CreatePostView } from './components/CreatePostView';
import { MessageView } from './components/MessageView';
import { ReelView } from './components/ReelView';
import { ReelsFeedView } from './components/ReelsFeedView';
import { QuickActionMenu } from './components/QuickActionMenu';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from './context/AuthContext';
import { loginWithGoogle } from './lib/firebase';

import { PWAInstallBanner } from './components/PWAInstallBanner';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const { user, loading } = useAuth();
  const [profileUserId, setProfileUserId] = useState<string | undefined>(undefined);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const initAI = async () => {
      if (user) {
        // Run AI influencer setup conditionally to avoid heavy background tasks on every mount
        const { initializeAIInfluencers, sendWelcomeMessage, generateAIStories } = await import('./lib/aiInfluencers');
        
        try {
          // These are relatively fast if already initialized
          await initializeAIInfluencers();
          await sendWelcomeMessage(user.uid, user.displayName || 'Creator');
          
          // generateAIStories is slow, we trigger it but don't strictly await it for the UI to be responsive
          generateAIStories().catch(err => console.error("Story gen failed:", err));
        } catch (error) {
          console.error("AI Init failed:", error);
        }
      }
    };
    initAI();
  }, [user?.uid]); // Use uid strictly to avoid re-running on user object changes if any

  const [feedType, setFeedType] = useState<'forYou' | 'following'>('forYou');

  const navigateToProfile = (userId: string) => {
    setProfileUserId(userId);
    setActiveTab('profile');
  };

  const handleTabChange = (tab: string) => {
    if (tab === 'profile') {
      setProfileUserId(undefined); // Clear viewed user to show own profile
    }
    setActiveTab(tab);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div className="pb-24">
            <FeedView 
              type={feedType} 
              onNavigateToProfile={navigateToProfile} 
              onNavigateToReels={() => setActiveTab('reels')}
            />
          </div>
        );
      case 'search':
        return <DiscoveryView onNavigateToProfile={navigateToProfile} />;
      case 'create':
        return <CreatePostView />;
      case 'messages':
        return <MessageView />;
      case 'reels':
        return <ReelsFeedView onNavigateToProfile={navigateToProfile} />;
      case 'create_reel':
        return <ReelView />;
      case 'profile':
        return <ProfileView userId={profileUserId} onNavigateToProfile={navigateToProfile} />;
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="animate-spin text-zinc-300" size={32} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white max-w-md mx-auto flex flex-col items-center justify-center px-6 text-center">
        <div className="w-24 h-24 bg-gradient-to-tr from-zinc-900 to-zinc-700 rounded-[32px] flex items-center justify-center text-white shadow-2xl shadow-zinc-200 mb-8">
          <Sparkles size={48} strokeWidth={1.5} />
        </div>
        <h1 className="text-3xl font-black italic uppercase tracking-[0.2em] text-zinc-900 mb-2">
          Social<span className="text-zinc-400">Earn</span>
        </h1>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300 mb-12">
          Creator Economy
        </p>
        
        <div className="space-y-4 w-full">
          <h2 className="text-xl font-bold">Start Your Journey</h2>
          <p className="text-sm text-zinc-500 mb-8 max-w-[280px] mx-auto">
            The world's first AI-powered creator economy platform. Reach 10k views to start earning.
          </p>
          
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => loginWithGoogle()}
            className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold shadow-xl shadow-zinc-200 flex items-center justify-center space-x-3"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5 bg-white rounded p-0.5" />
            <span>Continue with Google</span>
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto relative shadow-2xl">
      <AnimatePresence>
        {showSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="fixed inset-0 z-[500] bg-white max-w-md mx-auto flex flex-col items-center justify-between py-24"
          >
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.8, ease: "easeOut" }}
              className="flex-1 flex flex-col items-center justify-center space-y-6"
            >
              <div className="w-24 h-24 bg-gradient-to-tr from-zinc-900 to-zinc-700 rounded-[32px] flex items-center justify-center text-white shadow-2xl shadow-zinc-200">
                <Sparkles size={48} strokeWidth={1.5} />
              </div>
              <div className="text-center">
                <h1 className="text-3xl font-black italic uppercase tracking-[0.2em] text-zinc-900">
                  Social<span className="text-zinc-400">Earn</span>
                </h1>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300 mt-2">
                  Creator Economy
                </p>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1, duration: 0.8 }}
              className="space-y-2 text-center"
            >
              <p className="text-[10px] font-black text-zinc-300 uppercase tracking-widest">Powered by</p>
              <div className="flex items-center space-x-2 text-zinc-400">
                <span className="text-xs font-black italic tracking-wider">CREATOR STUDIO</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="sticky top-0 z-50 bg-white">
        <PWAInstallBanner />
        <Header onNavigateToProfile={navigateToProfile} />
        {activeTab === 'home' && (
          <div className="flex items-center justify-center space-x-8 h-12 bg-white border-b border-zinc-50">
            <button 
              onClick={() => setFeedType('forYou')}
              className={`text-sm font-bold h-full border-b-2 transition-colors ${feedType === 'forYou' ? 'text-black border-black' : 'text-zinc-400 border-transparent'}`}
            >
              For You
            </button>
            <button 
              onClick={() => setFeedType('following')}
              className={`text-sm font-bold h-full border-b-2 transition-colors ${feedType === 'following' ? 'text-black border-black' : 'text-zinc-400 border-transparent'}`}
            >
              Following
            </button>
          </div>
        )}
      </div>
      
      <main className="pb-16 min-h-screen">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab + (profileUserId || '')}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </main>

      <BottomNav 
        currentTab={activeTab === 'create_reel' ? 'reels' : activeTab} 
        setTab={handleTabChange} 
      />
      
      <QuickActionMenu 
        onAction={(action) => {
          if (action === 'post') setActiveTab('create');
          if (action === 'reel') setActiveTab('create_reel');
          if (action === 'message') setActiveTab('messages');
        }} 
      />
    </div>
  );
}
