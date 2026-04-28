import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Scissors, Plus, Trash2, Check, X, Play, Pause, ChevronLeft, ChevronRight, Loader2, Wand2 } from 'lucide-react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

interface VideoSegment {
  id: string;
  url: string;
  start: number;
  end: number;
  duration: number;
}

interface VideoEditorProps {
  initialVideoUrl: string;
  onSave: (finalVideoBlob: Blob) => void;
  onCancel: () => void;
}

export const VideoEditor: React.FC<VideoEditorProps> = ({ initialVideoUrl, onSave, onCancel }) => {
  const [ffmpeg] = useState(() => new FFmpeg());
  const [loaded, setLoaded] = useState(false);
  const [segments, setSegments] = useState<VideoSegment[]>([]);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    loadFFmpeg();
  }, []);

  const loadFFmpeg = async () => {
    try {
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      setLoaded(true);
      
      // Initialize with the original video as one segment
      const video = document.createElement('video');
      video.src = initialVideoUrl;
      video.onloadedmetadata = () => {
        setSegments([{
          id: Math.random().toString(36).substr(2, 9),
          url: initialVideoUrl,
          start: 0,
          end: video.duration,
          duration: video.duration
        }]);
      };
    } catch (err) {
      console.error("FFmpeg load error:", err);
      setLoadError("Failed to load video editor core. Please try again.");
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      setCurrentTime(time);
      
      // Keep within segment bounds
      const active = segments[activeSegmentIndex];
      if (active && time >= active.end) {
        if (isPlaying) {
          videoRef.current.currentTime = active.start;
        } else {
          videoRef.current.pause();
          setIsPlaying(false);
        }
      }
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const splitSegment = () => {
    const active = segments[activeSegmentIndex];
    if (!active) return;

    const splitPoint = currentTime;
    if (splitPoint <= active.start + 0.5 || splitPoint >= active.end - 0.5) return;

    const newSegments = [...segments];
    const segment1 = { ...active, end: splitPoint };
    const segment2 = {
      id: Math.random().toString(36).substr(2, 9),
      url: active.url,
      start: splitPoint,
      end: active.end,
      duration: active.end - splitPoint
    };

    newSegments.splice(activeSegmentIndex, 1, segment1, segment2);
    setSegments(newSegments);
    setActiveSegmentIndex(activeSegmentIndex + 1);
  };

  const deleteSegment = (index: number) => {
    if (segments.length <= 1) return;
    const newSegments = segments.filter((_, i) => i !== index);
    setSegments(newSegments);
    setActiveSegmentIndex(Math.max(0, index - 1));
  };

  const updateTrim = (start: number, end: number) => {
    const newSegments = [...segments];
    newSegments[activeSegmentIndex] = {
      ...newSegments[activeSegmentIndex],
      start,
      end
    };
    setSegments(newSegments);
  };

  const processVideo = async () => {
    if (!loaded) return;
    setIsProcessing(true);

    try {
      // For simplicity in this demo environment, we'll process segments
      // In a production app, we'd use ffmpeg to actually concat and trim
      // ffmpeg.writeFile('input.mp4', await fetchFile(segments[0].url));
      // await ffmpeg.exec(['-i', 'input.mp4', '-ss', '00:00:01', '-t', '00:00:05', 'output.mp4']);
      
      // Actually merge them using FFmpeg
      const inputNames: string[] = [];
      
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const name = `input${i}.mp4`;
        const outName = `part${i}.mp4`;
        
        await ffmpeg.writeFile(name, await fetchFile(seg.url));
        
        // Trim each segment
        await ffmpeg.exec([
          '-ss', seg.start.toString(),
          '-to', seg.end.toString(),
          '-i', name,
          '-c', 'copy',
          outName
        ]);
        
        inputNames.push(outName);
      }

      // Concat command
      const listContent = inputNames.map(n => `file '${n}'`).join('\n');
      await ffmpeg.writeFile('list.txt', listContent);
      
      await ffmpeg.exec([
        '-f', 'concat',
        '-safe', '0',
        '-i', 'list.txt',
        '-c', 'copy',
        'final.mp4'
      ]);

      const data = await ffmpeg.readFile('final.mp4');
      const blob = new Blob([(data as any).buffer], { type: 'video/mp4' });
      onSave(blob);
    } catch (err) {
      console.error("FFmpeg processing error:", err);
      alert("Failed to process video. Some codecs might not be supported in-browser.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loadError) {
    return (
      <div className="fixed inset-0 z-[300] bg-white flex flex-col items-center justify-center p-8 space-y-4">
        <X size={48} className="text-red-500" />
        <p className="text-center font-bold text-zinc-900">{loadError}</p>
        <button onClick={onCancel} className="px-6 py-3 bg-zinc-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs">Go Back</button>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="fixed inset-0 z-[300] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center text-white space-y-6">
        <Loader2 className="animate-spin text-yellow-400" size={48} />
        <div className="text-center space-y-2">
          <h2 className="text-xl font-black italic uppercase tracking-widest">Loading Studio</h2>
          <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Initializing Video Core...</p>
        </div>
      </div>
    );
  }

  const activeSegment = segments[activeSegmentIndex];

  return (
    <div className="fixed inset-0 z-[300] bg-black flex flex-col font-sans select-none">
      {/* Header */}
      <div className="h-[60px] border-b border-white/5 flex items-center justify-between px-4 shrink-0">
        <button onClick={onCancel} className="p-2 text-white/60 hover:text-white">
          <X size={24} />
        </button>
        <div className="flex flex-col items-center">
            <span className="text-[10px] font-black italic uppercase tracking-[0.3em] text-yellow-400">Reel Studio</span>
            <span className="text-[12px] font-bold text-white tracking-wider">Editing Scene</span>
        </div>
        <button 
          onClick={processVideo}
          disabled={isProcessing}
          className="px-5 py-2 bg-yellow-400 text-black rounded-full font-black italic text-xs uppercase tracking-widest shadow-lg shadow-yellow-400/20 flex items-center space-x-2"
        >
          {isProcessing ? <Loader2 className="animate-spin" size={14} /> : <Check size={14} />}
          <span>Done</span>
        </button>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden bg-zinc-900/50">
        <div className="w-full max-w-[320px] aspect-[9/16] bg-black rounded-[32px] overflow-hidden shadow-2xl relative group border border-white/10">
          <video
            ref={videoRef}
            src={activeSegment?.url}
            className="w-full h-full object-cover"
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => {
                setIsPlaying(false);
                if (videoRef.current) videoRef.current.currentTime = activeSegment.start;
            }}
            playsInline
          />
          
          <div 
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            {isPlaying ? (
              <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white"><Pause size={32} /></div>
            ) : (
              <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white ml-2"><Play size={32} fill="currentColor" /></div>
            )}
          </div>

          <div className="absolute bottom-6 left-6 right-6">
             <div className="px-3 py-1 bg-black/40 backdrop-blur-md rounded-full text-[10px] font-black text-white italic tracking-widest uppercase inline-block">
                {currentTime.toFixed(1)}s / {activeSegment?.end.toFixed(1)}s
             </div>
          </div>
        </div>
      </div>

      {/* Timeline Controls */}
      <div className="h-[280px] bg-zinc-950 border-t border-white/5 p-6 space-y-6">
        <div className="flex items-center space-x-4 mb-4 overflow-x-auto pb-4 scrollbar-hide">
          {segments.map((seg, i) => (
            <div 
              key={seg.id}
              onClick={() => {
                setActiveSegmentIndex(i);
                if (videoRef.current) videoRef.current.currentTime = seg.start;
              }}
              className={`flex-shrink-0 relative group h-20 w-14 rounded-xl overflow-hidden cursor-pointer transition-all border-2 ${
                activeSegmentIndex === i ? 'border-yellow-400 scale-110 shadow-lg shadow-yellow-400/20' : 'border-transparent opacity-50 grayscale hover:grayscale-0'
              }`}
            >
              <video src={seg.url} className="w-full h-full object-cover" />
              <div className="absolute bottom-1 right-1 px-1 bg-black/60 rounded-md text-[8px] font-bold text-white">{(seg.end - seg.start).toFixed(1)}s</div>
              <button 
                onClick={(e) => { e.stopPropagation(); deleteSegment(i); }}
                className="absolute top-1 right-1 p-1 bg-red-500 rounded-md text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={10} />
              </button>
            </div>
          ))}
          <button 
            onClick={() => alert("Please upload more clips in the create flow to merge.")}
            className="flex-shrink-0 w-14 h-20 bg-zinc-900 border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center text-zinc-600 hover:text-white transition-colors"
          >
            <Plus size={20} />
          </button>
        </div>

        <div className="flex items-center justify-center space-x-6">
            <button 
                onClick={splitSegment}
                className="flex flex-col items-center space-y-2 group"
            >
                <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center text-zinc-400 group-hover:bg-zinc-800 group-hover:text-white transition-all shadow-xl">
                    <Scissors size={20} />
                </div>
                <span className="text-[10px] font-black italic text-zinc-500 uppercase tracking-widest">Split</span>
            </button>
            
            <div className="flex flex-col items-center space-y-2 group">
                <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center text-zinc-400 opacity-30 cursor-not-allowed shadow-xl">
                    <Wand2 size={20} />
                </div>
                <span className="text-[10px] font-black italic text-zinc-500 uppercase tracking-widest">Magic</span>
            </div>
        </div>

        {/* Trim Slider Simulation (Visual only for now) */}
        <div className="space-y-4">
             <div className="relative h-2 bg-zinc-900 rounded-full overflow-hidden">
                <motion.div 
                    className="absolute h-full bg-yellow-400"
                    initial={{ left: '0%', right: '0%' }}
                    animate={{ 
                        left: `${(activeSegment?.start / segments[0]?.duration) * 100}%`,
                        right: `${100 - (activeSegment?.end / segments[0]?.duration) * 100}%`
                    }}
                />
             </div>
             <div className="flex justify-between text-[10px] font-black italic text-zinc-600 uppercase tracking-widest">
                <span>Trimming current clip: {activeSegment?.start.toFixed(1)}s - {activeSegment?.end.toFixed(1)}s</span>
                <span>Total Project: {segments.reduce((acc, s) => acc + (s.end - s.start), 0).toFixed(1)}s</span>
             </div>
        </div>
      </div>
      
      {isProcessing && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-[400] flex flex-col items-center justify-center space-y-6">
            <div className="relative">
                <div className="w-24 h-24 border-4 border-yellow-400/20 rounded-full animate-pulse" />
                <Loader2 className="absolute top-0 left-0 animate-spin text-yellow-400" size={96} />
            </div>
            <div className="text-center space-y-2">
                <h3 className="text-xl font-black italic text-white uppercase tracking-widest">Mastering Your Reel</h3>
                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.3em]">Baking filters & trimming frames</p>
            </div>
        </div>
      )}
    </div>
  );
};
