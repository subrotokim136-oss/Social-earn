import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, BadgeCheck, CheckCircle2, Circle } from 'lucide-react';
import { db } from '../../lib/firebase';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';

interface MonetizationStatusSettingsProps {
  onBack: () => void;
}

const RequirementItem = ({ label, current, target, completed }: { label: string, current: string, target: string, completed: boolean }) => (
    <div className="p-5 bg-white border border-zinc-100 rounded-3xl mb-4 relative overflow-hidden group">
        {completed && (
            <motion.div 
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                className="absolute top-0 left-0 bg-green-500/5 h-full z-0"
            />
        )}
        <div className="relative z-10 flex items-center justify-between">
            <div>
                <p className="text-[10px] font-black text-zinc-400 border border-zinc-100 rounded-full px-2 py-0.5 inline-block mb-2 uppercase tracking-widest leading-none">Requirement</p>
                <h4 className="text-[17px] font-black italic">{label}</h4>
                <p className="text-sm text-zinc-500 group-hover:text-indigo-500 transition-colors">
                    <span className="font-bold">{current}</span> of {target} achieved
                </p>
            </div>
            <div className={completed ? "text-green-500" : "text-zinc-200"}>
                {completed ? <CheckCircle2 size={32} strokeWidth={2.5} /> : <Circle size={32} strokeWidth={2.5} />}
            </div>
        </div>
        
        {!completed && (
            <div className="mt-4 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${(parseInt(current.replace(/,/g, '')) / parseInt(target.replace(/,/g, ''))) * 100}%` }}
                    className="h-full bg-indigo-500 rounded-full"
                />
            </div>
        )}
    </div>
);

export const MonetizationStatusSettings: React.FC<MonetizationStatusSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setProfile(docSnap.data());
      }
    });

    return () => unsubscribe();
  }, [user]);

  const followers = profile?.followersCount ?? 0;
  const views = profile?.reelViews ?? 0;

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 shrink-0">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Earnings Status</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-8 pb-10">
        <div className="text-center mb-10">
            <div className="w-20 h-20 bg-indigo-50 text-indigo-500 rounded-[32px] flex items-center justify-center mx-auto mb-4 relative">
                <BadgeCheck size={40} strokeWidth={1.5} />
                {profile?.isApprovedForMonetization && (
                    <motion.div 
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute -top-1 -right-1 bg-green-500 text-white p-1 rounded-full border-2 border-white"
                    >
                        <CheckCircle2 size={16} />
                    </motion.div>
                )}
            </div>
            <h2 className="text-2xl font-black italic tracking-tight">Monetization</h2>
            <p className="text-sm text-zinc-400 mt-2 max-w-[240px] mx-auto italic font-medium leading-relaxed">
                Connect your talent with rewards. Meet the criteria below to start earning from your Reels.
            </p>
        </div>

        <RequirementItem 
            label="Build Your Audience" 
            current={followers.toLocaleString()} 
            target="1,000" 
            completed={followers >= 1000} 
        />
        <RequirementItem 
            label="Viral Performance" 
            current={views.toLocaleString()} 
            target="10,000" 
            completed={views >= 10000} 
        />

        <div className="mt-10 p-6 bg-zinc-50 rounded-[40px] border border-zinc-100 border-dashed text-center">
            <p className="text-[10px] font-black text-zinc-300 uppercase tracking-[0.2em] mb-2 leading-none">Status</p>
            <h3 className={`text-xl font-black italic ${profile?.isApprovedForMonetization ? 'text-green-500' : 'text-zinc-400'}`}>
                {profile?.isApprovedForMonetization ? 'FULLY ELIGIBLE' : 'NOT ELIGIBLE YET'}
            </h3>
            <p className={`mt-2 text-xs font-bold leading-relaxed px-4 ${profile?.isApprovedForMonetization ? 'text-green-600/60' : 'text-zinc-400/60'}`}>
                {profile?.isApprovedForMonetization 
                    ? "Congratulations! You've unlocked the full potential of your content. Ad revenue will be shared on your next payout."
                    : "Keep creating high-quality vertical content to reach more accounts and unlock payouts."}
            </p>
        </div>
      </div>
    </div>
  );
};
