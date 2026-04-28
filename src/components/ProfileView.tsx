import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Grid, Bookmark, UserSquare2, LogOut, Loader2, X, CircleDollarSign, Camera, Edit2, Plus, ChevronLeft, ChevronRight, CheckCircle2, Sparkles, Play, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { loginWithGoogle, logout, db, auth, storage, toggleFollow } from '../lib/firebase';
import { doc, getDoc, updateDoc, collection, query, where, getDocs, orderBy, getDocFromServer, setDoc, deleteDoc, runTransaction, increment, addDoc, onSnapshot } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { updateProfile } from 'firebase/auth';
import { MonetizationView } from './MonetizationView';
import { SettingsView } from './SettingsView';
import { StoryViewer } from './StoryViewer';
import { Image as ImageIcon, Film } from 'lucide-react';

import { AIPromoGenerator } from './AIPromoGenerator';

interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  bio: string;
  followersCount: number;
  followingCount: number;
  reelViews: number;
  isApprovedForMonetization?: boolean;
  isVerified?: boolean;
  balance?: number;
}

interface UserPost {
  id: string;
  imageUrl: string;
  isReel?: boolean;
  reelViews?: number;
  earnings?: number;
  filter?: string;
}

interface ProfileViewProps {
  userId?: string;
  onNavigateToProfile: (userId: string) => void;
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

export const ProfileView: React.FC<ProfileViewProps> = ({ userId, onNavigateToProfile }) => {
  const { user, loading } = useAuth();
  const targetUserId = userId || user?.uid;
  const isOwner = user && targetUserId === user.uid;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fetching, setFetching] = useState(false);
  const [activeTab, setActiveTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [posts, setPosts] = useState<UserPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [monetizationStats, setMonetizationStats] = useState({
    totalViews: 0,
    avgEarnings: 0
  });
  
  // Follow List State
  const [followListType, setFollowListType] = useState<'followers' | 'following' | null>(null);
  const [followListUsers, setFollowListUsers] = useState<UserProfile[]>([]);
  const [loadingFollowList, setLoadingFollowList] = useState(false);

  // Edit Profile State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editData, setEditData] = useState({
    displayName: '',
    bio: '',
    photoURL: ''
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isMonetizationOpen, setIsMonetizationOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPromoGeneratorOpen, setIsPromoGeneratorOpen] = useState(false);
  const [selectedPostForPromo, setSelectedPostForPromo] = useState<{ id: string; imageUrl: string; caption: string } | undefined>(undefined);

  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [userStories, setUserStories] = useState<any[]>([]);
  const [isAddingStory, setIsAddingStory] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [isViewingStories, setIsViewingStories] = useState(false);
  const storyFileInputRef = React.useRef<HTMLInputElement>(null);

  const fetchFollowList = async (type: 'followers' | 'following') => {
    if (!targetUserId) return;
    setFollowListType(type);
    setLoadingFollowList(true);
    setFollowListUsers([]);

    try {
      const q = query(
        collection(db, 'follows'),
        where(type === 'followers' ? 'followedId' : 'followerId', '==', targetUserId)
      );
      const querySnapshot = await getDocs(q);
      const userIds = querySnapshot.docs.map(doc => 
        type === 'followers' ? doc.data().followerId : doc.data().followedId
      );

      if (userIds.length > 0) {
        const usersData: UserProfile[] = [];
        // Fetch users in batches of 10 if necessary, but here we just loop for simplicity as per common pattern in this app
        for (const id of userIds) {
          const userSnap = await getDoc(doc(db, 'users', id));
          if (userSnap.exists()) {
            usersData.push(userSnap.data() as UserProfile);
          }
        }
        setFollowListUsers(usersData);
      }
    } catch (error) {
      console.error(`Error fetching ${type}:`, error);
    } finally {
      setLoadingFollowList(false);
    }
  };

