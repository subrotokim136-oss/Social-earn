import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Video, Download, Loader2, X, ChevronRight, Play, AlertCircle } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

interface AIPromoGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  postContext?: {
    id: string;
    imageUrl: string;
    caption: string;
  };
}

export const AIPromoGenerator: React.FC<AIPromoGeneratorProps> = ({ isOpen, onClose, postContext }) => {
  const [hasApiKey, setHasApiKey] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState('');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      checkApiKey();
    }
  }, [isOpen]);

  useEffect(() => {
    if (postContext && !prompt) {
      setPrompt(`Create a cinematic promotional clip for this post: "${postContext.caption}". Focus on high-energy transitions and vibrant colors.`);
    }
  }, [postContext]);

  const checkApiKey = async () => {
    if (window.aistudio) {
      const has = await window.aistudio.hasSelectedApiKey();
      setHasApiKey(has);
    }
  };

  const handleOpenSelectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setHasApiKey(true); // Assume success per skill guidance
    }
  };

  const generatePromo = async () => {
    if (!hasApiKey) {
      setError("Please select an API key first.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedVideoUrl(null);
    setStatus('Initializing Veo Engine...');

    try {
      // Create new instance right before call as per skill guidance
      const apiKey = process.env.GEMINI_API_KEY || ''; // Injected automatically after dialog
      const ai = new GoogleGenAI({ apiKey });

      setStatus('Submitting video generation request...');
      
      const generationConfig: any = {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '9:16'
      };

      // If we have an image, use it as context
      let imagePart: any = null;
      if (postContext?.imageUrl) {
        setStatus('Processing reference image...');
        // Need to fetch and convert to base64
        const imgResponse = await fetch(postContext.imageUrl, { referrerPolicy: 'no-referrer' });
        const blob = await imgResponse.blob();
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        
        imagePart = {
          imageBytes: base64.split(',')[1],
          mimeType: blob.type
        };
      }

      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-lite-generate-preview',
        prompt: prompt,
        image: imagePart || undefined,
        config: generationConfig
      });

      setStatus('Generating video... this may take a few minutes.');
      
      // Polling for completion
      const messages = [
        'Painting the frames...',
        'Sculpting high-energy transitions...',
        'Polishing colors and lighting...',
        'Almost ready for the spotlight...',
        'Putting on the finishing touches...'
      ];
      let messageIdx = 0;

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 15000)); // Poll every 15s
        
        setStatus(messages[messageIdx % messages.length]);
        messageIdx++;

        try {
          operation = await ai.operations.getVideosOperation({ operation: operation });
        } catch (pollError: any) {
          if (pollError.message?.includes('Requested entity was not found')) {
            setError("API Key session expired. Please select your key again.");
            setHasApiKey(false);
            throw pollError;
          }
          throw pollError;
        }
      }

      setStatus('Fetching your masterpiece...');
      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      
      if (!downloadLink) {
        throw new Error("No video URI returned from the model.");
      }

      const videoRes = await fetch(downloadLink, {
        method: 'GET',
        headers: {
          'x-goog-api-key': apiKey,
        },
      });

      if (!videoRes.ok) {
        throw new Error("Failed to download video data.");
      }

      const videoBlob = await videoRes.blob();
      const videoUrl = URL.createObjectURL(videoBlob);
      setGeneratedVideoUrl(videoUrl);
      setStatus('Success!');
    } catch (err: any) {
      console.error("Promo Generation Error:", err);
      setError(err.message || "An unexpected error occurred during generation.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (generatedVideoUrl) {
      const a = document.createElement('a');
      a.href = generatedVideoUrl;
      a.download = `promo-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={!isGenerating ? onClose : undefined}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="w-full max-w-lg bg-white rounded-[40px] overflow-hidden shadow-2xl relative z-10"
          >
            {/* Header */}
            <div className="p-8 border-b border-zinc-50 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <Sparkles size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-black italic uppercase tracking-wider text-zinc-900">Veo AI Promo</h3>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Cinematic Generator</p>
                </div>
              </div>
              {!isGenerating && (
                <button 
                  onClick={onClose}
                  className="p-2 bg-zinc-50 rounded-full text-zinc-400 hover:text-zinc-900 transition-colors"
                >
                  <X size={20} />
                </button>
              )}
            </div>

            <div className="p-8 space-y-8">
              {!hasApiKey ? (
                <div className="space-y-6 py-4">
                  <div className="p-6 bg-yellow-50 border border-yellow-100 rounded-3xl space-y-4">
                    <div className="flex items-center space-x-3 text-yellow-700">
                      <AlertCircle size={20} />
                      <span className="text-sm font-bold uppercase tracking-wider">Setup Required</span>
                    </div>
                    <p className="text-sm text-yellow-800 leading-relaxed font-medium italic">
                      Video generation requires a paid Google Cloud project. Please select your API key to continue.
                    </p>
                    <a 
                      href="https://ai.google.dev/gemini-api/docs/billing" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-xs font-black text-yellow-600 underline uppercase tracking-widest"
                    >
                      Billing Documentation
                    </a>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleOpenSelectKey}
                    className="w-full py-5 bg-zinc-900 text-white rounded-[24px] font-black italic uppercase tracking-[0.2em] shadow-xl shadow-zinc-200"
                  >
                    Select API Key
                  </motion.button>
                </div>
              ) : (
                <>
                  {generatedVideoUrl ? (
                    <div className="space-y-6">
                      <div className="aspect-[9/16] bg-black rounded-[32px] overflow-hidden shadow-2xl relative group">
                        <video 
                          src={generatedVideoUrl} 
                          className="w-full h-full object-cover" 
                          controls 
                          autoPlay 
                          loop 
                        />
                      </div>
                      <div className="flex space-x-4">
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          onClick={handleDownload}
                          className="flex-1 py-5 bg-zinc-900 text-white rounded-[24px] font-black italic uppercase tracking-widest flex items-center justify-center space-x-3 shadow-xl shadow-zinc-200"
                        >
                          <Download size={20} />
                          <span>Download Clip</span>
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          onClick={() => setGeneratedVideoUrl(null)}
                          className="px-6 py-5 bg-zinc-50 border border-zinc-100 text-zinc-400 rounded-[24px]"
                        >
                          <Play size={20} />
                        </motion.button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 ml-1">Generation Prompt</label>
                        <div className="relative">
                          <textarea
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="Describe the mood and feel of your promo..."
                            className="w-full bg-zinc-50 border border-zinc-100 rounded-3xl p-5 text-sm font-medium focus:ring-2 ring-zinc-900 ring-offset-2 min-h-[120px] resize-none"
                            disabled={isGenerating}
                          />
                          <div className="absolute bottom-4 right-4 text-zinc-300">
                             <Video size={18} />
                          </div>
                        </div>
                      </div>

                      {postContext && (
                        <div className="p-4 bg-zinc-900 text-white rounded-2xl flex items-center space-x-4">
                          <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white/10">
                            <img src={postContext.imageUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Post Context</div>
                            <p className="text-xs font-medium truncate italic opacity-80">{postContext.caption}</p>
                          </div>
                        </div>
                      )}

                      {error && (
                        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center space-x-3 text-red-500">
                          <AlertCircle size={18} />
                          <p className="text-xs font-bold italic">{error}</p>
                        </div>
                      )}

                      <div className="relative">
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={generatePromo}
                          disabled={isGenerating || !prompt.trim()}
                          className={`w-full py-6 rounded-[28px] font-black italic uppercase tracking-[0.2em] shadow-2xl transition-all flex items-center justify-center space-x-3 ${
                            isGenerating || !prompt.trim() 
                              ? 'bg-zinc-100 text-zinc-300 cursor-not-allowed shadow-none' 
                              : 'bg-zinc-900 text-white shadow-zinc-200'
                          }`}
                        >
                          {isGenerating ? (
                            <>
                              <Loader2 size={24} className="animate-spin" />
                              <span>{status}</span>
                            </>
                          ) : (
                            <>
                              <Sparkles size={24} />
                              <span>Ignite Promo Generation</span>
                            </>
                          )}
                        </motion.button>
                        
                        {isGenerating && (
                          <div className="mt-6 space-y-4">
                            <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                              <motion.div 
                                className="h-full bg-zinc-900"
                                animate={{ 
                                  width: ["0%", "30%", "45%", "60%", "85%", "95%"],
                                  transition: { duration: 120, ease: "linear" } 
                                }}
                              />
                            </div>
                            <p className="text-[10px] text-center font-black text-zinc-300 uppercase tracking-[0.2em]">Crafting cinematic identity</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="p-6 bg-zinc-50/50 border-t border-zinc-50 flex items-center justify-center space-x-2">
               <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
               <span className="text-[9px] font-black text-zinc-400 italic uppercase tracking-widest">Direct Powered by Veo 3.1 Preview</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
