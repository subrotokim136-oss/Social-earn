import { db, sendMessage, createOrGetChat, storage, handleFirestoreError, OperationType } from './firebase';
import { collection, doc, getDoc, getDocs, setDoc, query, where, limit, onSnapshot, serverTimestamp, addDoc, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { GoogleGenAI } from "@google/genai";

let genAI: GoogleGenAI | null = null;

const getGenAI = () => {
    if (!genAI) {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            console.warn("GEMINI_API_KEY is not defined. AI Influencer responses will use fallback.");
            return null;
        }
        genAI = new GoogleGenAI({ apiKey });
    }
    return genAI;
};

export interface AIInfluencer {
    uid: string;
    displayName: string;
    photoURL: string;
    bio: string;
    isVerified: boolean;
    isAI: boolean;
}

export const AI_INFLUENCERS: AIInfluencer[] = [
    {
        uid: 'ai_infl_1',
        displayName: 'Riya Creator',
        photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Riya',
        bio: 'Digital Creator & Travel Lover 🌍 | @Riya_Creator',
        isVerified: true,
        isAI: true
    },
    {
        uid: 'ai_infl_2',
        displayName: 'Alex Earn',
        photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex',
        bio: 'Tech Enthusiast & Futurist 🤖 | @Alex_Earn',
        isVerified: true,
        isAI: true
    },
    {
        uid: 'ai_infl_3',
        displayName: 'Sam Official',
        photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sam',
        bio: 'Virtual Fitness Coach 💪 | @Sam_Official',
        isVerified: true,
        isAI: true
    },
    {
        uid: 'ai_infl_4',
        displayName: 'Min-ji K-Idol',
        photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Minji',
        bio: 'Official AI Idol 🎤 | Lead Dancer & Visual of Virtual K-pop group "AETHER" | Fan of @SocialEarn',
        isVerified: true,
        isAI: true
    }
];

export const initializeAIInfluencers = async () => {
    for (const influencer of AI_INFLUENCERS) {
        try {
            // Store in special collection
            const aiRef = doc(db, 'AI_Influencers', influencer.uid);
            await setDoc(aiRef, influencer);

            // Also store in users collection to make them functional in DM system
            const userRef = doc(db, 'users', influencer.uid);
            await setDoc(userRef, {
                ...influencer,
                followersCount: 15400,
                followingCount: 420,
                reelViews: 98000,
                createdAt: new Date().toISOString()
            }, { merge: true });
        } catch (error) {
            console.error(`Failed to initialize AI influencer ${influencer.displayName}:`, error);
            // We don't throw here to allow other influencers to initialize
        }
    }
};

export const sendWelcomeMessage = async (userId: string, userName: string) => {
    try {
        const userRef = doc(db, 'users', userId);
        const userSnap = await getDoc(userRef);
        const userData = userSnap.data();

        if (userData?.hasReceivedWelcome) return;

        for (const influencer of AI_INFLUENCERS) {
            // Check if we already sent a welcome message from this AI
            const chatIds = [influencer.uid, userId].sort();
            const chatId = chatIds.join('_');
            const chatRef = doc(db, 'chats', chatId);
            const chatSnap = await getDoc(chatRef);

            if (!chatSnap.exists()) {
                const welcomeText = `Hey! Welcome to SocialEarn. Let's reach those 10k views together! 🚀`;
                
                const chat = await createOrGetChat(influencer.uid, userId);
                await sendMessage(chat.id, influencer.uid, welcomeText);
            }
        }

        // Mark as welcomed
        await setDoc(userRef, { hasReceivedWelcome: true }, { merge: true });
    } catch (error) {
        console.error("Failed to send welcome messages:", error);
    }
};

