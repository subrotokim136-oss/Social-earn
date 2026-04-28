import React, { useState, useRef } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, addDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { ImagePlus, Camera, Loader2, CheckCircle2, X, Upload, Clapperboard, Film, Scissors } from 'lucide-react';
import { VideoEditor } from './VideoEditor';

export const CreatePostView: React.FC = () => {
    const { user } = useAuth();
    const [caption, setCaption] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [selectedFilter, setSelectedFilter] = useState('none');
    const [originalImageUrl, setOriginalImageUrl] = useState('');
    const [isReel, setIsReel] = useState(false);
    const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null);
    const [showVideoEditor, setShowVideoEditor] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);

    const FILTERS = [
        { name: 'Normal', value: 'none' },
        { name: 'Grayscale', value: 'grayscale(100%)' },
        { name: 'Sepia', value: 'sepia(100%)' },
        { name: 'High Contrast', value: 'contrast(150%)' },
        { name: 'Bright', value: 'brightness(120%)' },
        { name: 'Warm', value: 'sepia(30%) saturate(160%)' },
        { name: 'Cool', value: 'hue-rotate(180deg) saturate(80%)' },
        { name: 'Vintage', value: 'sepia(50%) hue-rotate(-30deg) saturate(140%)' },
    ];

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const isVideo = file.type.startsWith('video/');
            const isImage = file.type.startsWith('image/');
            
            if (!isVideo && !isImage) {
                alert("Please select an image or video file.");
                return;
            }

            setMediaType(isVideo ? 'video' : 'image');
            setIsReel(isVideo); // Default to reel for videos

            const reader = new FileReader();
            reader.onloadend = () => {
                setOriginalImageUrl(reader.result as string);
                setImageUrl(reader.result as string);
                setSelectedFilter('none');
            };
            reader.readAsDataURL(file);
        }
    };

    const applyFilterToImage = (filterValue: string) => {
        setSelectedFilter(filterValue);
        if (!originalImageUrl) return;

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            canvas.width = img.width;
            canvas.height = img.height;

            ctx.filter = filterValue;
            ctx.drawImage(img, 0, 0);
            
            setImageUrl(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.src = originalImageUrl;
    };

    const handleVideoEditSave = (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        setImageUrl(url);
        setOriginalImageUrl(url);
        setShowVideoEditor(false);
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

    const handleCreatePost = async () => {
        if (!user || !imageUrl || !caption) return;
        setLoading(true);
        try {
            await addDoc(collection(db, 'posts'), {
                authorId: user.uid,
                authorName: user.displayName || 'Anonymous',
                imageUrl,
                caption,
                tags,
                filter: selectedFilter,
                isReel,
                isArchived: false,
                likesCount: Math.floor(Math.random() * 500),
                reelViews: 0,
                earnings: Math.random() * 10,
                createdAt: new Date().toISOString()
            });
            setSuccess(true);
            setCaption('');
            setImageUrl('');
            setTags([]);
            setMediaType(null);
            setSelectedFilter('none');
            setIsReel(false);
        } catch (error) {
            console.error("Error creating post:", error);
            alert("Failed to create post.");
        } finally {
            setLoading(false);
            setTimeout(() => setSuccess(false), 3000);
        }
    };

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] px-10 text-center space-y-6">
                <div className="w-20 h-20 bg-zinc-50 rounded-[28px] flex items-center justify-center text-zinc-200">
                    <Camera size={40} />
                </div>
                <div className="space-y-2">
                    <h3 className="font-bold text-lg">Sign in to share</h3>
                    <p className="text-sm text-zinc-500">Only signed-in creators can share content and start earning.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 pb-24 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="space-y-2">
                <h2 className="text-3xl font-black tracking-tight">Create Post</h2>
                <p className="text-zinc-500 text-sm">Share your moments and earn from engagement.</p>
            </div>

            <div className="space-y-6">
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    accept="image/*,video/*" 
                    className="hidden" 
                />
                
                <canvas ref={canvasRef} className="hidden" />
                
                <div 
                    className="aspect-[4/5] bg-zinc-50 rounded-[32px] border-2 border-dashed border-zinc-100 flex flex-col items-center justify-center space-y-4 hover:border-black/10 transition-colors group relative overflow-hidden cursor-pointer active:scale-[0.98]"
                >
                    {imageUrl ? (
                        <>
                            {mediaType === 'video' ? (
                                <video 
                                    src={imageUrl} 
                                    className="w-full h-full object-cover" 
                                    style={{ filter: selectedFilter }}
                                    autoPlay 
                                    loop 
                                    muted 
                                    playsInline
                                />
                            ) : (
                                <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                            )}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center space-y-3">
                                <button 
                                    onClick={triggerFileInput}
                                    className="bg-white/90 backdrop-blur-md px-6 py-2.5 rounded-xl flex items-center justify-center space-x-2 text-xs font-black uppercase tracking-widest text-black shadow-xl hover:scale-105 transition-transform"
                                >
                                    <Upload size={14} />
                                    <span>Change</span>
                                </button>
                                
                                {mediaType === 'video' && (
                                    <button 
                                        onClick={() => setShowVideoEditor(true)}
                                        className="bg-yellow-400 px-6 py-2.5 rounded-xl flex items-center justify-center space-x-2 text-xs font-black uppercase tracking-widest text-black shadow-xl hover:scale-105 transition-transform"
                                    >
                                        <Scissors size={14} />
                                        <span>Studio Edit</span>
                                    </button>
                                )}
                            </div>
                        </>
                    ) : (
                        <div onClick={triggerFileInput} className="w-full h-full flex flex-col items-center justify-center space-y-4">
                            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-zinc-300 group-hover:text-black transition-colors">
                                <Clapperboard size={32} />
                            </div>
                            <div className="text-center space-y-1">
                                <div className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Tap to Upload</div>
                                <div className="text-[10px] text-zinc-300 font-medium">images or videos</div>
                            </div>
                        </div>
                    )}
                </div>

                <AnimatePresence>
                    {showVideoEditor && (
                        <VideoEditor 
                            initialVideoUrl={originalImageUrl}
                            onSave={handleVideoEditSave}
                            onCancel={() => setShowVideoEditor(false)}
                        />
                    )}
                </AnimatePresence>

                {imageUrl && (
                    <div className="p-4 bg-zinc-50 rounded-2xl flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div className="p-2 bg-white rounded-lg shadow-sm">
                                <Film size={18} className="text-zinc-900" />
                            </div>
                            <div>
                                <span className="text-xs font-bold text-zinc-900">Post as Reel</span>
                                <p className="text-[10px] text-zinc-400 font-medium">Vertical full-screen content</p>
                            </div>
                        </div>
                        <button 
                            onClick={() => setIsReel(!isReel)}
                            className={`w-12 h-6 rounded-full transition-colors relative ${isReel ? 'bg-black' : 'bg-zinc-200'}`}
                        >
                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${isReel ? 'left-7' : 'left-1'}`} />
                        </button>
                    </div>
                )}

                {originalImageUrl && (
                    <div className="space-y-3">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] ml-1">Apply Filter</label>
                        <div className="flex overflow-x-auto pb-4 space-x-3 scrollbar-hide py-1">
                            {FILTERS.map((f) => (
                                <button
                                    key={f.name}
                                    onClick={() => {
                                        if (mediaType === 'video') {
                                            setSelectedFilter(f.value);
                                        } else {
                                            applyFilterToImage(f.value);
                                        }
                                    }}
                                    className={`flex-shrink-0 space-y-2 group transition-all ${
                                        selectedFilter === f.value ? 'scale-105' : 'opacity-60 hover:opacity-100'
                                    }`}
                                >
                                    <div 
                                        className="w-16 h-20 rounded-xl overflow-hidden bg-zinc-100 border-2 transition-all shadow-sm"
                                        style={{ borderColor: selectedFilter === f.value ? 'black' : 'transparent' }}
                                    >
                                        {mediaType === 'video' ? (
                                            <video 
                                                src={originalImageUrl} 
                                                className="w-full h-full object-cover" 
                                                style={{ filter: f.value }}
                                                muted 
                                                playsInline
                                            />
                                        ) : (
                                            <img 
                                                src={originalImageUrl} 
                                                alt={f.name} 
                                                className="w-full h-full object-cover"
                                                style={{ filter: f.value }}
                                            />
                                        )}
                                    </div>
                                    <span className={`text-[9px] font-black uppercase tracking-widest text-center block ${
                                        selectedFilter === f.value ? 'text-black' : 'text-zinc-400'
                                    }`}>
                                        {f.name}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] ml-1">Caption</label>
                        <textarea 
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            placeholder="Write something inspiring..."
                            className="w-full h-32 px-5 py-4 bg-white border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-black/5 resize-none"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] ml-1">Tags (Press Enter)</label>
                        <div className="space-y-3">
                            <input 
                                type="text"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={handleAddTag}
                                placeholder="Add tags (e.g. photography, travel)"
                                className="w-full h-14 px-5 bg-white border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-black/5"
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

                    <motion.button
                        whileTap={{ scale: 0.98 }}
                        disabled={loading || !imageUrl || !caption}
                        onClick={handleCreatePost}
                        className={`w-full h-16 rounded-2xl font-bold transition-all flex items-center justify-center space-x-3 ${
                            success 
                            ? 'bg-green-500 text-white' 
                            : 'bg-black text-white shadow-xl shadow-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-300 disabled:shadow-none'
                        }`}
                    >
                        {loading ? (
                            <Loader2 className="animate-spin" />
                        ) : success ? (
                            <>
                                <CheckCircle2 size={24} />
                                <span>Published!</span>
                            </>
                        ) : (
                            <span>Post Now</span>
                        )}
                    </motion.button>
                </div>
            </div>
        </div>
    );
};
