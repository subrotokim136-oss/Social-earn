import React, { createContext, useContext, useState, ReactNode } from 'react';
import { db, storage } from '../lib/firebase';
import { collection, addDoc, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { User } from 'firebase/auth';

export interface UploadingStory {
  previewUrl: string;
  progress: number;
  fileName: string;
}

interface StoryUploadContextType {
  uploadingStory: UploadingStory | null;
  startUpload: (user: User, file: File, mediaType: 'image' | 'video') => Promise<void>;
}

const StoryUploadContext = createContext<StoryUploadContextType | undefined>(undefined);

export const StoryUploadProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [uploadingStory, setUploadingStory] = useState<UploadingStory | null>(null);

  const startUpload = async (user: User, file: File, mediaType: 'image' | 'video') => {
    if (uploadingStory) return;

    const previewUrl = URL.createObjectURL(file);
    const fileName = `stories/${user.uid}/${Date.now()}_${file.name}`;
    
    // Requested durations
    const MIN_DURATION = mediaType === 'image' ? 5000 : 28000;
    let realProgress = 0;
    let visualProgress = 0;
    let isUploadFinished = false;

    setUploadingStory({ previewUrl, progress: 0, fileName });

    const startTime = Date.now();

    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const temporalProgress = (elapsed / MIN_DURATION) * 100;
      
      // Visual progress is driven by time but capped at 99 until real upload is done
      let nextProgress = Math.min(temporalProgress, 99);

      if (isUploadFinished && temporalProgress >= 100) {
        nextProgress = 100;
      }

      setUploadingStory(prev => prev ? { ...prev, progress: nextProgress } : null);
      
      if (nextProgress >= 100) {
        clearInterval(progressInterval);
      }
    }, 100);

    try {
      const storageRef = ref(storage, fileName);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          realProgress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        }, 
        (error) => {
          console.error("Storage upload error:", error);
          clearInterval(progressInterval);
          setUploadingStory(null);
          URL.revokeObjectURL(previewUrl);
        }, 
        async () => {
          isUploadFinished = true;
          
          // Wait for both time and upload to finish
          const finalizeUpload = async () => {
             const elapsed = Date.now() - startTime;
             if (elapsed < MIN_DURATION) {
                // Not enough time has passed, wait a bit and check again
                setTimeout(finalizeUpload, 500);
                return;
             }

             // Time and upload both done
             try {
                const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
                const authorRef = doc(db, 'users', user.uid);
                const authorSnap = await getDoc(authorRef);
                const authorData = authorSnap.data();

                await addDoc(collection(db, 'stories'), {
                  authorId: user.uid,
                  authorName: user.displayName || 'Creator',
                  authorPhotoURL: user.photoURL || authorData?.photoURL || '',
                  mediaUrl: downloadUrl,
                  mediaType: mediaType,
                  createdAt: serverTimestamp(),
                });
             } catch (err) {
                console.error("Firestore save error:", err);
             } finally {
                clearInterval(progressInterval);
                setUploadingStory(null);
                URL.revokeObjectURL(previewUrl);
             }
          };

          finalizeUpload();
        }
      );
    } catch (error) {
      console.error("Upload initiation error:", error);
      clearInterval(progressInterval);
      setUploadingStory(null);
      URL.revokeObjectURL(previewUrl);
    }
  };

  return (
    <StoryUploadContext.Provider value={{ uploadingStory, startUpload }}>
      {children}
    </StoryUploadContext.Provider>
  );
};

export const useStoryUpload = () => {
  const context = useContext(StoryUploadContext);
  if (context === undefined) {
    throw new Error('useStoryUpload must be used within a StoryUploadProvider');
  }
  return context;
};