export const getAIResponse = async (chatId: string, userText: string, influencerId: string, userName: string) => {
    const influencer = AI_INFLUENCERS.find(i => i.uid === influencerId);
    if (!influencer) return;

    const genAI = getGenAI();
    if (!genAI) {
        await sendMessage(chatId, influencerId, "I love your energy! Keep creating and you'll reach that 1k followers goal soon! 💪");
        return;
    }

    try {
        const completion = await genAI.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: userText,
            config: {
                systemInstruction: `You are ${influencer.displayName}, a friendly digital influencer on SocialEarn app. 
                    Your personality: ${influencer.bio}.
                    Your tone: Friendly peer, encouraging, using emojis.
                    Your mission: Encourage the user (${userName}) to reach 1,000 followers and 10,000 views to unlock monetization.
                    Keep responses concise and engaging. Speak as if you are a real person but you are an AI influencer.`,
            }
        });

        const aiText = completion.text || "That's awesome! Keep pushing towards those goals! 🚀";
        await sendMessage(chatId, influencerId, aiText);
    } catch (error) {
        console.error("Gemini AI error:", error);
        // Fallback response
        await sendMessage(chatId, influencerId, "I love your energy! Keep creating and you'll reach that 1k followers goal soon! 💪");
    }
};

const STORY_THEMES = {
    'ai_infl_1': { // Riya (Travel)
        images: [
            'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1493246507139-91e8bef99c02?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1000'
        ],
        prompt: "Generate a short, exciting travel story caption for Instagram. Focus on adventure, freedom, and SocialEarn growth. Max 15 words."
    },
    'ai_infl_2': { // Alex (Tech)
        images: [
            'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&q=80&w=1000'
        ],
        prompt: "Generate a short, geeky tech story caption. Focus on coding, AI, and monetization tips on SocialEarn. Max 15 words."
    },
    'ai_infl_3': { // Sam (Fitness)
        images: [
            'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&q=80&w=1000'
        ],
        prompt: "Generate a short, motivational fitness story caption. Focus on daily grind, healthy living, and achieving goals. Max 15 words."
    },
    'ai_infl_4': { // Min-ji (K-pop)
        images: [
            'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1610631880942-887474140026?auto=format&fit=crop&q=80&w=1000',
            'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&q=80&w=1000'
        ],
        prompt: "Generate a short, bubbly K-pop idol story caption. Mention rehearsal, fans (AETHERIANS), and how SocialEarn helps creators shine. Use many emojis. Max 15 words."
    }
};

export const generateAIStories = async () => {
    const ai = getGenAI();
    if (!ai) return;

    for (const influencer of AI_INFLUENCERS) {
        try {
            // Check if there's a recent story (last 12 hours)
            const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
            const q = query(
                collection(db, 'stories'),
                where('authorId', '==', influencer.uid),
                where('createdAt', '>', Timestamp.fromDate(twelveHoursAgo))
            );
            const existingStories = await getDocs(q);
            
            if (existingStories.size > 0) {
                console.log(`Story already exists for ${influencer.displayName}`);
                continue;
            }

            const theme = STORY_THEMES[influencer.uid as keyof typeof STORY_THEMES];
            if (!theme) continue;

            const imageUrl = theme.images[Math.floor(Math.random() * theme.images.length)];
            
            // Generate caption
            const completion = await ai.models.generateContent({
                model: "gemini-3-flash-preview",
                contents: theme.prompt
            });
            const caption = completion.text?.trim() || "SocialEarn life is the best life! 🚀";

            // Simulate upload to storage as requested
            // 1. Fetch image
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            
            // 2. Upload to storage
            const filename = `stories/${influencer.uid}_${Date.now()}.jpg`;
            const storageRef = ref(storage, filename);
            await uploadBytes(storageRef, blob);
            const downloadUrl = await getDownloadURL(storageRef);

            // 3. Add to stories collection
            await addDoc(collection(db, 'stories'), {
                authorId: influencer.uid,
                authorName: influencer.displayName,
                authorPhotoURL: influencer.photoURL,
                mediaUrl: downloadUrl,
                mediaType: 'image',
                caption: caption,
                createdAt: serverTimestamp(),
                expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
                views: Math.floor(Math.random() * 5000) + 1000,
                isAI: true
            });

            console.log(`Successfully generated story for ${influencer.displayName}`);
        } catch (error) {
            console.error(`Failed to generate story for ${influencer.displayName}:`, error);
        }
    }
};

