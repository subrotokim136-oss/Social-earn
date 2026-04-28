import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Camera, ImagePlus, MessageSquarePlus, X } from 'lucide-react';

interface QuickActionMenuProps {
  onAction: (action: 'post' | 'reel' | 'message') => void;
}

export const QuickActionMenu: React.FC<QuickActionMenuProps> = ({ onAction }) => {
  const [isOpen, setIsOpen] = useState(false);

  const actions = [
    { id: 'reel', icon: Camera, label: 'Create Reel', color: 'bg-indigo-500' },
    { id: 'post', icon: ImagePlus, label: 'New Post', color: 'bg-rose-500' },
    { id: 'message', icon: MessageSquarePlus, label: 'Direct Message', color: 'bg-emerald-500' },
  ];

  return (
    <div className="fixed bottom-24 right-6 z-[60] flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <div className="flex flex-col items-end space-y-3 mb-4">
            {actions.map((action, index) => (
              <motion.button
                key={action.id}
                initial={{ opacity: 0, scale: 0.5, y: 20 }}
                animate={{ 
                  opacity: 1, 
                  scale: 1, 
                  y: 0,
                  transition: { delay: index * 0.05 } 
                }}
                exit={{ 
                  opacity: 0, 
                  scale: 0.5, 
                  y: 10,
                  transition: { delay: (actions.length - 1 - index) * 0.05 }
                }}
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  onAction(action.id as any);
                  setIsOpen(false);
                }}
                className="flex items-center space-x-3 group"
              >
                <span className="bg-black/80 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                  {action.label}
                </span>
                <div className={`w-12 h-12 ${action.color} text-white rounded-2xl flex items-center justify-center shadow-xl shadow-black/10 border border-white/20`}>
                  <action.icon size={20} />
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </AnimatePresence>

      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-14 h-14 rounded-[22px] flex items-center justify-center shadow-2xl transition-all duration-300 ${
          isOpen ? 'bg-zinc-900 rotate-45' : 'bg-black'
        } text-white`}
      >
        <Plus size={28} strokeWidth={2.5} />
      </motion.button>

      {/* Backdrop when open */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-black/20 backdrop-blur-[2px] -z-10"
          />
        )}
      </AnimatePresence>
    </div>
  );
};
