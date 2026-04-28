import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Activity, 
  Bell, 
  BarChart3, 
  BadgeCheck, 
  LayoutGrid, 
  Lock, 
  Star, 
  Ban,
  Wallet,
  Gift
} from 'lucide-react';
import { NotificationsSettings } from './settings/NotificationsSettings';
import { TimeManagementSettings } from './settings/TimeManagementSettings';
import { InsightsSettings } from './settings/InsightsSettings';
import { MonetizationStatusSettings } from './settings/MonetizationStatusSettings';
import { BlockedSettings } from './settings/BlockedSettings';
import { ArchiveSettings } from './settings/ArchiveSettings';
import { YourActivitySettings } from './settings/YourActivitySettings';
import { CloseFriendsSettings } from './settings/CloseFriendsSettings';
import { AccountToolsSettings } from './settings/AccountToolsSettings';
import { db } from '../lib/firebase';
import { doc, getDoc, updateDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';

interface SettingsViewProps {
  onBack: () => void;
  isMonetized?: boolean;
  onOpenMonetization: () => void;
}

type SubPage = 'main' | 'notifications' | 'time' | 'insights' | 'monetization' | 'blocked' | 'archive' | 'activity' | 'tools' | 'privacy' | 'friends';

interface SettingRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onClick?: () => void;
  iconBgColor?: string;
}

const SettingRow: React.FC<SettingRowProps> = ({ icon, title, subtitle, onClick, iconBgColor = "bg-transparent" }) => (
  <motion.button
    whileTap={{ backgroundColor: "#f4f4f5" }}
    onClick={onClick}
    className="w-full px-5 py-3.5 flex items-center justify-between group"
  >
    <div className="flex items-center space-x-4">
      <div className={`p-1 ${iconBgColor} rounded-md text-zinc-900`}>
        {icon}
      </div>
      <span className="text-[15px] font-medium text-zinc-900">{title}</span>
    </div>
    <div className="flex items-center space-x-2 text-zinc-400">
      {subtitle && <span className="text-[14px]">{subtitle}</span>}
      <ChevronRight size={18} strokeWidth={1.5} />
    </div>
  </motion.button>
);

const SectionDivider = () => <div className="h-[0.5px] bg-zinc-100 mx-5 my-1" />;

