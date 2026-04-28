import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { IndianRupee, Trophy, BarChart3, CheckCircle2, AlertCircle, X, ArrowRight, Wallet, ExternalLink, Gift, PlayCircle, Instagram, Send } from 'lucide-react';
import { db } from '../lib/firebase';
import { doc, updateDoc, increment } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';

interface MonetizationViewProps {
  followers: number;
  reelViews: number;
  isApproved?: boolean;
  onApply: () => Promise<void>;
  onClose: () => void;
  balance?: number;
}

export const MonetizationView: React.FC<MonetizationViewProps> = ({ followers, reelViews, isApproved, onApply, onClose, balance = 0 }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'tasks' | 'creator' | 'withdraw'>('tasks');
  const [completingTask, setCompletingTask] = useState<string | null>(null);

  const FOLLOWER_THRESHOLD = 1000;
  const VIEW_THRESHOLD = 10000;

  const isFollowersEligible = followers >= FOLLOWER_THRESHOLD;
  const isViewsEligible = reelViews >= VIEW_THRESHOLD;
  const isEligible = (isFollowersEligible && isViewsEligible) || isApproved;

  const followerProgress = Math.min((followers / FOLLOWER_THRESHOLD) * 100, 100);
  const viewProgress = Math.min((reelViews / VIEW_THRESHOLD) * 100, 100);

  const handleCompleteTask = async (taskId: string, amount: number) => {
    if (!user) return;
    setCompletingTask(taskId);
    
    // Simulate task processing
    setTimeout(async () => {
      try {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
          balance: increment(amount)
        });
        setCompletingTask(null);
      } catch (error) {
        console.error("Task update failed:", error);
        setCompletingTask(null);
      }
    }, 1500);
  };

  const tasks = [
    { id: 't1', title: 'Watch & Like Reel', reward: 10, icon: <PlayCircle size={18} />, color: 'bg-blue-500', link: '#' },
    { id: 't2', title: 'Follow on Instagram', reward: 15, icon: <Instagram size={18} />, color: 'bg-pink-500', link: '#' },
    { id: 't3', title: 'Share AI Post', reward: 5, icon: <Send size={18} />, color: 'bg-green-500', link: '#' },
    { id: 't4', title: 'Daily Login Bonus', reward: 2, icon: <Gift size={18} />, color: 'bg-orange-500', link: '#' },
  ];

  return (
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-md"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[32px] overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-6 pb-2">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-green-400 rounded-xl flex items-center justify-center text-black shadow-lg shadow-green-100 italic font-black">
                  ₹
              </div>
              <div>
                  <h2 className="text-xl font-black tracking-tight">SocialEarn</h2>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Earning Dashboard</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 bg-zinc-50 rounded-full text-zinc-400 hover:text-black transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Balance Card */}
          <div className="bg-zinc-900 rounded-[28px] p-6 text-white relative overflow-hidden group mb-6">
            <div className="absolute top-0 right-0 w-32 h-32 bg-green-400/20 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-110 transition-transform" />
            <div className="relative z-10">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-1">Your Total Balance</p>
              <div className="flex items-baseline space-x-2">
                <span className="text-3xl font-black text-green-400">₹{balance.toLocaleString('en-IN')}</span>
                <span className="text-xs font-bold text-zinc-500">Available to withdraw</span>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex p-1 bg-zinc-100 rounded-2xl mb-2">
            <button 
              onClick={() => setActiveTab('tasks')}
              className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${activeTab === 'tasks' ? 'bg-white text-black shadow-sm' : 'text-zinc-400'}`}
            >
              Tasks
            </button>
            <button 
              onClick={() => setActiveTab('creator')}
              className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${activeTab === 'creator' ? 'bg-white text-black shadow-sm' : 'text-zinc-400'}`}
            >
              Creator
            </button>
            <button 
              onClick={() => setActiveTab('withdraw')}
              className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${activeTab === 'withdraw' ? 'bg-white text-black shadow-sm' : 'text-zinc-400'}`}
            >
              Wallet
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-8 space-y-6">
          <AnimatePresence mode="wait">
            {activeTab === 'tasks' && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">Daily Tasks</h4>
                  <span className="text-[10px] font-bold text-green-500 uppercase">Resets in 12h</span>
                </div>
                
                {tasks.map((task) => (
                  <div key={task.id} className="p-4 bg-zinc-50 rounded-2xl flex items-center justify-between border border-zinc-100 hover:border-zinc-200 transition-all group">
                    <div className="flex items-center space-x-4">
                      <div className={`w-10 h-10 ${task.color} rounded-xl flex items-center justify-center text-white shadow-sm`}>
                        {task.icon}
                      </div>
                      <div>
                        <h5 className="text-sm font-bold">{task.title}</h5>
                        <div className="flex items-center space-x-1 text-green-600">
                          <IndianRupee size={10} />
                          <span className="text-xs font-black">+{task.reward}</span>
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={() => handleCompleteTask(task.id, task.reward)}
                      disabled={completingTask !== null}
                      className="px-4 py-2 bg-black text-white text-[10px] font-black uppercase tracking-widest rounded-lg shadow-lg shadow-zinc-100 active:scale-95 transition-all disabled:opacity-50"
                    >
                      {completingTask === task.id ? 'Processing...' : 'Start'}
                    </button>
                  </div>
                ))}

                <div className="p-6 bg-green-50 rounded-3xl border border-green-100">
                  <div className="flex items-center space-x-3 mb-2">
                    <Trophy size={20} className="text-green-600" />
                    <h5 className="font-bold">Pro Tip</h5>
                  </div>
                  <p className="text-xs text-green-700 leading-relaxed font-medium">
                    Verified creators earn 2x more rewards on every social task. Apply for the Creator Program to boost your earnings.
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === 'creator' && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-6 pt-2"
              >
                {/* Status Card */}
                <div className={`p-5 rounded-3xl border-2 ${isEligible ? 'border-green-100 bg-green-50/30' : 'border-zinc-50 bg-zinc-50/50'} transition-colors`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Current Status</span>
                    {isEligible ? (
                      <div className="flex items-center space-x-1 text-green-600">
                        <CheckCircle2 size={14} />
                        <span className="text-xs font-bold">Eligible</span>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-1 text-orange-500">
                        <AlertCircle size={14} />
                        <span className="text-xs font-bold">Ineligible</span>
                      </div>
                    )}
                  </div>
                  <h3 className="text-lg font-bold">
                    {isEligible ? 'Congratulations! You are ready to earn.' : 'Grow your audience to start earning.'}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                    SocialEarn pays ₹100-200 per 1k views to verified creators who meet our quality guidelines.
                  </p>
                </div>

                {/* Eligibility Requirements */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">Requirements</h4>
                    <BarChart3 size={16} className="text-zinc-300" />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-end">
                      <span className="text-sm font-bold">1,000 Followers</span>
                      <span className="text-xs font-bold text-zinc-400">{followers.toLocaleString()} / 1,000</span>
                    </div>
                    <div className="h-3 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${followerProgress}%` }}
                        className={`h-full rounded-full ${isFollowersEligible ? 'bg-green-500' : 'bg-black'}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-end">
                      <span className="text-sm font-bold">10,000 Reel Views</span>
                      <span className="text-xs font-bold text-zinc-400">{reelViews.toLocaleString()} / 10,000</span>
                    </div>
                    <div className="h-3 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${viewProgress}%` }}
                        className={`h-full rounded-full ${isViewsEligible ? 'bg-green-500' : 'bg-black'}`}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    disabled={!isEligible || isApproved}
                    onClick={() => onApply()}
                    className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center space-x-2 transition-all ${
                      isApproved 
                      ? 'bg-green-100 text-green-600 cursor-default'
                      : isEligible 
                        ? 'bg-black text-white shadow-xl shadow-zinc-200' 
                        : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                    }`}
                  >
                    {isApproved ? (
                      <>
                        <CheckCircle2 size={18} />
                        <span>Monetized • Account Active</span>
                      </>
                    ) : isEligible ? (
                      <>
                        <Trophy size={18} className="text-yellow-400" />
                        <span>Apply for Monetization</span>
                      </>
                    ) : (
                      <span>Locked • Keep Creating</span>
                    )}
                  </motion.button>
                </div>
              </motion.div>
            )}

            {activeTab === 'withdraw' && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-6 pt-2"
              >
                <div className="p-6 bg-zinc-50 rounded-3xl border border-zinc-100 space-y-4">
                  <div className="flex items-center space-x-3 text-zinc-900">
                    <Wallet size={24} className="text-green-500" />
                    <h4 className="font-bold">Withdraw Methods</h4>
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">UPI ID (Indian Users)</p>
                      <input 
                        type="text" 
                        placeholder="example@upi" 
                        className="w-full p-4 bg-white border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-green-400/20 transition-all font-medium"
                      />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">PayPal Email (Global)</p>
                      <input 
                        type="email" 
                        placeholder="user@example.com" 
                        className="w-full p-4 bg-white border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-green-400/20 transition-all font-medium"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <p className="text-[10px] font-bold text-center text-zinc-400 mb-4">Minimum withdrawal amount is ₹2,000</p>
                    <button 
                      disabled={balance < 2000}
                      className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl transition-all ${balance >= 2000 ? 'bg-green-400 text-black shadow-green-100' : 'bg-zinc-100 text-zinc-300 cursor-not-allowed'}`}
                      onClick={() => alert("Withdrawal request sent! It will be verified within 24 hours.")}
                    >
                      Submit Request
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-center space-x-2 text-[10px] font-bold text-zinc-300 uppercase tracking-widest">
                  <AlertCircle size={12} />
                  <span>Payments processed every Monday</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-6 sm:hidden" />
      </motion.div>
    </div>
  );
};
