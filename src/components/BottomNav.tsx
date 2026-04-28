import React from 'react';
import { Home, Search, PlusSquare, MessageSquare, User, Clapperboard } from 'lucide-react';
import { motion } from 'motion/react';

interface BottomNavProps {
  currentTab: string;
  setTab: (tab: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, setTab }) => {
  const tabs = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'search', icon: Search, label: 'Search' },
    { id: 'reels', icon: Clapperboard, label: 'Reels' },
    { id: 'messages', icon: MessageSquare, label: 'Inbox' },
    { id: 'profile', icon: User, label: 'Profile' },
  ];

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md h-[65px] bg-white border-t border-[#F4F4F5] flex items-center justify-around pb-2 z-50">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = currentTab === tab.id;
        
        if (tab.id === 'create') {
          return (
            <motion.button
              key={tab.id}
              whileTap={{ scale: 0.9 }}
              onClick={() => setTab(tab.id)}
              className="w-10 h-10 bg-black text-white rounded-[12px] flex items-center justify-center font-bold text-2xl"
            >
              +
            </motion.button>
          );
        }

        return (
          <motion.button
            key={tab.id}
            whileTap={{ scale: 0.9 }}
            onClick={() => setTab(tab.id)}
            className="flex flex-col items-center justify-center w-full h-full relative"
          >
            <Icon 
              size={24} 
              strokeWidth={isActive ? 2.5 : 2} 
              className={isActive ? 'text-black' : 'text-[#71717A]'} 
            />
            {isActive && (
              <motion.div 
                layoutId="nav-indicator"
                className="absolute bottom-1 w-1 h-1 bg-black rounded-full"
              />
            )}
          </motion.button>
        );
      })}
    </nav>
  );
};
