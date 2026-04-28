import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronLeft, ChevronRight, Volume2, VolumeX, MoreVertical, Heart, MessageCircle, Send, Film } from 'lucide-react';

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

interface StoryViewerProps {
  stories: Story[];
  initialIndex: number;
  onClose: () => void;
}

export const StoryViewer: React.FC<StoryViewerProps> = ({ stories, initialIndex, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isLiked, setIsLiked] = useState(false);
  const [direction, setDirection] = useState(0); // -1 for left, 1 for right
  const [showCommentInput, setShowCommentInput] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRequestRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number | null>(null);

  const currentStory = stories[currentIndex];
  const isVideo = currentStory.mediaType === 'video';
  const DEFAULT_IMAGE_DURATION = 5000;
  const VIDEO_DURATION = 15000; 
  const [currentDuration, setCurrentDuration] = useState(isVideo ? VIDEO_DURATION : DEFAULT_IMAGE_DURATION);

  useEffect(() => {
    setProgress(0);
    startTimeRef.current = Date.now();
    pausedAtRef.current = null;
    setIsPaused(false);
    setIsLiked(false);
    setShowCommentInput(false);
    
    if (isVideo) {
      setCurrentDuration(VIDEO_DURATION);
    } else {
      setCurrentDuration(DEFAULT_IMAGE_DURATION);
    }

    startProgress();
    return () => stopProgress();
  }, [currentIndex]);

  const startProgress = () => {
    const animate = () => {
      if (isPaused || !startTimeRef.current) return;

      const now = Date.now();
      const elapsed = now - startTimeRef.current;
      const newProgress = (elapsed / currentDuration) * 100;

      if (newProgress >= 100) {
        handleNext();
      } else {
        setProgress(newProgress);
        progressRequestRef.current = requestAnimationFrame(animate);
      }
    };
    progressRequestRef.current = requestAnimationFrame(animate);
  };

  const stopProgress = () => {
    if (progressRequestRef.current) {
      cancelAnimationFrame(progressRequestRef.current);
    }
  };

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setDirection(1);
      setCurrentIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setDirection(-1);
      setCurrentIndex(prev => prev - 1);
    } else {
      setProgress(0);
      startTimeRef.current = Date.now();
      pausedAtRef.current = null;
    }
  };

  const togglePause = () => {
    if (!isPaused) {
      pausedAtRef.current = Date.now();
      setIsPaused(true);
      stopProgress();
      if (videoRef.current) videoRef.current.pause();
    } else {
      if (pausedAtRef.current && startTimeRef.current) {
        const pauseDuration = Date.now() - pausedAtRef.current;
        startTimeRef.current += pauseDuration;
      }
      setIsPaused(false);
      startProgress();
      if (videoRef.current) videoRef.current.play();
    }
  };

  const handleVideoMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const video = e.currentTarget;
    if (video.duration) {
      setCurrentDuration(video.duration * 1000);
    }
  };

  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? '100%' : '-100%',
      opacity: 0,
      scale: 0.8
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      transition: {
        x: { type: 'spring', stiffness: 300, damping: 30 },
        opacity: { duration: 0.2 }
      }
    },
    exit: (direction: number) => ({
      x: direction < 0 ? '100%' : '-100%',
      opacity: 0,
      scale: 0.8,
      transition: {
        x: { type: 'spring', stiffness: 300, damping: 30 },
        opacity: { duration: 0.2 }
      }
    })
  };

  const toggleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsLiked(!isLiked);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.share) {
      navigator.share({
        title: `Story by @${currentStory.authorName}`,
        text: currentStory.caption || 'Check out this story on SocialEarn!',
        url: window.location.href,
      });
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[300] bg-black flex flex-col md:inset-4 md:rounded-3xl overflow-hidden"
    >
      {/* Top Controls & Progress Bars */}
      <div className="absolute top-0 inset-x-0 p-4 z-50 bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex space-x-1 mb-4">
          {stories.map((_, index) => (
            <div key={index} className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
              <div 
                className="h-full bg-white transition-all duration-100 ease-linear"
                style={{ 
                  width: index === currentIndex ? `${progress}%` : index < currentIndex ? '100%' : '0%' 
                }}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img 
              src={currentStory.authorPhotoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentStory.authorId}`} 
              className="w-10 h-10 rounded-full border border-white/20"
              alt=""
            />
            <div>
              <p className="text-white text-sm font-bold italic">@{currentStory.authorName}</p>
              <p className="text-white/60 text-[10px] uppercase tracking-widest font-black">
                {new Date(currentStory.createdAt?.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {isVideo && (
              <button 
                onClick={(e) => { e.stopPropagation(); setIsMuted(!isMuted); }} 
                className="text-white p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
            )}
            <button 
              onClick={(e) => { e.stopPropagation(); onClose(); }} 
              className="text-white p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <X size={24} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Carousel */}
      <div className="flex-1 relative bg-zinc-950 overflow-hidden flex items-center justify-center">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentIndex}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={1}
            onDragEnd={(_, info) => {
              if (info.offset.x > 100) {
                handlePrevious();
              } else if (info.offset.x < -100) {
                handleNext();
              }
            }}
            onMouseDown={() => setIsPaused(true)}
            onMouseUp={() => setIsPaused(false)}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            className="absolute inset-0 flex items-center justify-center"
          >
            {isVideo ? (
              <video
                ref={videoRef}
                src={currentStory.mediaUrl}
                className="w-full h-full object-contain"
                autoPlay
                muted={isMuted}
                playsInline
                onLoadedMetadata={handleVideoMetadata}
                onEnded={handleNext}
              />
            ) : (
              <img 
                src={currentStory.mediaUrl} 
                className="w-full h-full object-contain"
                alt=""
              />
            )}

            {/* Story Caption Overlay */}
            {currentStory.caption && (
              <div className="absolute bottom-32 inset-x-8 text-center">
                <div className="inline-block bg-black/40 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 max-w-sm mx-auto shadow-2xl">
                  <p className="text-white text-sm font-medium leading-relaxed">
                    {currentStory.caption}
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Overlays/Buttons (Visible on desktop, click zones on mobile) */}
        <div className="absolute inset-y-0 left-0 w-20 flex items-center justify-center z-50 pointer-events-none md:pointer-events-auto group">
          <button 
            onClick={(e) => { e.stopPropagation(); handlePrevious(); }}
            className="w-12 h-12 flex items-center justify-center bg-black/20 backdrop-blur-sm rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto"
          >
            <ChevronLeft size={24} />
          </button>
        </div>
        <div className="absolute inset-y-0 right-0 w-20 flex items-center justify-center z-50 pointer-events-none md:pointer-events-auto group">
          <button 
            onClick={(e) => { e.stopPropagation(); handleNext(); }}
            className="w-12 h-12 flex items-center justify-center bg-black/20 backdrop-blur-sm rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto"
          >
            <ChevronRight size={24} />
          </button>
        </div>

        {/* Mobile Tap Zones */}
        <div className="absolute inset-0 flex md:hidden">
          <div className="w-1/4 h-full cursor-pointer" onClick={(e) => { e.stopPropagation(); handlePrevious(); }} />
          <div className="w-1/2 h-full cursor-default" onClick={(e) => { e.stopPropagation(); togglePause(); }} />
          <div className="w-1/4 h-full cursor-pointer" onClick={(e) => { e.stopPropagation(); handleNext(); }} />
        </div>
      </div>

      {/* Bottom Interactions */}
      <div className="p-6 safe-bottom bg-gradient-to-t from-black/80 via-black/40 to-transparent absolute bottom-0 inset-x-0 z-50">
          <div className="flex items-center space-x-4 max-w-lg mx-auto">
              <div className="flex-1 relative">
                <input 
                  type="text" 
                  placeholder="Send a message..." 
                  className="w-full h-12 bg-white/10 backdrop-blur-md rounded-full px-6 text-white text-sm placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-white/20 border border-white/10"
                />
              </div>
              
              <div className="flex items-center space-x-3">
                <button 
                  onClick={toggleLike}
                  className={`p-3 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 transition-all active:scale-125 ${isLiked ? 'text-red-500' : 'text-white'}`}
                >
                  <Heart size={20} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
                <button 
                  onClick={() => setShowCommentInput(true)}
                  className="p-3 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 text-white transition-all active:scale-110"
                >
                  <MessageCircle size={20} />
                </button>
                <button 
                  onClick={handleShare}
                  className="p-3 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 text-white transition-all active:scale-110"
                >
                  <Send size={20} />
                </button>
              </div>
          </div>
      </div>
    </motion.div>
  );
};
