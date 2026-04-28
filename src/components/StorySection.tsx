import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Loader2, X, Image as ImageIcon, Film } from 'lucide-react';
import { db, storage, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, getDocs, orderBy, addDoc, doc, getDoc, Timestamp, onSnapshot } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { useAuth } from '../context/AuthContext';
import { useStoryUpload, UploadingStory } from '../context/StoryUploadContext';
import { StoryViewer } from './StoryViewer';

interface Story {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoURL: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  createdAt: any;
  caption?: string;
}

interface StorySectionProps {
  onNavigateToProfile: (userId: string) => void;
}

export const StorySection: React.FC<StorySectionProps> = ({ onNavigateToProfile }) => {
  const { user } = useAuth();
  const { uploadingStory, startUpload } = useStoryUpload();
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(false);
  const [authorProfiles, setAuthorProfiles] = useState<Record<string, any>>({});
  const [isAddingStory, setIsAddingStory] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [selectedStoryIndex, setSelectedStoryIndex] = useState<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const listenersRef = React.useRef<Record<string, () => void>>({});

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    
    let unsubscribeStories: () => void;

    const setupStoryListener = async () => {
        try {
            const fortyEightHoursAgo = Timestamp.fromDate(new Date(Date.now() - 48 * 60 * 60 * 1000));
            
            // 1. Get followed user IDs
            const followsQuery = query(
              collection(db, 'follows'),
              where('followerId', '==', user.uid)
            );
            const followsSnap = await getDocs(followsQuery);
            const followedIds = followsSnap.docs.map(doc => doc.data().followedId);
            
            // Always include own stories
            const targetIds = [...followedIds, user.uid];
      
            // 2. Fetch stories from followed users + self
            let storiesQuery;
            if (targetIds.length > 0) {
              storiesQuery = query(
                collection(db, 'stories'),
                where('createdAt', '>=', fortyEightHoursAgo),
                where('authorId', 'in', targetIds.slice(0, 30)),
                orderBy('createdAt', 'desc')
              );
            } else {
              storiesQuery = query(
                collection(db, 'stories'),
                where('createdAt', '>=', fortyEightHoursAgo),
                orderBy('createdAt', 'desc')
              );
            }
            
            unsubscribeStories = onSnapshot(storiesQuery, (querySnapshot) => {
                const fetchedStories: Story[] = [];
                const authorIdsSet = new Set<string>();
                
                querySnapshot.forEach((doc) => {
                  const data = doc.data() as any;
                  fetchedStories.push({ id: doc.id, ...data } as Story);
                  authorIdsSet.add(data.authorId);
                });
                
                setStories(fetchedStories);
          
                // Fetch status for authors
                authorIdsSet.forEach(authorId => {
                    if (!listenersRef.current[authorId]) {
                        const unsubscribe = onSnapshot(doc(db, 'users', authorId), (snap) => {
                            if (snap.exists()) {
                                setAuthorProfiles(prev => ({ ...prev, [authorId]: snap.data() }));
                            }
                        });
                        listenersRef.current[authorId] = unsubscribe;
                    }
                });
                setLoading(false);
            }, (error) => {
                handleFirestoreError(error, OperationType.GET, 'stories');
                setLoading(false);
            });
        } catch (error) {
            handleFirestoreError(error, OperationType.GET, 'stories');
            setLoading(false);
        }
    };

    setupStoryListener();

    // Cleanup listeners on unmount
    return () => {
        if (unsubscribeStories) unsubscribeStories();
        Object.values(listenersRef.current).forEach((unsub: any) => {
            if (typeof unsub === 'function') unsub();
        });
        listenersRef.current = {};
    };
  }, [user]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    
    setIsAddingStory(false); // Close modal immediately
    try {
      await startUpload(user, selectedFile, mediaType);
      
      setSelectedFile(null);
      setPreviewUrl('');
    } catch (error) {
      console.error("Error initiating story upload:", error);
    }
  };

  // Grouped stories for the circles UI
  const groupedStories = stories.reduce((acc, story) => {
    if (!acc[story.authorId]) {
      acc[story.authorId] = [];
    }
    acc[story.authorId].push(story);
    return acc;
  }, {} as Record<string, Story[]>);

  const authors = Object.keys(groupedStories);

  return (
    <div className="flex items-center space-x-4 overflow-x-auto pb-4 scrollbar-hide px-1">
      {/* Hidden File Input */}
      <input 
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept="image/*,video/*"
        className="hidden"
      />

      {/* Add/Uploading Story Circle */}
      <div className="flex flex-col items-center space-y-1 flex-shrink-0">
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            if (!uploadingStory) setIsAddingStory(true);
          }}
          className={`relative w-16 h-16 rounded-full p-0.5 ${uploadingStory ? '' : 'border-2 border-zinc-100'}`}
        >
          {uploadingStory && (
            <div className="absolute inset-0 z-10">
              <svg className="w-full h-full -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="30"
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="transparent"
                  className="text-zinc-100"
                />
                <motion.circle
                  cx="32"
                  cy="32"
                  r="30"
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="transparent"
                  strokeDasharray="188.495"
                  animate={{ strokeDashoffset: 188.495 - (188.495 * uploadingStory.progress) / 100 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
                  className="text-indigo-600"
                />
              </svg>
            </div>
          )}
          
          <div className="w-full h-full rounded-full bg-zinc-50 flex items-center justify-center overflow-hidden">
            {uploadingStory ? (
               <img src={uploadingStory.previewUrl} className="w-full h-full object-cover opacity-80" />
            ) : user?.photoURL ? (
              <img src={user.photoURL} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <div className="text-zinc-300 font-bold text-xl uppercase">{user?.displayName?.[0]}</div>
            )}
            
            {!uploadingStory && (
              <div className="absolute bottom-0 right-0">
                <div className="bg-blue-500 text-white rounded-full p-0.5 border-2 border-white shadow-sm">
                  <Plus size={12} strokeWidth={4} />
                </div>
              </div>
            )}

            {uploadingStory && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 z-20">
                <Loader2 size={16} className="text-white animate-spin" />
              </div>
            )}
          </div>
        </motion.button>
        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest leading-none">
          {uploadingStory ? 'Uploading...' : 'Your Story'}
        </span>
      </div>

      {/* Other Stories */}
      {authors.map((authorId) => {
        const authorStories = groupedStories[authorId];
        const latestStory = authorStories[0];
        return (
          <div key={authorId} className="flex flex-col items-center space-y-1 flex-shrink-0">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                const index = stories.indexOf(latestStory);
                if (index !== -1) {
                  setSelectedStoryIndex(index);
                }
              }}
              className="relative w-16 h-16 rounded-full p-0.5 ring-2 ring-zinc-900 ring-offset-2 overflow-hidden"
            >
              <div className="w-full h-full rounded-full bg-zinc-100 flex items-center justify-center overflow-hidden">
                <img 
                  src={latestStory.authorPhotoURL} 
                  className="w-full h-full object-cover" 
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(latestStory.authorName)}&background=random`;
                  }}
                />
              </div>
              {authorProfiles[authorId]?.isOnline && (
                <div className="absolute bottom-1 right-1 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full z-10" />
              )}
            </motion.button>
            <span className="text-[10px] font-bold text-zinc-900 uppercase tracking-widest leading-none truncate max-w-[64px]">
              {latestStory.authorId === user?.uid ? 'You' : latestStory.authorName.split(' ')[0]}
            </span>
          </div>
        );
      })}

      {/* Add Story Modal */}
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
                  onClick={() => fileInputRef.current?.click()}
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
                            onClick={() => fileInputRef.current?.click()}
                            className="flex flex-col items-center justify-center p-4 bg-zinc-50 rounded-2xl border border-zinc-100 text-zinc-500 hover:bg-zinc-100 transition-colors"
                        >
                            <ImageIcon size={24} className="mb-2" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Photo</span>
                        </button>
                        <button 
                            onClick={() => fileInputRef.current?.click()}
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
                    disabled={uploadingStory !== null || !selectedFile}
                    className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold shadow-xl shadow-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 flex items-center justify-center space-x-2"
                  >
                    {uploadingStory && <Loader2 size={18} className="animate-spin" />}
                    <span>{uploadingStory ? 'UPLOADING...' : 'SHARE TO STORY'}</span>
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Story Viewer Component */}
      <AnimatePresence>
        {selectedStoryIndex !== null && (
          <StoryViewer 
            stories={stories} 
            initialIndex={selectedStoryIndex} 
            onClose={() => setSelectedStoryIndex(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
};
