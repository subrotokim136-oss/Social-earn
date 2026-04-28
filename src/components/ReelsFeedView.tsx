import React, { useEffect, useState, useRef } from 'react';
import { db, toggleLike, checkLikeStatus, toggleSave, checkSaveStatus, recordReelView, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, 
  query, 
  limit, 
  getDocs, 
  orderBy, 
  startAfter, 
  QueryDocumentSnapshot, 
  DocumentData,
  where,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  runTransaction,
  increment
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, MessageCircle, Music, Share2, Play, Loader2, UserPlus, Grid, Clapperboard, Bookmark, Send, X, Sparkles } from 'lucide-react';
import { useInView } from 'react-intersection-observer';
import { AIPromoGenerator } from './AIPromoGenerator';

interface Reel {
  id: string;
  authorId: string;
  authorName: string;
  imageUrl: string; 
  caption: string;
  tags?: string[];
  likesCount: number;
  commentsCount?: number;
  reelViews: number;
  earnings: number;
  filter?: string;
  createdAt: any;
}

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userPhotoURL: string;
  text: string;
  createdAt: string;
}

const ReelItem: React.FC<{ reel: Reel, onNavigateToProfile: (userId: string) => void }> = ({ reel, onNavigateToProfile }) => {
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [likesCount, setLikesCount] = useState(reel.likesCount);
  const [commentsCount, setCommentsCount] = useState(reel.commentsCount || 0);
  const [reelViews, setReelViews] = useState(reel.reelViews || 0);
  const [isLiking, setIsLiking] = useState(false);
  const [authorProfile, setAuthorProfile] = useState<{ photoURL?: string } | null>(null);
  
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isPosting, setIsPosting] = useState(false);

  const [isPromoGeneratorOpen, setIsPromoGeneratorOpen] = useState(false);

  const { ref, inView } = useInView({
    threshold: 0.8,
    triggerOnce: false
  });

  const viewTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (inView) {
      viewTimeoutRef.current = setTimeout(() => {
        recordReelView(reel.id, reel.authorId);
        setReelViews(prev => prev + 1);
      }, 2500); // 2.5 seconds to count as a view
    } else {
      if (viewTimeoutRef.current) {
        clearTimeout(viewTimeoutRef.current);
      }
    }

    return () => {
      if (viewTimeoutRef.current) {
        clearTimeout(viewTimeoutRef.current);
      }
    };
  }, [inView, reel.id, reel.authorId]);

  useEffect(() => {
    const init = async () => {
      if (user) {
        const liked = await checkLikeStatus(user.uid, reel.id);
        setIsLiked(liked);
        const saved = await checkSaveStatus(user.uid, reel.id);
        setIsSaved(saved);
      }
      const authorRef = doc(db, 'users', reel.authorId);
      const authorSnap = await getDoc(authorRef);
      if (authorSnap.exists()) {
        setAuthorProfile(authorSnap.data());
      }
    };
    init();

    // Comments listener
    const commentsRef = collection(db, 'posts', reel.id, 'comments');
    const q = query(commentsRef, orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedComments = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Comment[];
      setComments(fetchedComments);
    }, (error) => {
      console.error("Error fetching comments:", error);
    });

    return () => unsubscribe();
  }, [user, reel.id, reel.authorId]);

  const handleLike = async () => {
    if (!user || isLiking) return;
    setIsLiking(true);
    const newIsLiked = !isLiked;
    setIsLiked(newIsLiked);
    setLikesCount(prev => newIsLiked ? prev + 1 : prev - 1);

    try {
      await toggleLike(user, reel.id, isLiked);
    } catch (error) {
      setIsLiked(isLiked);
      setLikesCount(prev => isLiked ? prev + 1 : prev - 1);
    } finally {
      setIsLiking(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    const newIsSaved = !isSaved;
    setIsSaved(newIsSaved);
    try {
      await toggleSave(user.uid, reel.id, isSaved);
    } catch (error) {
      setIsSaved(isSaved);
      console.error("Failed to toggle save:", error);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim() || isPosting) return;

    setIsPosting(true);
    const commentText = newComment.trim();
    setNewComment('');

    try {
      await runTransaction(db, async (transaction) => {
        const postRef = doc(db, 'posts', reel.id);
        const postSnap = await transaction.get(postRef);
        
        if (!postSnap.exists()) throw new Error("Post not found");

        const commentsRef = collection(db, 'posts', reel.id, 'comments');
        const newCommentRef = doc(commentsRef);
        
        transaction.set(newCommentRef, {
          userId: user.uid,
          userName: user.displayName || 'Anonymous',
          userPhotoURL: user.photoURL || '',
          text: commentText,
          createdAt: serverTimestamp()
        });

        transaction.update(postRef, {
          commentsCount: increment(1)
        });

        // Trigger local count update
        setCommentsCount((postSnap.data()?.commentsCount || 0) + 1);

        // Add notification if not commenting on own post
        if (reel.authorId !== user.uid) {
            const notifRef = doc(collection(db, 'notifications'));
            transaction.set(notifRef, {
                type: 'comment',
                fromUserId: user.uid,
                fromUserName: user.displayName || 'Someone',
                fromUserPhotoURL: user.photoURL || '',
                toUserId: reel.authorId,
                postId: reel.id,
                read: false,
                createdAt: serverTimestamp()
            });
        }
      });
    } catch (error) {
      console.error("Error posting comment:", error);
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <div ref={ref} className="relative h-screen w-screen snap-start bg-black flex items-center justify-center overflow-hidden">
      {/* Video Content Placeholder */}
      <img 
        src={reel.imageUrl} 
        alt={reel.caption} 
        className="w-full h-full object-cover opacity-80"
        style={{ filter: reel.filter || 'none' }}
        onDoubleClick={handleLike}
        referrerPolicy="no-referrer"
      />
      
      {/* Visual Overlay */}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
      
      {/* Play Icon Hint */}
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <Play size={64} className="text-white/40" />
      </div>

      {/* Side Actions */}
      <div className="absolute right-4 bottom-32 flex flex-col items-center space-y-6">
        <div className="flex flex-col items-center">
          <motion.div 
            whileTap={{ scale: 0.9 }}
            onClick={() => onNavigateToProfile(reel.authorId)}
            className="w-12 h-12 rounded-full border-2 border-white overflow-hidden relative cursor-pointer active:scale-95 transition-transform"
          >
            <img src={authorProfile?.photoURL || ''} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-black rounded-full flex items-center justify-center border-2 border-white scale-75">
              <UserPlus size={10} className="text-white" />
            </div>
          </motion.div>
        </div>

        <div className="flex flex-col items-center">
          <motion.button 
            whileTap={{ scale: 0.7 }}
            onClick={handleLike}
            className={`p-3 rounded-full ${isLiked ? 'text-red-500' : 'text-white'}`}
          >
            <Heart size={32} fill={isLiked ? "currentColor" : "none"} strokeWidth={2.5} />
          </motion.button>
          <span className="text-[11px] font-black text-white uppercase tracking-wider">{likesCount.toLocaleString()}</span>
        </div>

        <div className="flex flex-col items-center">
          <motion.button 
            whileTap={{ scale: 0.7 }}
            onClick={() => setIsCommentsOpen(true)}
            className="p-3 text-white"
          >
            <MessageCircle size={32} strokeWidth={2.5} />
          </motion.button>
          <span className="text-[11px] font-black text-white uppercase tracking-wider">{commentsCount.toLocaleString()}</span>
        </div>

        <div className="flex flex-col items-center">
          <button className="p-3 text-white">
            <Share2 size={32} strokeWidth={2.5} />
          </button>
          <span className="text-[11px] font-black text-white uppercase tracking-wider">Share</span>
        </div>

        <div className="flex flex-col items-center">
          <motion.button 
            whileTap={{ scale: 0.7 }}
            onClick={handleSave}
            className={`p-3 rounded-full ${isSaved ? 'text-white' : 'text-white'}`}
          >
            <Bookmark size={32} fill={isSaved ? "currentColor" : "none"} strokeWidth={2.5} />
          </motion.button>
          <span className="text-[11px] font-black text-white uppercase tracking-wider">Save</span>
        </div>

        {user && user.uid === reel.authorId && (
          <>
            <div className="flex flex-col items-center">
              <motion.button 
                whileTap={{ scale: 0.7 }}
                onClick={() => setIsPromoGeneratorOpen(true)}
                className="p-3 text-yellow-400"
              >
                <Sparkles size={32} strokeWidth={2.5} />
              </motion.button>
              <span className="text-[11px] font-black text-white uppercase tracking-wider">Promo</span>
            </div>

            <div className="flex flex-col items-center">
              <motion.button 
                whileTap={{ scale: 0.7 }}
                onClick={async () => {
                  if (confirm("Archive this reel?")) {
                    try {
                      await updateDoc(doc(db, 'posts', reel.id), { isArchived: true });
                      alert("Reel archived!");
                    } catch (err) {
                      handleFirestoreError(err, OperationType.UPDATE, `posts/${reel.id}`);
                    }
                  }
                }}
                className="p-3 text-white"
              >
                <Grid size={32} strokeWidth={2.5} className="rotate-45" />
              </motion.button>
              <span className="text-[11px] font-black text-white uppercase tracking-wider">Archive</span>
            </div>
          </>
        )}

        <div className="flex flex-col items-center mt-4">
           <div className="w-10 h-10 rounded-full bg-zinc-800 border border-white/20 flex items-center justify-center animate-spin-slow">
              <Music size={18} className="text-white" />
           </div>
        </div>
      </div>

      {/* Caption Area */}
      <div className="absolute left-4 bottom-32 right-20 space-y-3">
        <div className="flex items-center space-x-2">
          <span 
            onClick={() => onNavigateToProfile(reel.authorId)}
            className="font-bold text-white text-lg cursor-pointer hover:underline underline-offset-4"
          >
            {reel.authorName}
          </span>
          <span className="px-2 py-0.5 bg-white/10 backdrop-blur-md rounded text-[9px] font-black text-white uppercase border border-white/10 tracking-widest leading-none">Creator</span>
        </div>
        <p className="text-sm text-zinc-100 line-clamp-2 leading-relaxed font-medium">
          {reel.caption || "Amazing vertical content coming your way!"}
        </p>

        {reel.tags && reel.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 py-1">
            {reel.tags.map(tag => (
              <span key={tag} className="text-[11px] font-black text-white/60 hover:text-white transition-colors cursor-pointer">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center space-x-2">
          <div className="bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full flex items-center space-x-2">
            <Music size={12} className="text-zinc-300" />
            <span className="text-xs font-bold text-zinc-300 italic">{reel.caption?.includes('🎵') ? reel.caption.split('🎵')[1] : 'Original Audio'}</span>
          </div>
          <div className="bg-yellow-400 px-3 py-1.5 rounded-full flex items-center space-x-1 shadow-lg shadow-yellow-900/40">
            <span className="text-[10px] font-black italic">$</span>
            <span className="text-xs font-black text-zinc-900">+{reel.earnings.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="absolute top-0 inset-x-0 h-1 bg-white/10 z-50">
        <div className="h-full w-1/3 bg-white" />
      </div>
      
      {/* Header Info */}
      <div className="absolute top-12 inset-x-0 px-6 flex justify-between items-center text-white pointer-events-none">
         <span className="text-xl font-black italic tracking-tighter shadow-black drop-shadow-lg">Reels</span>
         <div className="flex items-center space-x-1.5 bg-black/20 px-3 py-1.5 rounded-full backdrop-blur-sm">
            <Play size={10} fill="currentColor" />
            <span className="text-[10px] font-black uppercase tracking-widest">{reelViews?.toLocaleString() || '0'} VIEWS</span>
         </div>
      </div>

      {/* Comments Overlay */}
      <AnimatePresence>
        {isCommentsOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCommentsOpen(false)}
              className="absolute inset-0 bg-black/40 z-[60] backdrop-blur-[2px]"
            />
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute inset-x-0 bottom-0 h-[60vh] bg-white rounded-t-[40px] z-[70] flex flex-col"
            >
               <div className="p-6 flex items-center justify-between border-b border-zinc-50">
                  <div className="flex items-center space-x-3">
                    <h3 className="text-sm font-black uppercase tracking-[0.2em] text-zinc-900">Comments</h3>
                    <span className="px-2 py-0.5 bg-zinc-100 rounded text-[10px] font-black text-zinc-400">{comments.length}</span>
                  </div>
                  <button 
                    onClick={() => setIsCommentsOpen(false)}
                    className="p-2 bg-zinc-50 rounded-full text-zinc-400 hover:text-zinc-900 transition-colors"
                  >
                    <X size={20} />
                  </button>
               </div>

               <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
                 {comments.length > 0 ? (
                   comments.map((comment) => (
                     <div key={comment.id} className="flex space-x-3 group">
                       <div className="w-8 h-8 rounded-full bg-zinc-100 flex-shrink-0 overflow-hidden">
                         <img src={comment.userPhotoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                       </div>
                       <div className="flex-1 space-y-1">
                         <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-zinc-900">{comment.userName}</span>
                            <span className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider">{new Date(comment.createdAt).toLocaleDateString()}</span>
                         </div>
                         <p className="text-sm text-zinc-600 leading-relaxed">{comment.text}</p>
                       </div>
                     </div>
                   ))
                 ) : (
                   <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-30">
                     <MessageCircle size={48} strokeWidth={1} />
                     <p className="text-xs font-black uppercase tracking-widest">No words spoken yet</p>
                   </div>
                 )}
               </div>

               <div className="p-6 pt-2 bg-white border-t border-zinc-50">
                  <form 
                    onSubmit={handlePostComment}
                    className="flex items-center space-x-3 bg-zinc-50 p-2 pl-4 rounded-2xl border border-zinc-100"
                  >
                    <input 
                      type="text"
                      placeholder="Add authentic comment..."
                      className="flex-1 bg-transparent border-none text-sm focus:ring-0 placeholder:text-zinc-300 font-medium py-2"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                    />
                    <motion.button 
                      whileTap={{ scale: 0.9 }}
                      disabled={!newComment.trim() || isPosting}
                      className={`p-3 rounded-xl transition-all ${newComment.trim() ? 'bg-black text-white shadow-lg' : 'text-zinc-300 bg-zinc-100 cursor-not-allowed'}`}
                    >
                      {isPosting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    </motion.button>
                  </form>
               </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AIPromoGenerator 
        isOpen={isPromoGeneratorOpen}
        onClose={() => setIsPromoGeneratorOpen(false)}
        postContext={{
          id: reel.id,
          imageUrl: reel.imageUrl,
          caption: reel.caption
        }}
      />
    </div>
  );
};

export const ReelsFeedView: React.FC<{ onNavigateToProfile: (userId: string) => void }> = ({ onNavigateToProfile }) => {
  const { user } = useAuth();
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const fetchReels = async (isMore = false) => {
    if (!user) return;
    if (isMore && !hasMore) return;
    
    try {
      let q = query(
        collection(db, 'posts'),
        where('isReel', '==', true),
        where('isArchived', '==', false),
        orderBy('createdAt', 'desc'),
        limit(5)
      );

      if (isMore && lastVisible) {
        q = query(q, startAfter(lastVisible));
      }

      const querySnapshot = await getDocs(q);
      const newReels = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reel));

      if (isMore) {
        setReels(prev => [...prev, ...newReels]);
      } else {
        setReels(newReels);
      }

      setLastVisible(querySnapshot.docs[querySnapshot.docs.length - 1] || null);
      setHasMore(querySnapshot.docs.length === 5);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'posts/reels');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReels();
  }, []);

  if (loading && reels.length === 0) {
    return (
      <div className="h-screen w-screen bg-black flex flex-col items-center justify-center space-y-4">
        <Loader2 size={48} className="animate-spin text-zinc-800" strokeWidth={1} />
        <p className="text-zinc-700 text-xs font-black uppercase tracking-[0.3em]">Cinematic Loading</p>
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="h-screen w-screen bg-black flex flex-col items-center justify-center px-10 text-center space-y-6">
        <div className="w-24 h-24 bg-zinc-900 rounded-[40px] flex items-center justify-center text-zinc-800 border border-zinc-800/50 shadow-2xl">
          <Clapperboard size={54} strokeWidth={1} />
        </div>
        <div className="space-y-2">
           <h3 className="text-white font-black text-xl italic">Empty Stage</h3>
           <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest leading-loose">No vertical records found. Be the first to direct.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-y-scroll snap-y snap-mandatory bg-black">
      {reels.map((reel) => (
        <ReelItem key={reel.id} reel={reel} onNavigateToProfile={onNavigateToProfile} />
      ))}
      
      {hasMore && (
        <div className="h-screen w-screen flex items-center justify-center bg-black snap-start">
           <motion.div 
             animate={{ rotate: 360 }}
             transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
             className="w-10 h-10 border-4 border-zinc-800 border-t-white rounded-full"
           />
        </div>
      )}
      
      {/* Navigation Spacer - Ensure content doesn't get hidden behind bottom nav */}
      <div className="h-20 snap-start" />
    </div>
  );
};