  useEffect(() => {
    if (!targetUserId) return;

    const checkFollowStatus = async () => {
      if (user && !isOwner) {
        try {
          const followId = `${user.uid}_${targetUserId}`;
          const followRef = doc(db, 'follows', followId);
          const followSnap = await getDoc(followRef);
          setIsFollowing(followSnap.exists());
        } catch (error) {
          console.error("Error checking follow status:", error);
        }
      }
    };

    checkFollowStatus();
    const unsubscribeProfile = onSnapshot(doc(db, 'users', targetUserId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as UserProfile;
        setProfile(data);
        if (isOwner) {
          setEditData({
            displayName: data.displayName,
            bio: data.bio,
            photoURL: data.photoURL
          });
        }
      }
      setFetching(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${targetUserId}`);
      setFetching(false);
    });

    return () => {
      unsubscribeProfile();
    };
  }, [targetUserId, isOwner, user]);

  const fetchStories = async () => {
    if (!targetUserId || !user) return;
    try {
      const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
      const q = query(
        collection(db, 'stories'),
        where('authorId', '==', targetUserId),
        where('createdAt', '>=', fortyEightHoursAgo),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const fetchedStories: any[] = [];
      querySnapshot.forEach((doc) => {
        fetchedStories.push({ id: doc.id, ...doc.data() });
      });
      setUserStories(fetchedStories);
    } catch (error) {
      console.error("Error fetching stories:", error);
    }
  };

  useEffect(() => {
    fetchStories();
  }, [targetUserId]);

  const handleStoryFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setMediaType(file.type.startsWith('video/') ? 'video' : 'image');
    }
  };

  const handleAddStory = async () => {
    if (!user || !selectedFile) return;
    setSaving(true);
    try {
      // Upload to Storage
      const fileExtension = selectedFile.name.split('.').pop();
      const fileName = `stories/${user.uid}/${Date.now()}.${fileExtension}`;
      const storageRef = ref(storage, fileName);
      
      await uploadBytes(storageRef, selectedFile);
      const downloadUrl = await getDownloadURL(storageRef);

      await addDoc(collection(db, 'stories'), {
        authorId: user.uid,
        authorName: user.displayName || 'Creator',
        authorPhotoURL: user.photoURL || '',
        mediaUrl: downloadUrl,
        mediaType: mediaType,
        createdAt: new Date()
      });
      
      setSelectedFile(null);
      setPreviewUrl('');
      setIsAddingStory(false);
      fetchStories();
    } catch (error) {
      console.error("Error adding story:", error);
      alert("Failed to add story.");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const fetchUserPosts = async () => {
      if (!targetUserId || !user) return;
      setLoadingPosts(true);
      try {
        if (activeTab === 'posts' || activeTab === 'reels') {
          let q = query(
            collection(db, 'posts'),
            where('authorId', '==', targetUserId),
            where('isArchived', '==', false),
            orderBy('createdAt', 'desc')
          );

          if (activeTab === 'reels') {
            q = query(
              collection(db, 'posts'),
              where('authorId', '==', targetUserId),
              where('isArchived', '==', false),
              where('isReel', '==', true),
              orderBy('createdAt', 'desc')
            );
          }

          const querySnapshot = await getDocs(q);
          const fetchedPosts = querySnapshot.docs.map(doc => ({
            id: doc.id,
            imageUrl: doc.data().imageUrl,
            isReel: doc.data().isReel,
            reelViews: doc.data().reelViews,
            earnings: doc.data().earnings,
            filter: doc.data().filter
          }));
          setPosts(fetchedPosts);

          // Calculate monetization stats if approved
          if (profile?.isApprovedForMonetization) {
            const reels = querySnapshot.docs
              .map(d => d.data())
              .filter(d => d.isReel);
            
            const totalViews = reels.reduce((acc, curr) => acc + (curr.reelViews || 0), 0);
            const totalEarnings = reels.reduce((acc, curr) => acc + (curr.earnings || 0), 0);
            const avgEarnings = reels.length > 0 ? totalEarnings / reels.length : 0;
            
            setMonetizationStats({ totalViews, avgEarnings });
          }
        } else {
          // Fetch saved posts - only possible for owner
          if (!isOwner) {
            setPosts([]);
            return;
          }
          const q = query(
            collection(db, 'saves'),
            where('userId', '==', targetUserId),
            orderBy('createdAt', 'desc')
          );
          const querySnapshot = await getDocs(q);
          const saveIds = querySnapshot.docs.map(doc => doc.data().postId);
          
          if (saveIds.length > 0) {
            const savedPostsData: UserPost[] = [];
            for (const postId of saveIds) {
              const postSnap = await getDoc(doc(db, 'posts', postId));
              if (postSnap.exists()) {
                const data = postSnap.data();
                savedPostsData.push({
                  id: postSnap.id,
                  imageUrl: data.imageUrl,
                  isReel: data.isReel,
                  filter: data.filter
                });
              }
            }
            setPosts(savedPostsData);
          } else {
            setPosts([]);
          }
        }
      } catch (error) {
        console.error("Error fetching tab data:", error);
      } finally {
        setLoadingPosts(false);
      }
    };

    fetchUserPosts();
  }, [targetUserId, activeTab, isOwner, profile?.isApprovedForMonetization]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Validate file type and size (e.g., < 2MB)
    if (!file.type.startsWith('image/')) {
      alert("Please upload an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert("File size should be less than 2MB");
      return;
    }

    setUploading(true);
    try {
      const storageRef = ref(storage, `profiles/${user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      setEditData(prev => ({ ...prev, photoURL: downloadURL }));
    } catch (error) {
      console.error("Error uploading image:", error);
      alert("Failed to upload image. Please check your storage rules.");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    if (!editData.displayName.trim()) {
      alert("Display name cannot be empty");
      return;
    }
    setSaving(true);
    try {
      // 1. Update Firestore
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          displayName: editData.displayName,
          bio: editData.bio,
          photoURL: editData.photoURL
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }

      // 2. Update Firebase Auth Profile (for consistency)
      await updateProfile(user, {
        displayName: editData.displayName,
        photoURL: editData.photoURL
      });

      // 3. Update Local State
      setProfile(prev => prev ? { 
        ...prev, 
        displayName: editData.displayName,
        bio: editData.bio,
        photoURL: editData.photoURL
      } : null);
      
      setIsEditModalOpen(false);
      alert("Profile updated successfully!");
    } catch (error) {
      console.error("Error updating profile:", error);
      alert("Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!user || !targetUserId || isOwner || isFollowLoading) return;

    setIsFollowLoading(true);
    try {
      await toggleFollow(user, targetUserId, isFollowing);

      setIsFollowing(!isFollowing);
      // Update local profile stats for followers count
      setProfile(prev => prev ? {
        ...prev,
        followersCount: (prev.followersCount || 0) + (isFollowing ? -1 : 1)
      } : null);
    } catch (error) {
      console.error("Error toggling follow:", error);
      handleFirestoreError(error, OperationType.UPDATE, `follows`);
    } finally {
      setIsFollowLoading(false);
    }
  };

  const handleApplyMonetization = async () => {
    if (!user) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          isApprovedForMonetization: true
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
      setProfile(prev => prev ? { ...prev, isApprovedForMonetization: true } : null);
    } catch (error) {
      console.error("Error applying for monetization:", error);
    }
  };

  if (loading || (user && fetching && !profile)) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="animate-spin text-zinc-400" size={32} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="px-6 py-20 flex flex-col items-center justify-center text-center space-y-8">
        <div className="w-24 h-24 bg-white rounded-3xl shadow-sm border border-zinc-100 flex items-center justify-center">
          <UserSquare2 size={48} className="text-zinc-200" />
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-bold tracking-tight">Access Your Profile</h2>
          <p className="text-zinc-500 max-w-[280px] mx-auto text-sm leading-relaxed">
            Sign in to SocialEarn to start building your creative portfolio and tracking your earnings.
          </p>
        </div>
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={() => loginWithGoogle()}
          className="w-full max-w-xs py-4 bg-zinc-900 text-white rounded-2xl font-bold shadow-xl shadow-zinc-200 active:shadow-sm transition-all flex items-center justify-center space-x-3"
        >
          <span>Continue with Google</span>
        </motion.button>
      </div>
    );
  }

  const stats = [
    { label: 'Posts', value: profile?.uid ? posts.filter(p => activeTab === 'posts').length : 0 },
    { label: 'Followers', value: profile?.followersCount ?? 0 },
    { label: 'Following', value: profile?.followingCount ?? 0 },
  ];

  return (
    <div className="pb-24 animate-in fade-in duration-500">
      {/* Profile Header */}
      <div className="px-5 pt-8 pb-6 bg-white">
        <div className="flex items-start justify-between mb-8">
          <div className="relative">
            {/* Hidden File Input for Stories */}
            {isOwner && (
              <input 
                type="file"
                ref={storyFileInputRef}
                onChange={handleStoryFileSelect}
                accept="image/*,video/*"
                className="hidden"
              />
            )}
            <motion.div 
              whileTap={{ scale: 0.95 }}
              onClick={() => userStories.length > 0 ? setIsViewingStories(true) : (isOwner && setIsAddingStory(true))}
              className={`w-24 h-24 rounded-[32px] overflow-hidden bg-zinc-100 border-4 border-white shadow-xl relative group cursor-pointer ${
                userStories.length > 0 ? 'ring-4 ring-zinc-900 ring-offset-2' : ''
              }`}
            >
              {profile?.photoURL ? (
                <img 
                    src={profile.photoURL} 
                    alt={profile.displayName} 
                    className="w-full h-full object-cover" 
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.displayName)}&background=random`;
                    }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-zinc-50">
                  <UserSquare2 size={32} className="text-zinc-200" />
                </div>
              )}
              {isOwner && userStories.length === 0 && (
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Plus size={24} className="text-white" />
                </div>
              )}
            </motion.div>
            <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-black rounded-full border-4 border-white flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            </div>
            
            {isOwner && (
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsAddingStory(true);
                }}
                className="absolute -top-1 -right-1 w-8 h-8 bg-zinc-900 border-4 border-white rounded-full flex items-center justify-center text-white shadow-lg z-20"
              >
                <Plus size={16} strokeWidth={3} />
              </motion.button>
            )}
          </div>
          
          <div className="flex flex-col items-end space-y-4 pt-1">
            <div className="flex items-center space-x-2">
                {isOwner && (
                  <>
                    <motion.button 
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setIsMonetizationOpen(true)}
                        className="p-2.5 bg-yellow-50 border border-yellow-100 rounded-xl text-yellow-600 shadow-sm"
                    >
                        <CircleDollarSign size={20} />
                    </motion.button>
                    <motion.button 
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setIsSettingsOpen(true)}
                        className="p-2.5 bg-zinc-50 border border-zinc-100 rounded-xl text-zinc-600"
                    >
                        <Settings size={20} />
                    </motion.button>
                    <motion.button 
                        whileTap={{ scale: 0.92 }}
                        onClick={() => logout()}
                        className="p-2.5 bg-zinc-50 border border-zinc-100 rounded-xl text-red-500"
                    >
                        <LogOut size={20} />
                    </motion.button>
                  </>
                )}
            </div>
            {isOwner ? (
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={() => setIsEditModalOpen(true)}
                className="px-8 py-2.5 bg-zinc-900 text-white rounded-xl text-sm font-bold shadow-lg shadow-zinc-100"
              >
                Edit Profile
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={handleFollowToggle}
                disabled={isFollowLoading}
                className={`px-8 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-zinc-100 flex items-center justify-center min-w-[120px] ${
                  isFollowing 
                    ? 'bg-zinc-100 text-zinc-900' 
                    : 'bg-zinc-900 text-white'
                }`}
              >
                {isFollowLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  isFollowing ? 'Unfollow' : 'Follow'
                )}
              </motion.button>
            )}
          </div>
        </div>

        <div className="mb-8 pl-1">
          <div className="flex items-center space-x-1.5 mb-1">
            <h3 className="text-xl font-bold tracking-tight">{profile?.displayName || 'Creator'}</h3>
            {profile?.isVerified && (
              <CheckCircle2 size={18} className="text-blue-500 fill-blue-500/10" />
            )}
        </div>
          <p className="text-sm text-zinc-500 leading-relaxed max-w-xs mb-4">
            {profile?.bio || 'Passionate creator sharing my journey with the world.'}
          </p>
          
          {isOwner && (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsPromoGeneratorOpen(true)}
              className="w-full py-4 bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 text-white rounded-2xl flex items-center justify-center space-x-3 shadow-xl shadow-zinc-100 hover:shadow-2xl transition-all group"
            >
              <Sparkles size={18} className="text-yellow-400 group-hover:rotate-12 transition-transform" />
              <span className="text-[13px] font-black italic uppercase tracking-[0.2em]">Create AI Promo Clip</span>
            </motion.button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-zinc-50 pt-6">
          {stats.map((stat) => (
            <div 
              key={stat.label} 
              className={`text-left ${stat.label !== 'Posts' ? 'cursor-pointer active:opacity-70 transition-opacity' : ''}`}
              onClick={() => {
                if (stat.label === 'Followers') fetchFollowList('followers');
                if (stat.label === 'Following') fetchFollowList('following');
              }}
            >
              <div className="text-xl font-black">{stat.value}</div>
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Followers Stat Card */}
      <div className="px-5 mb-4">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-5 bg-zinc-50 border border-zinc-100 rounded-[32px] flex items-center justify-between group cursor-pointer hover:bg-zinc-100 transition-colors"
          onClick={() => fetchFollowList('followers')}
        >
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-zinc-900 text-white rounded-[20px] flex items-center justify-center shadow-lg shadow-zinc-200">
              <UserSquare2 size={24} />
            </div>
            <div>
              <div className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] mb-1">Total Community</div>
              <div className="text-2xl font-black text-zinc-900 leading-none">
                {(profile?.followersCount ?? 0).toLocaleString()}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <div className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-1">Growth</div>
            <div className="flex items-center space-x-1 text-green-500 font-bold text-sm bg-green-50 px-3 py-1 rounded-full border border-green-100">
              <Plus size={12} strokeWidth={3} />
              <span>{(profile?.followersCount || 0) > 0 ? (Math.random() * 5 + 2).toFixed(1) : "0"}%</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Monetization Status Section (If Approved) */}
      {isOwner && profile?.isApprovedForMonetization && (
        <div className="px-5 mb-6">
          <div 
            onClick={() => setIsMonetizationOpen(true)}
            className="p-5 bg-gradient-to-br from-zinc-900 to-black rounded-[32px] text-white shadow-2xl relative overflow-hidden group cursor-pointer active:scale-[0.98] transition-all"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-125 transition-transform duration-700" />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-yellow-400 rounded-lg flex items-center justify-center text-black font-black italic">
                    $
                  </div>
                  <span className="text-xs font-black uppercase tracking-widest text-zinc-400">Creator Performance</span>
                </div>
                <div className="text-[10px] font-bold bg-green-500/20 text-green-400 px-2 py-1 rounded-md border border-green-500/20">
                  MONETIZED
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-0.5">
                  <div className="text-2xl font-black">{monetizationStats.totalViews.toLocaleString()}</div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Total Reel Views</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-2xl font-black">₹{monetizationStats.avgEarnings.toFixed(2)}</div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Avg. per Reel</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reels Monetization Progress Teaser (If not approved and on reels tab) */}
      {isOwner && !profile?.isApprovedForMonetization && activeTab === 'reels' && (
        <div className="px-5 mb-6">
          <div 
             onClick={() => setIsMonetizationOpen(true)}
             className="p-5 bg-zinc-50 border-2 border-dashed border-zinc-200 rounded-[32px] flex items-center justify-between group cursor-pointer hover:bg-zinc-100 transition-colors"
          >
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-zinc-400 shadow-sm">
                 <CircleDollarSign size={24} />
              </div>
              <div>
                 <div className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Reels Monetization</div>
                 <div className="text-sm font-bold text-zinc-900">Unlock Earnings for Reels</div>
              </div>
            </div>
            <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white">
              <ArrowRight size={16} />
            </div>
          </div>
        </div>
      )}

      {/* Profile Tabs */}
      <div className="flex items-center px-4 bg-white border-y border-zinc-50 sticky top-[60px] z-30">
        <button 
          onClick={() => setActiveTab('posts')}
          className={`flex-1 py-4 flex items-center justify-center border-b-2 transition-colors ${activeTab === 'posts' ? 'border-black text-black' : 'border-transparent text-zinc-300'}`}
        >
          <Grid size={20} />
        </button>
        <button 
          onClick={() => setActiveTab('reels')}
          className={`flex-1 py-4 flex items-center justify-center border-b-2 transition-colors ${activeTab === 'reels' ? 'border-black text-black' : 'border-transparent text-zinc-300'}`}
        >
          <Film size={20} />
        </button>
        {isOwner && (
          <button 
            onClick={() => setActiveTab('saved')}
            className={`flex-1 py-4 flex items-center justify-center border-b-2 transition-colors ${activeTab === 'saved' ? 'border-black text-black' : 'border-transparent text-zinc-300'}`}
          >
            <Bookmark size={20} />
          </button>
        )}
      </div>

      {/* Grid View */}
      <div className="min-h-[300px]">
        {loadingPosts ? (
          <div className="p-20 flex justify-center">
            <Loader2 className="animate-spin text-zinc-200" size={24} />
          </div>
        ) : posts.length > 0 ? (
          <div className="grid grid-cols-3 gap-[1px]">
            {posts.map((post) => (
              <motion.div 
                key={post.id} 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="aspect-square bg-zinc-100 relative group overflow-hidden"
              >
                <img 
                  src={post.imageUrl} 
                  alt="" 
                  className="w-full h-full object-cover cursor-pointer" 
                  style={{ filter: post.filter || 'none' }}
                  referrerPolicy="no-referrer"
                />
                
                {post.isReel && (
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                    <div className="flex items-center space-x-1 text-white text-[10px] font-black drop-shadow-md">
                      <Play size={10} fill="currentColor" />
                      <span>{post.reelViews?.toLocaleString() || '0'}</span>
                    </div>
                    {isOwner && post.earnings !== undefined && post.earnings > 0 && (
                      <div className="bg-yellow-400 text-zinc-900 text-[9px] font-black px-1.5 py-0.5 rounded-md flex items-center space-x-0.5 shadow-lg">
                        <span className="italic">$</span>
                        <span>{post.earnings.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                )}
                
                {isOwner && (activeTab === 'posts' || activeTab === 'reels') && (
                  <div className="absolute top-2 left-2 flex flex-col space-y-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (confirm("Archive this post?")) {
                          try {
                            await updateDoc(doc(db, 'posts', post.id), { isArchived: true });
                            setPosts(prev => prev.filter(p => p.id !== post.id));
                          } catch (err) {
                            handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
                          }
                        }
                      }}
                      className="p-1.5 bg-black/40 backdrop-blur-md rounded-lg text-white"
                    >
                      <Bookmark size={12} fill="currentColor" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        // Post contextual data for prompt
                        setSelectedPostForPromo({
                          id: post.id,
                          imageUrl: post.imageUrl,
                          caption: profile.displayName + "'s featured content" // We don't have full post data here, but can improve
                        });
                        setIsPromoGeneratorOpen(true);
                      }}
                      className="p-1.5 bg-zinc-900/40 backdrop-blur-md rounded-lg text-yellow-400"
                    >
                      <Sparkles size={12} />
                    </button>
                  </div>
                )}

                {post.isReel && (
                  <div className="absolute top-2 right-2 text-white drop-shadow-md">
                    <Grid size={14} className="rotate-45" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="py-20 flex flex-col items-center justify-center px-6 text-center space-y-4">
            <div className="w-16 h-16 bg-zinc-50 rounded-2xl flex items-center justify-center text-zinc-200">
              {activeTab === 'posts' ? <Grid size={32} /> : <Bookmark size={32} />}
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-zinc-900">
                {activeTab === 'posts' ? 'No Posts Yet' : 'No Saved Posts'}
              </h4>
              <p className="text-xs text-zinc-500 max-w-[200px] mx-auto">
                {activeTab === 'posts' 
                  ? 'Start creating content to build your audience and earn.' 
                  : 'Save your favorite posts to view them later here.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Follow List Modal */}
      <AnimatePresence>
        {followListType && (
          <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFollowListType(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[32px] sm:rounded-3xl overflow-hidden shadow-2xl h-[70vh] flex flex-col"
            >
              <div className="p-6 flex items-center justify-between border-b border-zinc-50">
                <h3 className="text-sm font-black uppercase tracking-widest text-zinc-900">
                  {followListType === 'followers' ? 'Followers' : 'Following'}
                </h3>
                <button 
                  onClick={() => setFollowListType(null)}
                  className="p-2 bg-zinc-50 rounded-full text-zinc-400"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {loadingFollowList ? (
                  <div className="h-full flex items-center justify-center">
                    <Loader2 className="animate-spin text-zinc-200" size={24} />
                  </div>
                ) : followListUsers.length > 0 ? (
                  <div className="space-y-4">
                    {followListUsers.map((u) => (
                      <div key={u.uid} className="flex items-center justify-between">
                        <div 
                          onClick={() => {
                            setFollowListType(null);
                            onNavigateToProfile(u.uid);
                          }}
                          className="flex items-center space-x-3 cursor-pointer group"
                        >
                          <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-100 italic border border-zinc-50">
                            {u.photoURL ? (
                              <img src={u.photoURL} alt={u.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-200 font-bold uppercase">
                                {u.displayName[0]}
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center space-x-1">
                              <div className="text-sm font-bold group-hover:underline">{u.displayName}</div>
                              {u.isVerified && (
                                <CheckCircle2 size={12} className="text-blue-500" />
                              )}
                            </div>
                            <div className="text-[10px] text-zinc-400 font-medium tracking-tight line-clamp-1">{u.bio || 'Social Creator'}</div>
                          </div>
                        </div>
                        {user.uid !== u.uid && (
                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            className="px-4 py-1.5 bg-zinc-100 rounded-lg text-[10px] font-black uppercase tracking-widest text-zinc-600 border border-zinc-200"
                          >
                            Follow
                          </motion.button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-30 space-y-4">
                    <div className="w-20 h-20 bg-zinc-100 rounded-full flex items-center justify-center">
                      <UserSquare2 size={40} />
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em]">No Users Found</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Profile Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsEditModalOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            className="relative w-full max-w-md bg-white rounded-t-[32px] sm:rounded-3xl overflow-hidden p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Edit Profile</h2>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="p-2 bg-zinc-50 rounded-full text-zinc-400"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Profile Image Edit */}
              <div className="flex flex-col items-center">
                <div className="relative group">
                  <div className="w-28 h-28 rounded-full overflow-hidden bg-zinc-100 border-4 border-zinc-50 shadow-inner relative">
                    {uploading ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/5 backdrop-blur-[2px]">
                        <Loader2 size={32} className="animate-spin text-zinc-400" />
                      </div>
                    ) : null}
                    {editData.photoURL ? (
                      <img 
                        src={editData.photoURL} 
                        className="w-full h-full object-cover" 
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-300">
                        <UserSquare2 size={40} />
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 p-2.5 bg-zinc-900 text-white rounded-full border-4 border-white shadow-lg active:scale-95 transition-transform"
                  >
                    <Edit2 size={16} />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    className="hidden" 
                    accept="image/*"
                  />
                </div>
                <p className="mt-3 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Tap icon to change photo</p>
              </div>

              <div className="space-y-4 pt-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-900 uppercase tracking-widest ml-1">Full Name</label>
                  <input 
                    type="text"
                    value={editData.displayName}
                    onChange={(e) => setEditData(prev => ({ ...prev, displayName: e.target.value }))}
                    className="w-full h-14 px-5 bg-zinc-50 border border-zinc-100 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900/5 focus:border-zinc-900 transition-all"
                    placeholder="Enter your name"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-900 uppercase tracking-widest ml-1">Biography</label>
                  <textarea 
                    value={editData.bio}
                    onChange={(e) => setEditData(prev => ({ ...prev, bio: e.target.value }))}
                    className="w-full h-32 px-5 py-4 bg-zinc-50 border border-zinc-100 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900/5 focus:border-zinc-900 transition-all resize-none"
                    placeholder="Write something about yourself..."
                  />
                </div>

                <div className="flex space-x-3 pt-4">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setIsEditModalOpen(false)}
                    className="flex-1 py-4 bg-zinc-50 text-zinc-500 rounded-2xl font-bold hover:bg-zinc-100 transition-colors"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSaveProfile}
                    disabled={saving || uploading}
                    className="flex-[2] py-4 bg-zinc-900 text-white rounded-2xl font-bold shadow-xl shadow-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 flex items-center justify-center space-x-2"
                  >
                    {saving ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        <span>SAVING...</span>
                      </>
                    ) : (
                      <span>UPDATE PROFILE</span>
                    )}
                  </motion.button>
                </div>
              </div>
            </div>
            
            <div className="h-6 sm:hidden" /> {/* Spacer for safe area */}
          </motion.div>
        </div>
      )}

      {/* Story Adder Modal */}
      <AnimatePresence>
        {isAddingStory && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsAddingStory(false);
                setPreviewUrl('');
                setSelectedFile(null);
              }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-sm rounded-[32px] overflow-hidden p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-black italic">POST STORY</h3>
                <button 
                  onClick={() => {
                    setIsAddingStory(false);
                    setPreviewUrl('');
                    setSelectedFile(null);
                  }} 
                  className="p-2 bg-zinc-50 rounded-full text-zinc-400"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6">
                <div 
                  onClick={() => storyFileInputRef.current?.click()}
                  className="aspect-[9/16] rounded-2xl bg-zinc-50 border-2 border-dashed border-zinc-200 flex flex-col items-center justify-center text-center p-4 overflow-hidden relative cursor-pointer hover:bg-zinc-100 transition-colors"
                >
                  {previewUrl ? (
                    mediaType === 'image' ? (
                      <img src={previewUrl} className="w-full h-full object-cover" />
                    ) : (
                      <video src={previewUrl} className="w-full h-full object-cover" autoPlay muted loop />
                    )
                  ) : (
                    <div className="space-y-3">
                      <div className="w-12 h-12 bg-zinc-100 rounded-full flex items-center justify-center mx-auto text-zinc-300">
                        <Plus size={24} />
                      </div>
                      <p className="text-xs text-zinc-400 font-bold uppercase tracking-widest">Select photo or video</p>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {!previewUrl && (
                    <div className="grid grid-cols-2 gap-4">
                        <button 
                            onClick={() => storyFileInputRef.current?.click()}
                            className="flex flex-col items-center justify-center p-4 bg-zinc-50 rounded-2xl border border-zinc-100 text-zinc-500 hover:bg-zinc-100 transition-colors"
                        >
                            <ImageIcon size={24} className="mb-2" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Photo</span>
                        </button>
                        <button 
                            onClick={() => storyFileInputRef.current?.click()}
                            className="flex flex-col items-center justify-center p-4 bg-zinc-50 rounded-2xl border border-zinc-100 text-zinc-500 hover:bg-zinc-100 transition-colors"
                        >
                            <Film size={24} className="mb-2" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Video</span>
                        </button>
                    </div>
                  )}
                  
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleAddStory}
                    disabled={saving || !selectedFile}
                    className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold shadow-xl shadow-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 flex items-center justify-center space-x-2"
                  >
                    {saving && <Loader2 size={18} className="animate-spin" />}
                    <span>{saving ? 'UPLOADING...' : 'SHARE TO STORY'}</span>
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Story Viewer Modal */}
      <AnimatePresence>
        {isViewingStories && userStories.length > 0 && (
          <StoryViewer 
            stories={userStories.map(s => ({
              ...s,
              mediaUrl: s.mediaUrl || s.imageUrl,
              mediaType: s.mediaType || 'image'
            }))} 
            initialIndex={0} 
            onClose={() => setIsViewingStories(false)} 
          />
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {isSettingsOpen && (
          <SettingsView 
            onBack={() => setIsSettingsOpen(false)} 
            isMonetized={profile?.isApprovedForMonetization}
            onOpenMonetization={() => {
              setIsSettingsOpen(false);
              setIsMonetizationOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* Monetization Modal */}
      <AnimatePresence>
        {isMonetizationOpen && (
          <MonetizationView 
            followers={profile?.followersCount ?? 0}
            reelViews={Math.max(profile?.reelViews ?? 0, monetizationStats.totalViews)}
            isApproved={profile?.isApprovedForMonetization}
            onApply={handleApplyMonetization}
            onClose={() => setIsMonetizationOpen(false)}
            balance={profile?.balance}
          />
        )}
      </AnimatePresence>
      <AIPromoGenerator 
        isOpen={isPromoGeneratorOpen} 
        onClose={() => {
          setIsPromoGeneratorOpen(false);
          setSelectedPostForPromo(undefined);
        }}
        postContext={selectedPostForPromo}
      />
    </div>
  );
};
