import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, User, Loader2, MessageCircle } from 'lucide-react';
import { db } from '../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  doc, 
  runTransaction, 
  increment 
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userPhotoURL: string;
  text: string;
  createdAt: any;
}

interface CommentsModalProps {
  postId: string;
  postAuthorId: string;
  onClose: () => void;
  onCommentAdded: (count: number) => void;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({ postId, postAuthorId, onClose, onCommentAdded }) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const commentsRef = collection(db, 'posts', postId, 'comments');
    const q = query(commentsRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Comment[];
      setComments(list);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching comments:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [postId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [comments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim() || submitting) return;

    setSubmitting(true);
    const commentText = newComment.trim();
    setNewComment('');

    try {
      await runTransaction(db, async (transaction) => {
        const postRef = doc(db, 'posts', postId);
        const postSnap = await transaction.get(postRef);
        
        if (!postSnap.exists()) throw new Error("Post not found");

        const commentsRef = collection(db, 'posts', postId, 'comments');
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

        // Trigger callback with new count
        const newCount = (postSnap.data()?.commentsCount || 0) + 1;
        onCommentAdded(newCount);

        // Add notification if not commenting on own post
        if (postAuthorId !== user.uid) {
            const notifRef = doc(collection(db, 'notifications'));
            transaction.set(notifRef, {
                type: 'comment',
                fromUserId: user.uid,
                fromUserName: user.displayName || 'Someone',
                fromUserPhotoURL: user.photoURL || '',
                toUserId: postAuthorId,
                postId: postId,
                read: false,
                createdAt: serverTimestamp()
            });
        }
      });
      
      // Update local state count if needed, though FeedView will get it from PostCard update if we pass it back
      // Actually FeedView has the post list in state, so we might need to update it there too.
      // But PostCard has its own local state for likes, we can do the same for comments.
    } catch (error) {
      console.error("Error posting comment:", error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 z-[200] flex items-end justify-center md:items-center px-0 md:px-4"
      onClick={onClose}
    >
      <motion.div 
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="w-full max-w-lg bg-white rounded-t-[32px] md:rounded-[32px] overflow-hidden flex flex-col h-[80vh] md:h-[600px] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-zinc-100 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <MessageCircle size={20} className="text-zinc-900" />
            <h3 className="text-lg font-black italic">Comments</h3>
          </div>
          <button 
            onClick={onClose}
            className="p-2 bg-zinc-50 hover:bg-zinc-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-5 space-y-6"
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full space-y-4">
              <Loader2 className="animate-spin text-zinc-300" size={32} />
              <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Loading conversations...</p>
            </div>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-4 px-10">
              <div className="w-16 h-16 bg-zinc-50 rounded-2xl flex items-center justify-center text-zinc-100">
                <MessageCircle size={32} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-900">No comments yet</h4>
                <p className="text-xs text-zinc-400 mt-1">Start the conversation by sharing your thoughts!</p>
              </div>
            </div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="flex space-x-4">
                <div className="w-8 h-8 rounded-full bg-zinc-100 overflow-hidden shrink-0 border border-zinc-50">
                  {comment.userPhotoURL ? (
                    <img src={comment.userPhotoURL} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <User size={16} className="w-full h-full p-2 text-zinc-300" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-black italic">{comment.userName}</span>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-tight">
                       {comment.createdAt ? new Date(comment.createdAt.seconds * 1000).toLocaleDateString() : 'Just now'}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-700 leading-relaxed bg-zinc-50 p-3 rounded-2xl rounded-tl-none inline-block">
                    {comment.text}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-5 border-t border-zinc-100 bg-white">
          <form onSubmit={handleSubmit} className="relative">
            <input 
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              className="w-full h-14 pl-5 pr-14 bg-zinc-50 border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/10 placeholder:text-zinc-400 font-medium italic"
            />
            <button 
              type="submit"
              disabled={!newComment.trim() || submitting}
              className="absolute right-2 top-2 w-10 h-10 bg-indigo-500 text-white rounded-xl flex items-center justify-center hover:bg-indigo-600 transition-colors disabled:bg-zinc-200 disabled:text-zinc-400"
            >
              {submitting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Send size={18} />
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
};