const SectionTitle = ({ title }: { title: string }) => (
  <div className="px-5 pt-6 pb-2">
    <h3 className="text-[14px] font-bold text-zinc-400 uppercase tracking-wider">{title}</h3>
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({ onBack, isMonetized, onOpenMonetization }) => {
  const { user } = useAuth();
  const [currentSubPage, setCurrentSubPage] = useState<SubPage>('main');
  const [blockedCount, setBlockedCount] = useState(0);
  const [isPrivate, setIsPrivate] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Fetch blocked count
    const q = query(collection(db, 'blocks'), where('blockerId', '==', user.uid));
    const unsubBlocks = onSnapshot(q, (snap) => setBlockedCount(snap.size));

    // Fetch privacy status
    const unsubUser = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        setIsPrivate(snap.data().settings?.isAccountPrivate ?? false);
      }
    });

    return () => {
      unsubBlocks();
      unsubUser();
    };
  }, [user]);

  const toggleAccountPrivacy = async () => {
    if (!user) return;
    const newVal = !isPrivate;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        'settings.isAccountPrivate': newVal
      });
    } catch (error) {
      console.error("Error updating privacy:", error);
    }
  };

  const renderContent = () => {
    switch (currentSubPage) {
      case 'notifications':
        return <NotificationsSettings onBack={() => setCurrentSubPage('main')} />;
      case 'time':
        return <TimeManagementSettings onBack={() => setCurrentSubPage('main')} />;
      case 'insights':
        return <InsightsSettings onBack={() => setCurrentSubPage('main')} />;
      case 'monetization':
        return <MonetizationStatusSettings onBack={() => setCurrentSubPage('main')} />;
      case 'blocked':
        return <BlockedSettings onBack={() => setCurrentSubPage('main')} />;
      case 'archive':
        return <ArchiveSettings onBack={() => setCurrentSubPage('main')} />;
      case 'activity':
        return <YourActivitySettings onBack={() => setCurrentSubPage('main')} />;
      case 'friends':
        return <CloseFriendsSettings onBack={() => setCurrentSubPage('main')} />;
      case 'tools':
        return <AccountToolsSettings onBack={() => setCurrentSubPage('main')} />;
      default:
        return (
          <div className="flex-1 overflow-y-auto pb-10">
            {/* Section 1: Your Activity */}
            <SectionTitle title="Your activity" />
            <div className="space-y-0.5">
              <SettingRow 
                icon={<Clock size={22} />} 
                title="Archive" 
                onClick={() => setCurrentSubPage('archive')}
              />
              <SectionDivider />
              <SettingRow 
                icon={<Activity size={22} />} 
                title="Your activity" 
                onClick={() => setCurrentSubPage('activity')}
              />
              <SectionDivider />
              <SettingRow 
                icon={<Bell size={22} />} 
                title="Notifications" 
                onClick={() => setCurrentSubPage('notifications')}
              />
              <SectionDivider />
              <SettingRow 
                icon={<Clock size={22} />} 
                title="Time management" 
                onClick={() => setCurrentSubPage('time')}
              />
            </div>

            {/* Section 2: For Professionals */}
            <SectionTitle title="For professionals" />
            <div className="space-y-0.5">
              <SettingRow 
                icon={<Wallet size={22} className="text-green-500" />} 
                title="Wallet & Earnings" 
                onClick={onOpenMonetization}
              />
              <SectionDivider />
              <SettingRow 
                icon={<Gift size={22} className="text-orange-500" />} 
                title="Daily Earning Tasks" 
                onClick={onOpenMonetization}
              />
              <SectionDivider />
              <SettingRow 
                icon={<BarChart3 size={22} />} 
                title="Insights" 
                onClick={() => setCurrentSubPage('insights')}
              />
              <SectionDivider />
              <SettingRow 
                icon={<BadgeCheck size={22} />} 
                title="Monetization Status" 
                subtitle={isMonetized ? "Eligible" : "Apply"}
                onClick={() => setCurrentSubPage('monetization')}
              />
              <SectionDivider />
              <SettingRow 
                icon={<LayoutGrid size={22} />} 
                title="Account type and tools" 
                onClick={() => setCurrentSubPage('tools')}
              />
            </div>

            {/* Section 3: Who can see your content */}
            <SectionTitle title="Who can see your content" />
            <div className="space-y-0.5">
              <SettingRow 
                icon={<Lock size={22} />} 
                title="Account privacy" 
                subtitle={isPrivate ? "Private" : "Public"} 
                onClick={toggleAccountPrivacy}
              />
              <SectionDivider />
              <SettingRow 
                icon={<Star size={22} />} 
                title="Close Friends" 
                onClick={() => setCurrentSubPage('friends')}
              />
              <SectionDivider />
              <SettingRow 
                icon={<Ban size={22} />} 
                title="Blocked" 
                subtitle={blockedCount.toString()} 
                onClick={() => setCurrentSubPage('blocked')}
              />
            </div>

            {/* Footer info/logout could go here as well */}
            <div className="mt-10 px-5">
              <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100 italic text-[11px] text-zinc-400 font-bold uppercase tracking-widest text-center">
                SocialEarn Settings v1.0
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 bg-white z-[150] flex flex-col font-sans"
    >
      {/* Header (only shown on main list) */}
      <AnimatePresence mode="wait">
        {currentSubPage === 'main' && (
          <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 sticky top-0 bg-white z-10 shrink-0">
            <motion.button 
              whileTap={{ scale: 0.9 }}
              onClick={onBack}
              className="p-2 -ml-2"
            >
              <ChevronLeft size={28} />
            </motion.button>
            <h1 className="text-lg font-bold ml-4">Settings and activity</h1>
          </header>
        )}
      </AnimatePresence>

      <div className="flex-1 relative flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSubPage}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

