import React, { useEffect, useState } from 'react';
import { db, toggleLike, checkLikeStatus, toggleSave, checkSaveStatus, createOrGetChat, handleFirestoreError, OperationType } from '../lib/firebase';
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
  getDoc
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { PlusSquare, Loader2, Heart, MessageCircle, MessageSquare, Bookmark, CheckCircle2, Clapperboard, Play, Send } from 'lucide-react';
import { useInView } from 'react-intersection-observer';
import { StorySection } from './StorySection';
import { CommentsModal } from './CommentsModal';

interface Post {
  id: string;
  authorId: string;
  authorName: string;
  imageUrl: string;
  caption: string;
  tags?: string[];
  likesCount: number;
  commentsCount?: number;
  earnings: number;
  createdAt: any;
  isReel?: boolean;
  reelViews?: number;
  filter?: string;
}

interface ReelCardProps {
  reel: Post;
  onClick: () => void;
}

const ReelHighlightCard: React.FC<ReelCardProps> = ({ reel, onClick }) => {
  return (
    <motion.div 
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="flex-shrink-0 w-[140px] aspect-[9/16] bg-zinc-900 rounded-3xl relative overflow-hidden group cursor-pointer shadow-lg shadow-black/5"
    >
      <img 
        src={reel.imageUrl} 
        alt="" 
        className="w-full h-full object-cover opacity-80 group-hover:scale-110 transition-transform duration-500"
        style={{ filter: reel.filter || 'none' }}
        referrerPolicy="no-referrer"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      <div className="absolute bottom-3 left-3 right-3">
        <p className="text-[10px] text-white font-black italic truncate mb-1">@{reel.authorName}</p>
        <div className="flex items-center space-x-1">
          <Play size={8} fill="white" className="text-white" />
          <span className="text-[8px] font-black text-white uppercase tracking-tighter">{(reel.reelViews || 0).toLocaleString()}</span>
        </div>
      </div>
      <div className="absolute top-2 right-2 w-6 h-6 bg-white/10 backdrop-blur-md rounded-lg flex items-center justify-center border border-white/10">
        <Clapperboard size={12} className="text-white" />
      </div>
    </motion.div>
  );
};

const ReelsHighlight: React.FC<{ 
  onNavigateToReels: () => void;
  onNavigateToProfile: (userId: string) => void;
}> = ({ onNavigateToReels, onNavigateToProfile }) => {
  const { user } = useAuth();
  const [reels, setReels] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReels = async () => {
      if (!user) return;
      try {
        const q = query(
          collection(db, 'posts'),
          where('isReel', '==', true),
          orderBy('createdAt', 'desc'),
          limit(10)
        );
        const snap = await getDocs(q);
        const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post));
        setReels(list);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'posts/reels');
      } finally {
        setLoading(false);
      }
    };
    fetchReels();
  }, []);

  if (!loading && reels.length === 0) return null;

  return (
    <div className="py-4 space-y-4">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <Clapperboard size={16} />
          </div>
          <h3 className="text-sm font-black italic tracking-wide">Must Watch Reels</h3>
        </div>
        <button 
          onClick={onNavigateToReels}
          className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.15em] hover:opacity-70 transition-opacity"
        >
          View All
        </button>
      </div>

      <div className="flex space-x-4 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 snap-x">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex-shrink-0 w-[140px] aspect-[9/16] bg-zinc-100 rounded-3xl animate-pulse" />
          ))
        ) : (
          reels.map(reel => (
            <ReelHighlightCard 
              key={reel.id} 
              reel={reel} 
              onClick={onNavigateToReels} 
            />
          ))
        )}
      </div>
    </div>
  );
};

interface PostCardProps {
  post: Post;
  onNavigateToProfile: (userId: string) => void;
}

