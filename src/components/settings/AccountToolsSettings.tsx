import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, BarChart3, TrendingUp, Users, Play, BadgeCheck, Loader2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { doc, updateDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { auth } from '../../lib/firebase';

interface AccountToolsSettingsProps {
  onBack: () => void;
}

const ProfessionalDashboard = ({ onBack, totalReach }: { onBack: () => void, totalReach: number }) => {
    return (
        <div className="absolute inset-0 bg-white z-[60] flex flex-col font-sans">
            <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 shrink-0 transition-colors">
                <button onClick={onBack} className="p-2 -ml-2">
                    <ChevronLeft size={28} />
                </button>
                <h1 className="text-lg font-bold ml-4">Professional dashboard</h1>
            </header>
            
            <div className="flex-1 overflow-y-auto px-6 pt-10 pb-20">
                <div className="mb-10">
                    <h2 className="text-xl font-bold mb-2">Content reach</h2>
                    <p className="text-zinc-500 text-sm leading-relaxed">
                        You reached {totalReach.toLocaleString()} accounts in the last 30 days. {totalReach > 0 ? "You're growing! 🚀" : "Start posting to see your impact."}
                    </p>
                </div>

                <div className="space-y-8">
                    <div className="p-8 bg-zinc-50 rounded-[40px] border border-zinc-100 italic shadow-sm shadow-zinc-200/50">
                        <div className="flex items-center justify-between mb-8 text-[12px] font-bold text-zinc-400 uppercase tracking-widest">
                            <span>Reach Trend</span>
                            <div className="flex items-center text-zinc-300">
                                <TrendingUp size={14} className="mr-1" />
                                {totalReach > 0 ? "+12%" : "0%"}
                            </div>
                        </div>
                        
                        <div className="flex items-end justify-between h-40 gap-2 mb-4">
                            {(totalReach > 0 ? [5, 12, 8, 15, 10, 20, 18, 25, 22, 30, 28, 35] : Array(12).fill(0)).map((val, i) => (
                                <motion.div 
                                    key={i} 
                                    initial={{ height: 0 }}
                                    animate={{ height: `${val || 5}%` }}
                                    className="flex-1 bg-zinc-900/5 hover:bg-zinc-900 transition-colors rounded-full" 
                                />
                            ))}
                        </div>
                        
                        <div className="flex justify-between text-[10px] font-black italic text-zinc-300 uppercase tracking-[0.2em] px-1">
                            <span>Day 1</span>
                            <span>Day 30</span>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <h3 className="text-sm font-black uppercase tracking-[0.2em] text-zinc-400 border-b border-zinc-50 pb-2">Growth Resources</h3>
                        <div className="grid grid-cols-1 gap-4">
                            {[
                                { title: 'Grow your business', desc: 'See tips for increasing reach.', icon: <Users size={20} /> },
                                { title: 'Stay inspired', desc: 'Check out the creator lab.', icon: <Play size={20} /> },
                                { title: 'Earn money', desc: 'Learn about monetization tools.', icon: <BadgeCheck size={20} /> }
                            ].map((tip, i) => (
                                <motion.div 
                                    key={i} 
                                    whileTap={{ scale: 0.98 }}
                                    className="flex items-center p-5 bg-white border border-zinc-100 rounded-[32px] space-x-5 shadow-sm hover:border-zinc-200 transition-colors"
                                >
                                    <div className="w-12 h-12 bg-zinc-900 text-white rounded-[20px] flex items-center justify-center shadow-lg shadow-zinc-200">
                                        {tip.icon}
                                    </div>
                                    <div>
                                        <h4 className="text-[14px] font-bold text-zinc-900">{tip.title}</h4>
                                        <p className="text-[12px] text-zinc-400 font-medium">{tip.desc}</p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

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

export const AccountToolsSettings: React.FC<AccountToolsSettingsProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [showDashboard, setShowDashboard] = useState(false);
  const [totalReach, setTotalReach] = useState(0);
  const [isUpdating, setIsUpdating] = useState(false);
  const [accountType, setAccountType] = useState('Personal');

  useEffect(() => {
    if (!user) return;
    
    // Fetch profile for account type
    const unsubProfile = onSnapshot(doc(db, 'users', user.uid), (snap) => {
        if (snap.exists()) {
            setAccountType(snap.data().accountType || 'Personal');
        }
    }, (error) => handleFirestoreError(error, OperationType.GET, `users/${user.uid}`));

    // Fetch total reach (sum of views)
    const q = query(collection(db, 'posts'), where('authorId', '==', user.uid));
    const unsubReach = onSnapshot(q, (snap) => {
        let views = 0;
        snap.docs.forEach(doc => views += (doc.data().views || 0));
        setTotalReach(views);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'posts'));

    return () => {
        unsubProfile();
        unsubReach();
    };
  }, [user]);

  const handleSwitchAccount = async (type: string) => {
    if (!user || isUpdating) return;
    setIsUpdating(true);
    try {
        await updateDoc(doc(db, 'users', user.uid), {
            accountType: type
        });
        alert(`Switched to ${type} Account!`);
    } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
        setIsUpdating(false);
    }
  };

  if (showDashboard) {
    return <ProfessionalDashboard onBack={() => setShowDashboard(false)} totalReach={totalReach} />;
  }

  return (
    <div className="absolute inset-0 bg-white z-50 flex flex-col font-sans">
      <header className="h-[60px] border-b border-zinc-50 flex items-center px-4 shrink-0 transition-colors">
        <button onClick={onBack} className="p-2 -ml-2">
          <ChevronLeft size={28} />
        </button>
        <h1 className="text-lg font-bold ml-4">Account type and tools</h1>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="px-5 py-8 space-y-10">
            {/* Account Type Section */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-black uppercase tracking-[0.2em] text-zinc-400">Account Control</h3>
                    <div className="px-2 py-1 bg-zinc-900 text-white text-[9px] font-black rounded uppercase tracking-widest">{accountType}</div>
                </div>
                
                <div className="space-y-1">
                    <button 
                        onClick={() => handleSwitchAccount('Professional')}
                        disabled={accountType === 'Professional'}
                        className="w-full flex items-center justify-between py-4 group disabled:opacity-50"
                    >
                        <span className="text-[15px] text-blue-500 font-bold italic">Switch to Professional Account</span>
                        <ChevronRight size={18} className="text-zinc-300" strokeWidth={1.5} />
                    </button>
                    <div className="h-[0.5px] bg-zinc-100" />
                    <button className="w-full flex items-center justify-between py-4 group">
                        <span className="text-[15px] text-blue-500 font-bold italic">Add New Professional Account</span>
                        <ChevronRight size={18} className="text-zinc-300" strokeWidth={1.5} />
                    </button>
                    <div className="h-[0.5px] bg-zinc-100" />
                    <button 
                        onClick={() => handleSwitchAccount(accountType === 'Personal' ? 'Creator' : 'Personal')}
                        className="w-full flex items-center justify-between py-4 group"
                    >
                        <span className="text-[15px] text-blue-500 font-bold italic">Switch Account Type</span>
                        <ChevronRight size={18} className="text-zinc-300" strokeWidth={1.5} />
                    </button>
                </div>
            </div>

            {/* Tools Section */}
            <div className="space-y-4">
                <h3 className="text-[13px] font-black uppercase tracking-[0.2em] text-zinc-400">Professional Tools</h3>
                <div className="space-y-1">
                    <button 
                    onClick={() => setShowDashboard(true)}
                    className="w-full flex items-center justify-between py-4 group"
                    >
                        <div className="flex items-center space-x-4">
                            <div className="p-2 bg-zinc-50 rounded-xl">
                                <BarChart3 size={20} className="text-zinc-900" />
                            </div>
                            <span className="text-[15px] text-zinc-900 font-black italic">Professional Dashboard</span>
                        </div>
                        <ChevronRight size={18} className="text-zinc-300" strokeWidth={1.5} />
                    </button>
                    <div className="h-[0.5px] bg-zinc-100" />
                    <button className="w-full flex items-center justify-between py-4 group opacity-50 cursor-not-allowed">
                        <div className="flex items-center space-x-4">
                            <div className="p-2 bg-zinc-50 rounded-xl">
                                <BadgeCheck size={20} className="text-zinc-900" />
                            </div>
                            <span className="text-[15px] text-zinc-900 font-black italic">Request verification</span>
                        </div>
                        <ChevronRight size={18} className="text-zinc-300" strokeWidth={1.5} />
                    </button>
                </div>
            </div>

            <div className="bg-zinc-50 p-8 rounded-[40px] border border-zinc-100 space-y-5 shadow-sm">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
                    <Play size={20} className="text-zinc-900" />
                </div>
                <div className="space-y-2">
                    <h4 className="text-[14px] font-black italic uppercase tracking-wider text-zinc-900">Unlock your potential</h4>
                    <p className="text-[12px] text-zinc-500 leading-relaxed font-medium">
                        Professional accounts give you access to tools like insights to help you understand your followers and content performance.
                    </p>
                </div>
            </div>
        </div>
      </div>

      {isUpdating && (
        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-[100] flex items-center justify-center">
            <Loader2 className="animate-spin text-zinc-900" size={32} />
        </div>
      )}
    </div>
  );
};
