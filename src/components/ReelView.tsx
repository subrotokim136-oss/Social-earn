import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clapperboard, Play, Loader2, CheckCircle2, Music, Video, X, Upload, Scissors, Clock, Volume2, Wand2, ChevronLeft, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, storage } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

export const ReelView: React.FC = () => {
    const { user } = useAuth();
    const [videoUrl, setVideoUrl] = useState('');
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [musicName, setMusicName] = useState('');
    const [selectedMusic, setSelectedMusic] = useState<{ id: string, name: string, artist: string, url: string } | null>(null);
    const [soundEffects, setSoundEffects] = useState<{ id: string, name: string, volume: number }[]>([]);
    const [showMusicLibrary, setShowMusicLibrary] = useState(false);
    const [showSFXLibrary, setShowSFXLibrary] = useState(false);
    
    const MOCK_MUSIC_LIBRARY = [
        { id: '1', name: 'Midnight City', artist: 'Neon Dreams', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', duration: '3:45' },
        { id: '2', name: 'Golden Hour', artist: 'Soul Voyage', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', duration: '4:12' },
        { id: '3', name: 'Cyberpunk Pulse', artist: 'Glitch Master', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', duration: '2:58' },
        { id: '4', name: 'Ocean Breeze', artist: 'Nature Echo', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3', duration: '5:20' },
        { id: '5', name: 'Urban Hustle', artist: 'City Beat', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3', duration: '3:15' },
    ];

    const MOCK_SFX_LIBRARY = [
        { id: 'sfx1', name: 'Whoosh', icon: '💨' },
        { id: 'sfx2', name: 'Sparkle', icon: '✨' },
        { id: 'sfx3', name: 'Glitch', icon: '👾' },
        { id: 'sfx4', name: 'Boom', icon: '💥' },
        { id: 'sfx5', name: 'Camera Click', icon: '📸' },
        { id: 'sfx6', name: 'Laughter', icon: '😂' },
        { id: 'sfx7', name: 'Wind', icon: '🌬️' },
        { id: 'sfx8', name: 'Notification', icon: '🔔' },
    ];

    const [musicVolume, setMusicVolume] = useState(100);
    const [soundEffectVolume, setSoundEffectVolume] = useState(100);
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [success, setSuccess] = useState(false);
    const [duration, setDuration] = useState(0);
    const [startTime, setStartTime] = useState(0);
    const [endTime, setEndTime] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);

    const [showPreview, setShowPreview] = useState(false);
    const [previewVideoUrl, setPreviewVideoUrl] = useState('');
    const previewVideoRef = useRef<HTMLVideoElement>(null);

    const handlePreview = () => {
        if (!videoUrl) return;
        setShowPreview(true);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setVideoFile(file);
            const url = URL.createObjectURL(file);
            setVideoUrl(url);
            setPreviewVideoUrl(url);
            
            // Get video duration
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.onloadedmetadata = () => {
                setDuration(video.duration);
                setEndTime(video.duration);
            };
            video.src = url;
        }
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    const handleAddTag = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && tagInput.trim()) {
            e.preventDefault();
            const newTag = tagInput.trim().replace(/^#/, '');
            if (!tags.includes(newTag) && tags.length < 10) {
                setTags([...tags, newTag]);
            }
            setTagInput('');
        }
    };

    const removeTag = (tagToRemove: string) => {
        setTags(tags.filter(t => t !== tagToRemove));
    };

    const addSFX = (sfx: typeof MOCK_SFX_LIBRARY[0]) => {
        if (soundEffects.length < 5) {
            setSoundEffects([...soundEffects, { id: `${sfx.id}_${Date.now()}`, name: sfx.name, volume: 100 }]);
        }
    };

    const removeSFX = (id: string) => {
        setSoundEffects(soundEffects.filter(s => s.id !== id));
    };

    const updateSFXVolume = (id: string, volume: number) => {
        setSoundEffects(soundEffects.map(s => s.id === id ? { ...s, volume } : s));
    };

    const handleCreateReel = async () => {
        if (!user || !videoFile) return;
        setLoading(true);
        setUploadProgress(0);

        try {
            // 1. Upload to Firebase Storage with progress
            const storagePath = `reels/${user.uid}/${Date.now()}_${videoFile.name}`;
            const storageRef = ref(storage, storagePath);
            const uploadTask = uploadBytesResumable(storageRef, videoFile);

            const downloadUrl = await new Promise<string>((resolve, reject) => {
                uploadTask.on('state_changed', 
                    (snapshot) => {
                        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                        setUploadProgress(progress);
                    }, 
                    (error) => reject(error), 
                    async () => {
                        const url = await getDownloadURL(uploadTask.snapshot.ref);
                        resolve(url);
                    }
                );
            });

            // 2. Save to Firestore
            const reelMusicName = selectedMusic?.name || musicName || 'Original Sound';
            const sfxSummary = soundEffects.map(s => s.name).join(', ');

            await addDoc(collection(db, 'posts'), {
                authorId: user.uid,
                authorName: user.displayName || 'Anonymous',
                imageUrl: downloadUrl,
                caption: `🎵 ${reelMusicName} ${sfxSummary ? `✨ ${sfxSummary}` : ''}`,
                musicName: reelMusicName,
                soundEffectName: sfxSummary,
                musicVolume,
                soundEffectsData: soundEffects, // Storing layered data
                tags,
                likesCount: Math.floor(Math.random() * 5000),
                earnings: Math.random() * 50,
                reelViews: Math.floor(Math.random() * 20000),
                createdAt: serverTimestamp(),
                isReel: true,
                trimStart: startTime,
                trimEnd: endTime
            });

            setSuccess(true);
            setVideoUrl('');
            setVideoFile(null);
            setMusicName('');
            setSelectedMusic(null);
            setSoundEffects([]);
            setMusicVolume(100);
            setTags([]);
            setUploadProgress(0);
        } catch (error) {
            console.error("Error creating reel:", error);
            alert("Failed to publish reel.");
        } finally {
            setLoading(false);
            setTimeout(() => setSuccess(false), 3000);
        }
    };

    useEffect(() => {
        if (videoRef.current && videoUrl) {
            videoRef.current.currentTime = startTime;
        }
    }, [startTime, videoUrl]);

    const formatTime = (time: number) => {
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] px-10 text-center space-y-6">
                <div className="w-20 h-20 bg-zinc-50 rounded-[28px] flex items-center justify-center text-zinc-200">
                    <Clapperboard size={40} />
                </div>
                <div className="space-y-2">
                    <h3 className="font-bold text-lg">Join the Show</h3>
                    <p className="text-sm text-zinc-500">Sign in to share reels and start earning from every view.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 pb-24 space-y-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="space-y-2">
                <div className="flex items-center space-x-2">
                   <div className="px-3 py-1 bg-black text-white text-[10px] font-black uppercase tracking-widest rounded-full">Pro</div>
                   <h2 className="text-3xl font-black tracking-tight">Post Reel</h2>
                </div>
                <p className="text-zinc-500 text-sm">₹100-200 per 1k views once eligible.</p>
            </div>

            <div className="space-y-6">
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    accept="video/*" 
                    className="hidden" 
                />

                <div className="space-y-4">
                    <div 
                        onClick={!videoUrl ? triggerFileInput : undefined}
                        className={`aspect-[9/16] bg-zinc-950 rounded-[40px] border-4 border-zinc-100 shadow-2xl relative overflow-hidden group ${!videoUrl ? 'cursor-pointer active:scale-[0.98]' : ''}`}
                    >
                        {videoUrl ? (
                            <div className="w-full h-full relative">
                                <video 
                                    ref={videoRef}
                                    src={videoUrl} 
                                    className="w-full h-full object-cover" 
                                    autoPlay 
                                    muted 
                                    loop 
                                    onTimeUpdate={(e) => {
                                        const video = e.currentTarget;
                                        if (video.currentTime >= endTime) {
                                            video.currentTime = startTime;
                                        }
                                    }}
                                />
                                
                                {loading && (
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center space-y-4 px-10">
                                        <div className="relative w-24 h-24">
                                            <svg className="w-full h-full transform -rotate-90">
                                                <circle
                                                    cx="48"
                                                    cy="48"
                                                    r="40"
                                                    stroke="currentColor"
                                                    strokeWidth="8"
                                                    fill="transparent"
                                                    className="text-white/10"
                                                />
                                                <circle
                                                    cx="48"
                                                    cy="48"
                                                    r="40"
                                                    stroke="currentColor"
                                                    strokeWidth="8"
                                                    fill="transparent"
                                                    strokeDasharray={251.2}
                                                    strokeDashoffset={251.2 * (1 - uploadProgress / 100)}
                                                    className="text-white transition-all duration-300"
                                                />
                                            </svg>
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <span className="text-xl font-black text-white">{Math.round(uploadProgress)}%</span>
                                            </div>
                                        </div>
                                        <p className="text-white text-xs font-bold uppercase tracking-widest animate-pulse">Uploading...</p>
                                    </div>
                                )}

                                {!loading && (
                                    <div className="absolute top-4 right-4 flex space-x-2">
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); triggerFileInput(); }}
                                            className="bg-white/90 backdrop-blur-md p-2 rounded-xl text-black hover:bg-white transition-colors shadow-lg"
                                        >
                                            <Upload size={16} />
                                        </button>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); setVideoUrl(''); setVideoFile(null); }}
                                            className="bg-black/60 backdrop-blur-md p-2 rounded-xl text-white hover:bg-black transition-colors"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4 text-zinc-600">
                                <div className="w-16 h-16 bg-zinc-900 rounded-3xl flex items-center justify-center text-zinc-400 group-hover:text-white transition-colors">
                                    <Video size={32} strokeWidth={1.5} />
                                </div>
                                <div className="text-center space-y-1">
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em]">Tap to Upload</p>
                                    <p className="text-[9px] text-zinc-600 font-medium">from your gallery</p>
                                </div>
                            </div>
                        )}
                        
                        {!loading && videoUrl && (
                            <div className="absolute bottom-6 left-6 right-6 p-4 bg-black/40 backdrop-blur-md rounded-2xl border border-white/10">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center space-x-2">
                                        <Scissors size={14} className="text-white" />
                                        <span className="text-[10px] font-black text-white uppercase tracking-wider">Trim Selection</span>
                                    </div>
                                    <div className="text-[10px] font-black text-white bg-white/20 px-2 py-0.5 rounded uppercase">
                                        {formatTime(endTime - startTime)}s
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-[8px] font-black text-white/40 uppercase tracking-tighter">
                                            <span>Start: {formatTime(startTime)}</span>
                                            <span>End: {formatTime(endTime)}</span>
                                        </div>
                                        <div className="relative h-2 bg-white/10 rounded-full">
                                            <input 
                                                type="range"
                                                min={0}
                                                max={duration}
                                                step={0.1}
                                                value={startTime}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value);
                                                    setStartTime(Math.min(val, endTime - 0.5));
                                                }}
                                                className="absolute inset-0 w-full opacity-0 cursor-pointer z-10"
                                            />
                                            <input 
                                                type="range"
                                                min={0}
                                                max={duration}
                                                step={0.1}
                                                value={endTime}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value);
                                                    setEndTime(Math.max(val, startTime + 0.5));
                                                }}
                                                className="absolute inset-0 w-full opacity-0 cursor-pointer z-20"
                                            />
                                            {/* Track indicator */}
                                            <div 
                                                className="absolute h-full bg-indigo-500 rounded-full"
                                                style={{ 
                                                    left: `${(startTime / duration) * 100}%`, 
                                                    right: `${100 - (endTime / duration) * 100}%` 
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {loading && (
                            <div className="absolute bottom-6 left-6 right-6">
                                <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                                    <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: `${uploadProgress}%` }}
                                        className="h-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]" 
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="space-y-5 bg-white p-6 rounded-[32px] border border-zinc-100 shadow-sm">
                        <div className="flex items-center justify-between">
                             <div className="flex items-center space-x-2">
                                 <div className="w-8 h-8 bg-zinc-900 rounded-xl flex items-center justify-center text-white">
                                     <Volume2 size={16} />
                                 </div>
                                 <span className="text-xs font-black text-zinc-900 uppercase tracking-widest">Audio Mix</span>
                             </div>
                             <div className="px-3 py-1 bg-zinc-100 rounded-lg text-[10px] font-black text-zinc-400 uppercase tracking-tight">Studio Mode</div>
                        </div>
                        
                        <div className="space-y-6">
                            <div className="space-y-3">
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center space-x-2">
                                        <Music size={14} className="text-zinc-400" />
                                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Main Track: {selectedMusic?.name || musicName || 'Original'}</span>
                                    </div>
                                    <span className="text-[10px] font-black text-zinc-900 italic bg-zinc-50 px-2 py-0.5 rounded">{musicVolume}%</span>
                                </div>
                                <div className="relative group">
                                    <input 
                                        type="range"
                                        min="0"
                                        max="100"
                                        value={musicVolume}
                                        onChange={(e) => setMusicVolume(parseInt(e.target.value))}
                                        className="w-full h-2 bg-zinc-100 rounded-full appearance-none cursor-pointer accent-black"
                                    />
                                    <div 
                                        className="absolute top-0 left-0 h-2 bg-black rounded-full pointer-events-none transition-all duration-300"
                                        style={{ width: `${musicVolume}%` }}
                                    />
                                </div>
                            </div>

                            {soundEffects.length > 0 && (
                                <div className="space-y-4">
                                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Layered Effects</label>
                                    <div className="space-y-4">
                                        {soundEffects.map((sfx) => (
                                            <div key={sfx.id} className="space-y-2">
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center space-x-2">
                                                        <Wand2 size={12} className="text-indigo-400" />
                                                        <span className="text-[10px] font-bold text-zinc-700">{sfx.name}</span>
                                                        <button onClick={() => removeSFX(sfx.id)} className="text-zinc-300 hover:text-red-500 transition-colors">
                                                            <X size={12} />
                                                        </button>
                                                    </div>
                                                    <span className="text-[10px] font-black text-indigo-600 italic bg-indigo-50 px-2 py-0.5 rounded">{sfx.volume}%</span>
                                                </div>
                                                <div className="relative group">
                                                    <input 
                                                        type="range"
                                                        min="0"
                                                        max="100"
                                                        value={sfx.volume}
                                                        onChange={(e) => updateSFXVolume(sfx.id, parseInt(e.target.value))}
                                                        className="w-full h-1.5 bg-zinc-100 rounded-full appearance-none cursor-pointer accent-indigo-500"
                                                    />
                                                    <div 
                                                        className="absolute top-0 left-0 h-1.5 bg-indigo-500 rounded-full pointer-events-none transition-all duration-300"
                                                        style={{ width: `${sfx.volume}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between ml-1">
                                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">Music</label>
                                <button 
                                    onClick={() => setShowMusicLibrary(true)}
                                    className="text-[10px] font-black text-indigo-600 hover:text-indigo-700 flex items-center space-x-1"
                                >
                                    <Plus size={12} />
                                    <span>Browse Library</span>
                                </button>
                            </div>
                            <div className="relative">
                                <Music size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" />
                                <input 
                                    type="text"
                                    value={selectedMusic ? `${selectedMusic.name} - ${selectedMusic.artist}` : musicName}
                                    onChange={(e) => {
                                        setMusicName(e.target.value);
                                        if (selectedMusic) setSelectedMusic(null);
                                    }}
                                    placeholder="Enter song name or browse..."
                                    className="w-full h-14 pl-12 pr-5 bg-zinc-50 border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-black/5 italic"
                                />
                                {selectedMusic && (
                                    <button 
                                        onClick={() => setSelectedMusic(null)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-300 hover:text-zinc-500"
                                    >
                                        <X size={16} />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between ml-1">
                                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">Sound Effects</label>
                                <button 
                                    onClick={() => setShowSFXLibrary(true)}
                                    className="text-[10px] font-black text-indigo-600 hover:text-indigo-700 flex items-center space-x-1"
                                >
                                    <Plus size={12} />
                                    <span>Browse FX</span>
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-2 px-1">
                                {MOCK_SFX_LIBRARY.slice(0, 5).map(sfx => (
                                    <button
                                        key={sfx.id}
                                        onClick={() => addSFX(sfx)}
                                        className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1"
                                    >
                                        <span>{sfx.icon}</span>
                                        <span>{sfx.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] ml-1">Tags (Enter)</label>
                        <div className="space-y-3">
                            <input 
                                type="text"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={handleAddTag}
                                placeholder="Viral, Dance, Crypto..."
                                className="w-full h-14 px-5 bg-zinc-50 border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-black/5"
                            />
                            {tags.length > 0 && (
                                <div className="flex flex-wrap gap-2 px-1">
                                    {tags.map(tag => (
                                        <div 
                                            key={tag}
                                            className="px-3 py-1.5 bg-zinc-100 text-zinc-600 rounded-lg text-xs font-bold flex items-center space-x-1 animate-in zoom-in-95"
                                        >
                                            <span>#{tag}</span>
                                            <button onClick={() => removeTag(tag)} className="hover:text-black">
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <motion.button
                            whileTap={{ scale: 0.98 }}
                            disabled={loading || !videoUrl}
                            onClick={handlePreview}
                            className="h-16 rounded-2xl font-black bg-zinc-100 text-black hover:bg-zinc-200 transition-all flex items-center justify-center space-x-2"
                        >
                            <Play size={20} fill="black" />
                            <span>Preview</span>
                        </motion.button>
                        <motion.button
                            whileTap={{ scale: 0.98 }}
                            disabled={loading || !videoUrl}
                            onClick={handleCreateReel}
                            className={`h-16 rounded-2xl font-black transition-all flex items-center justify-center space-x-3 ${
                                success 
                                ? 'bg-green-500 text-white' 
                                : (loading ? 'bg-zinc-100 text-zinc-400' : 'bg-black text-white shadow-2xl shadow-indigo-100')
                            }`}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="animate-spin" />
                                    <span className="text-sm font-bold uppercase tracking-widest ml-2">Publishing {Math.round(uploadProgress)}%</span>
                                </>
                            ) : success ? (
                                <>
                                    <CheckCircle2 size={24} />
                                    <span>Gone Viral!</span>
                                </>
                            ) : (
                                <span>Publish</span>
                            )}
                        </motion.button>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {showPreview && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[200] bg-black flex flex-col"
                    >
                        {/* Preview Header */}
                        <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-black/60 to-transparent z-10 flex items-center justify-between px-6">
                            <button 
                                onClick={() => setShowPreview(false)}
                                className="w-10 h-10 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center text-white"
                            >
                                <ChevronLeft size={24} />
                            </button>
                            <h3 className="text-white font-black italic tracking-widest uppercase text-sm">Final Preview</h3>
                            <div className="w-10" /> {/* Spacer */}
                        </div>

                        {/* Preview Content */}
                        <div className="flex-1 relative overflow-hidden bg-black flex items-center justify-center">
                            <video 
                                ref={previewVideoRef}
                                src={videoUrl}
                                className="max-h-full max-w-full"
                                autoPlay
                                loop
                                onTimeUpdate={(e) => {
                                    const video = e.currentTarget;
                                    if (video.currentTime >= endTime) {
                                        video.currentTime = startTime;
                                    }
                                }}
                                onLoadedMetadata={(e) => {
                                    e.currentTarget.currentTime = startTime;
                                }}
                            />

                            {/* Audio Badges In Preview */}
                            <div className="absolute bottom-32 left-6 right-6 space-y-3 pointer-events-none">
                                <motion.div 
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className="flex items-center space-x-2 bg-black/40 backdrop-blur-md border border-white/10 px-4 py-3 rounded-2xl w-fit"
                                >
                                    <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center text-white">
                                        <Music size={16} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-white/50 font-black uppercase tracking-widest leading-none mb-1">Background Music</p>
                                        <p className="text-sm text-white font-bold italic">{musicName || 'Original Sound'} 
                                            <span className="ml-2 opacity-40 font-normal">({musicVolume}%)</span>
                                        </p>
                                    </div>
                                </motion.div>

                                {soundEffects.length > 0 && (
                                    <div className="flex flex-wrap gap-2 mt-2">
                                        {soundEffects.map(sfx => (
                                            <motion.div 
                                                initial={{ opacity: 0, scale: 0.9 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                key={sfx.id}
                                                className="flex items-center space-x-2 bg-indigo-500/40 backdrop-blur-md border border-indigo-500/20 px-3 py-2 rounded-xl w-fit"
                                            >
                                                <div className="w-6 h-6 bg-indigo-500 rounded-lg flex items-center justify-center text-white">
                                                    <Wand2 size={12} />
                                                </div>
                                                <div>
                                                    <p className="text-[8px] text-white/50 font-black uppercase tracking-widest leading-none mb-0.5">SFX</p>
                                                    <p className="text-[10px] text-white font-bold italic">{sfx.name} <span className="opacity-40 italic">{sfx.volume}%</span></p>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Caption & Tags Preview */}
                            <div className="absolute bottom-10 left-6 right-6 pointer-events-none">
                                {tags.length > 0 && (
                                    <div className="flex flex-wrap gap-2 mb-3">
                                        {tags.map(tag => (
                                            <span key={tag} className="text-[10px] font-black text-indigo-400 bg-indigo-400/10 px-2 py-1 rounded-lg uppercase">#{tag}</span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Preview Footer Action */}
                        <div className="p-6 bg-white shrink-0">
                            <motion.button
                                whileTap={{ scale: 0.98 }}
                                disabled={loading}
                                onClick={() => {
                                    setShowPreview(false);
                                    handleCreateReel();
                                }}
                                className={`w-full h-16 rounded-2xl font-black transition-all flex items-center justify-center space-x-3 text-lg bg-black text-white shadow-2xl`}
                            >
                                <span>Publish Now</span>
                            </motion.button>
                        </div>
                    </motion.div>
                )}
                {showMusicLibrary && (
                    <motion.div 
                        initial={{ opacity: 0, y: 100 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 100 }}
                        className="fixed inset-0 z-[300] bg-white flex flex-col"
                    >
                        <div className="flex items-center justify-between p-6 border-b border-zinc-100">
                             <div className="flex items-center space-x-3">
                                 <div className="w-10 h-10 bg-black rounded-2xl flex items-center justify-center text-white shadow-lg">
                                     <Music size={20} />
                                 </div>
                                 <div>
                                     <h3 className="font-black tracking-tight text-lg">Music Library</h3>
                                     <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest tracking-widest">Royalty Free Tracks</p>
                                 </div>
                             </div>
                             <button 
                                onClick={() => setShowMusicLibrary(false)}
                                className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-500"
                             >
                                 <X size={20} />
                             </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 space-y-4">
                            {MOCK_MUSIC_LIBRARY.map((track) => (
                                <motion.div
                                    key={track.id}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => {
                                        setSelectedMusic(track);
                                        setShowMusicLibrary(false);
                                    }}
                                    className={`p-4 rounded-3xl border transition-all flex items-center justify-between cursor-pointer ${
                                        selectedMusic?.id === track.id
                                        ? 'bg-black border-black text-white shadow-xl'
                                        : 'bg-zinc-50 border-zinc-100 hover:border-zinc-300'
                                    }`}
                                >
                                    <div className="flex items-center space-x-4">
                                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${selectedMusic?.id === track.id ? 'bg-white/10' : 'bg-white shadow-sm'}`}>
                                            <Play size={20} fill={selectedMusic?.id === track.id ? 'white' : 'black'} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-sm">{track.name}</h4>
                                            <p className={`text-[10px] font-medium ${selectedMusic?.id === track.id ? 'text-white/60' : 'text-zinc-500'}`}>{track.artist}</p>
                                        </div>
                                    </div>
                                    <div className={`text-[10px] font-black uppercase tracking-widest p-2 rounded-xl ${selectedMusic?.id === track.id ? 'bg-white/10' : 'bg-zinc-200/50 text-zinc-400'}`}>
                                        {track.duration}
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {showSFXLibrary && (
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-md flex items-center justify-center p-6"
                    >
                        <div className="bg-white w-full max-w-sm rounded-[40px] overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
                            <div className="p-8 border-b border-zinc-100 flex items-center justify-between">
                                <div className="space-y-1">
                                    <h3 className="font-black text-xl tracking-tight">Sound Effects</h3>
                                    <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-[0.2em]">Add up to 5 layers</p>
                                </div>
                                <button 
                                    onClick={() => setShowSFXLibrary(false)}
                                    className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-500"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-8 grid grid-cols-2 gap-4">
                                {MOCK_SFX_LIBRARY.map((sfx) => (
                                    <motion.button
                                        key={sfx.id}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={() => {
                                            addSFX(sfx);
                                            setShowSFXLibrary(false);
                                        }}
                                        className="h-24 bg-zinc-50 border border-zinc-100 rounded-3xl flex flex-col items-center justify-center space-y-2 hover:border-indigo-500 transition-colors group"
                                    >
                                        <span className="text-2xl group-hover:scale-125 transition-transform">{sfx.icon}</span>
                                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-600">{sfx.name}</span>
                                    </motion.button>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