const PostCard: React.FC<PostCardProps> = ({ post, onNavigateToProfile }) => {
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [isLiking, setIsLiking] = useState(false);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [authorProfile, setAuthorProfile] = useState<{ photoURL?: string; isVerified?: boolean } | null>(null);

  useEffect(() => {
    const init = async () => {
      if (user) {
        const liked = await checkLikeStatus(user.uid, post.id);
        setIsLiked(liked);
        const saved = await checkSaveStatus(user.uid, post.id);
        setIsSaved(saved);
      }
      
      const authorRef = doc(db, 'users', post.authorId);
      const authorSnap = await getDoc(authorRef);
      if (authorSnap.exists()) {
        setAuthorProfile(authorSnap.data());
      }
    };
    init();
  }, [user, post.id, post.authorId]);

  const handleLike = async () => {
    if (!user || isLiking) return;
    setIsLiking(true);
    
    // Optimistic update
    const newIsLiked = !isLiked;
    setIsLiked(newIsLiked);
    setLikesCount(prev => newIsLiked ? prev + 1 : prev - 1);

    try {
      await toggleLike(user, post.id, isLiked);
    } catch (error) {
      // Rollback
      setIsLiked(isLiked);
      setLikesCount(prev => isLiked ? prev + 1 : prev - 1);
      console.error("Failed to toggle like:", error);
    } finally {
      setIsLiking(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    const newIsSaved = !isSaved;
    setIsSaved(newIsSaved);
    try {
      await toggleSave(user.uid, post.id, isSaved);
    } catch (error) {
      setIsSaved(isSaved);
      console.error("Failed to toggle save:", error);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-[24px] overflow-hidden border border-zinc-100 shadow-sm"
    >
      <div className="p-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div 
            onClick={() => onNavigateToProfile(post.authorId)}
            className="w-10 h-10 rounded-full bg-zinc-100 border border-zinc-50 flex items-center justify-center overflow-hidden italic cursor-pointer active:scale-95 transition-transform"
          >
            {authorProfile?.photoURL ? (
              <img src={authorProfile.photoURL} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <div className="w-full h-full bg-zinc-200" />
            )}
          </div>
          <div>
            <div 
              onClick={() => onNavigateToProfile(post.authorId)}
              className="text-sm font-bold tracking-tight cursor-pointer hover:underline flex items-center space-x-1"
            >
              <span>{post.authorName}</span>
              {authorProfile?.isVerified && (
                <CheckCircle2 size={14} className="text-blue-500" />
              )}
            </div>
            <div className="text-[11px] text-zinc-400 font-medium tracking-wide uppercase">Creator</div>
          </div>
        </div>
      </div>
      
      <div className="aspect-[4/5] bg-zinc-50 relative group" onDoubleClick={handleLike}>
        <img 
          src={post.imageUrl} 
          alt={post.caption} 
          className="w-full h-full object-cover"
          style={{ filter: post.filter || 'none' }}
          referrerPolicy="no-referrer"
        />
        <div className="absolute top-4 right-4 earnings-tag shadow-xl">
          +${post.earnings.toFixed(2)}
        </div>
        
        {/* Heart Animation on Double Tap */}
        <AnimatePresence>
          {isLiking && (
            <motion.div 
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1.5, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <Heart size={80} fill="#ef4444" className="text-red-500 drop-shadow-2xl" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-5 text-zinc-900">
            <motion.button 
              whileTap={{ scale: 0.8 }}
              onClick={handleLike}
              className={`transition-colors ${isLiked ? 'text-red-500' : 'hover:scale-110'}`}
            >
              <Heart size={26} fill={isLiked ? "currentColor" : "none"} />
            </motion.button>
            <button 
              onClick={() => setIsCommentsOpen(true)}
              className="hover:scale-110 transition-transform flex items-center space-x-1"
            >
              <MessageSquare size={26} />
              {commentsCount > 0 && <span className="text-xs font-black">{commentsCount}</span>}
            </button>
            <button 
              onClick={async () => {
                if (user) {
                  try {
                    await createOrGetChat(user.uid, post.authorId);
                    alert("Chat initiated! Head to messages to see the conversation.");
                  } catch (error) {
                    handleFirestoreError(error, OperationType.WRITE, 'chats');
                  }
                }
              }}
              className="hover:scale-110 transition-transform"
            >
              <Send size={26} />
            </button>
          </div>
          <div className="flex items-center space-x-4">
            <motion.button
              whileTap={{ scale: 0.8 }}
              onClick={handleSave}
              className={`transition-colors ${isSaved ? 'text-black' : 'text-zinc-300 hover:text-black'}`}
            >
              <Bookmark size={26} fill={isSaved ? "currentColor" : "none"} />
            </motion.button>
            <div className="text-xs font-black tracking-wider text-zinc-900 uppercase">
              {likesCount.toLocaleString()} LIKES
            </div>
          </div>
        </div>
        
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-zinc-800">
            <span 
              onClick={() => onNavigateToProfile(post.authorId)}
              className="font-bold mr-2 text-black cursor-pointer hover:underline"
            >
              {post.authorName}
            </span>
            {post.caption}
          </p>
          
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {post.tags.map(tag => (
                <span key={tag} className="text-[12px] font-bold text-zinc-400 hover:text-black cursor-pointer transition-colors">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isCommentsOpen && (
          <CommentsModal 
            postId={post.id} 
            postAuthorId={post.authorId}
            onClose={() => setIsCommentsOpen(false)}
            onCommentAdded={(count) => setCommentsCount(count)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

interface FeedViewProps {
  type: 'forYou' | 'following';
  onNavigateToProfile: (userId: string) => void;
  onNavigateToReels: () => void;
}

export const FeedView: React.FC<FeedViewProps> = ({ type, onNavigateToProfile, onNavigateToReels }) => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);
  
  const { ref, inView } = useInView({
    threshold: 0.1,
  });

  const fetchPosts = async (isMore = false) => {
    if (!user) return;
    if (isMore && (!hasMore || loadingMore)) return;
    if (!isMore && loading) return;

    if (isMore) setLoadingMore(true);
    else setLoading(true);

    try {
      let q;
      if (type === 'forYou') {
        q = query(
          collection(db, 'posts'),
          where('isReel', '==', false),
          where('isArchived', '==', false),
          orderBy('createdAt', 'desc'),
          limit(5)
        );
      } else {
        // 'following' feed
        if (!user) {
          setHasMore(false);
          return;
        }
        
        q = query(
          collection(db, 'posts'),
          where('isReel', '==', false),
          where('isArchived', '==', false),
          where('authorId', '!=', user.uid),
          orderBy('authorId'),
          orderBy('createdAt', 'desc'),
          limit(5)
        );
      }

      if (isMore && lastVisible) {
        q = query(q, startAfter(lastVisible));
      }

      const querySnapshot = await getDocs(q);
      const newPosts: Post[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data() as any;
        newPosts.push({ id: doc.id, ...data } as Post);
      });

      if (isMore) {
        setPosts(prev => [...prev, ...newPosts]);
      } else {
        setPosts(newPosts);
      }

      const lastDoc = querySnapshot.docs[querySnapshot.docs.length - 1];
      setLastVisible(lastDoc || null);
      setHasMore(querySnapshot.docs.length === 5);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'posts');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    setPosts([]);
    setLastVisible(null);
    setHasMore(true);
    fetchPosts();
  }, [type, user]);

  useEffect(() => {
    if (inView && hasMore && !loadingMore && !loading) {
      fetchPosts(true);
    }
  }, [inView]);

  if (loading && posts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="animate-spin text-zinc-300" size={32} />
        <p className="text-zinc-400 text-sm font-medium">Loading your feed...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-4 px-4 pb-20">
      {type === 'forYou' && <StorySection onNavigateToProfile={onNavigateToProfile} />}
      
      {type === 'forYou' && (
        <ReelsHighlight 
          onNavigateToReels={onNavigateToReels} 
          onNavigateToProfile={onNavigateToProfile} 
        />
      )}

      {posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-10 text-center space-y-6">
          <div className="w-20 h-20 bg-white rounded-3xl shadow-sm border border-zinc-50 flex items-center justify-center text-zinc-100">
            <PlusSquare size={40} />
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-zinc-900">No posts yet</h3>
            <p className="text-sm text-zinc-500 leading-relaxed">
              {type === 'forYou' 
                ? "The world is waiting for the first SocialEarn post. Why not be the first to share?"
                : "Follow some creators to see their latest posts here pulse in your feed."}
            </p>
          </div>
        </div>
      ) : (
        posts.map((post) => (
          <PostCard key={post.id} post={post} onNavigateToProfile={onNavigateToProfile} />
        ))
      )}

      {hasMore && (
        <div ref={ref} className="py-10 flex items-center justify-center">
          <Loader2 className="animate-spin text-zinc-200" size={24} />
        </div>
      )}
    </div>
  );
};
