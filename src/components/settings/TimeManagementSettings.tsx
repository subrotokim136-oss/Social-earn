import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Clock, Bell } from 'lucide-react';
import { db } from '../../lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';

interface TimeManagementSettingsProps {
  onBack: () => void;
}

export const TimeManagementSettings: React.FC<TimeManagementSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [dailyLimit, setDailyLimit] = useState(30);
  const [reminders, setReminders] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchSettings = async () => {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        const settings = data.settings || {};
        setDailyLimit(settings.dailyLimitMinutes ?? 30);
        setReminders(settings.remindersEnabled ?? true);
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
        'settings.dailyLimitMinutes': updates.dailyLimit ?? dailyLimit,
        'settings.remindersEnabled': updates.reminders ?? reminders
      });
    } catch (error) {
      console.error("Error updating settings:", error);
    }
  };

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Time management</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-8">
        <div className="mb-10 text-center">
            <div className="w-16 h-16 bg-indigo-50 text-indigo-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Clock size={32} />
            </div>
            <h2 className="text-xl font-bold mb-2">Your time is valuable</h2>
            <p className="text-zinc-400 text-sm">Optimize your workflow and set healthy boundaries.</p>
        </div>

        <div className="space-y-6">
            <div className="p-5 bg-zinc-50 rounded-2xl border border-zinc-100 italic">
                <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-bold uppercase tracking-widest text-zinc-400">Daily Limit</span>
                    <span className="text-lg font-black text-indigo-500">{dailyLimit}m</span>
                </div>
                <input 
                    type="range"
                    min="5"
                    max="120"
                    step="5"
                    value={dailyLimit}
                    onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setDailyLimit(val);
                        updateSettings({ dailyLimit: val });
                    }}
                    className="w-full h-1.5 bg-zinc-200 rounded-full appearance-none cursor-pointer accent-indigo-500"
                />
            </div>

            <button 
                onClick={() => {
                    const newVal = !reminders;
                    setReminders(newVal);
                    updateSettings({ reminders: newVal });
                }}
                className="w-full p-5 bg-white border border-zinc-100 rounded-2xl flex items-center justify-between hover:bg-zinc-50 transition-colors"
            >
                <div className="flex items-center space-x-4">
                    <div className="p-2 bg-indigo-50 text-indigo-500 rounded-xl">
                        <Bell size={20} />
                    </div>
                    <div className="text-left">
                        <p className="text-[15px] font-bold">Take a break reminders</p>
                        <p className="text-[12px] text-zinc-400 italic">Get notified when you reach your limit</p>
                    </div>
                </div>
                <div className={`w-10 h-5 rounded-full relative transition-colors ${reminders ? 'bg-indigo-500' : 'bg-zinc-200'}`}>
                    <motion.div 
                        animate={{ x: reminders ? 22 : 2 }}
                        className="w-4 h-4 bg-white rounded-full absolute top-0.5 shadow-sm"
                    />
                </div>
            </button>
        </div>
      </div>
    </div>
  );
};
