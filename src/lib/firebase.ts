import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, User, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, getDocFromServer, runTransaction, increment, deleteDoc, collection, query, where, getDocs, limit, orderBy, writeBatch, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

// Connection check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Auth helper
export const toggleLike = async (user: User, postId: string, isLiked: boolean) => {
    const likeId = `${postId}_${user.uid}`;
    const likeRef = doc(db, 'likes', likeId);
    const postRef = doc(db, 'posts', postId);

    try {
        await runTransaction(db, async (transaction) => {
            const postSnap = await transaction.get(postRef);
            if (!postSnap.exists()) throw new Error("Post does not exist");
            const postData = postSnap.data();

            if (!isLiked) {
                // Like
                transaction.set(likeRef, {
                    postId,
                    userId: user.uid,
                    createdAt: serverTimestamp()
                });
                transaction.update(postRef, { likesCount: increment(1) });

                // Create notification if not liking own post
                if (postData.authorId !== user.uid) {
                    const notifRef = doc(collection(db, 'notifications'));
                    transaction.set(notifRef, {
                        type: 'like',
                        fromUserId: user.uid,
                        fromUserName: user.displayName || 'Someone',
                        fromUserPhotoURL: user.photoURL || '',
                        toUserId: postData.authorId,
                        postId: postId,
                        read: false,
                        createdAt: serverTimestamp()
                    });
                }
            } else {
                // Unlike
                transaction.delete(likeRef);
                transaction.update(postRef, { likesCount: increment(-1) });
            }
        });
    } catch (error) {
        console.error("Like/Unlike transaction failed:", error);
        throw error;
    }
};

export const checkLikeStatus = async (userId: string, postId: string) => {
    const likeId = `${postId}_${userId}`;
    const likeRef = doc(db, 'likes', likeId);
    try {
        const likeSnap = await getDoc(likeRef);
        return likeSnap.exists();
    } catch (error) {
        handleFirestoreError(error, OperationType.GET, `likes/${likeId}`);
    }
};

export const createOrGetChat = async (userId1: string, userId2: string) => {
    const userIds = [userId1, userId2].sort();
    const chatId = userIds.join('_');
    const chatRef = doc(db, 'chats', chatId);
    
    try {
        const chatSnap = await getDoc(chatRef);

        if (!chatSnap.exists()) {
            const chatData = {
                participants: userIds,
                lastMessage: '',
                lastMessageAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            await setDoc(chatRef, chatData);
            return { id: chatId, ...chatData };
        }

        return { id: chatId, ...chatSnap.data() };
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
    }
};

export const sendMessage = async (chatId: string, senderId: string, text: string) => {
    const chatRef = doc(db, 'chats', chatId);
    const messagesRef = collection(db, 'chats', chatId, 'messages');
    
    const messageData = {
        chatId,
        senderId,
        text,
        createdAt: new Date().toISOString()
    };

    try {
        const batch = writeBatch(db);
        const newMessageRef = doc(messagesRef);
        batch.set(newMessageRef, messageData);
        batch.update(chatRef, {
            lastMessage: text,
            lastMessageAt: messageData.createdAt,
            updatedAt: messageData.createdAt
        });

        await batch.commit();

        // Check for AI response
        const chatSnap = await getDoc(chatRef);
        if (chatSnap.exists()) {
            const participants = chatSnap.data().participants as string[];
            const otherParticipantId = participants.find(id => id !== senderId);
            
            if (otherParticipantId && otherParticipantId.startsWith('ai_infl_')) {
                // It's a message to an AI influencer
                const { getAIResponse } = await import('./aiInfluencers');
                const userRef = doc(db, 'users', senderId);
                const userSnap = await getDoc(userRef);
                const userName = userSnap.data()?.displayName || 'Creator';
                
                // Trigger AI response
                getAIResponse(chatId, text, otherParticipantId, userName);
            }
        }
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
    }
};

let isLoginInProgress = false;

export const loginWithGoogle = async () => {
    if (isLoginInProgress) {
        console.log("Login already in progress, ignoring request.");
        return;
    }
    
    isLoginInProgress = true;
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        
        // Ensure user exists in Firestore with all required fields (migration/creation)
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, {
            uid: user.uid,
            displayName: user.displayName || 'Anonymous',
            email: user.email,
            photoURL: user.photoURL || '',
            // Use existing fields if they exist, otherwise defaults
        }, { merge: true });

        // Get fresh data to ensure we don't overwrite if unnecessary or to get missing defaults
        const userSnap = await getDoc(userRef);
        const userData = userSnap.data();
        
        const defaults = {
            bio: 'Hey there! I am using SocialEarn.',
            followersCount: 0,
            followingCount: 0,
            reelViews: 0,
            createdAt: new Date().toISOString()
        };

        // If any default is missing, update it
        let needsUpdate = false;
        const updateObj: any = {};
        Object.entries(defaults).forEach(([key, value]) => {
            if (userData && (userData[key] === undefined || userData[key] === null)) {
                updateObj[key] = value;
                needsUpdate = true;
            }
        });

        if (needsUpdate) {
            await updateDoc(userRef, updateObj);
        }

        // Initialize AI Influencers (Ensure they exist)
        const { initializeAIInfluencers, sendWelcomeMessage } = await import('./aiInfluencers');
        await initializeAIInfluencers();

        // If it was a new user (created within last 5 seconds as a heuristic for first login)
        // Or we can check if it's the first time we see them in this session if we had a state.
        // For simplicity, we'll check if createdAt is very recent.
        const now = new Date().getTime();
        const created = new Date(userData?.createdAt || defaults.createdAt).getTime();
        if (now - created < 10000) { // Within 10 seconds
            await sendWelcomeMessage(user.uid, user.displayName || 'Creator');
        }

        return user;
    } catch (error: any) {
        if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
            console.log("Login popup closed or cancelled by user.");
            return null;
        }
        console.error("Login failed:", error);
        throw error;
    } finally {
        isLoginInProgress = false;
    }
};

export const recordReelView = async (reelId: string, authorId: string) => {
    const postRef = doc(db, 'posts', reelId);
    const userRef = doc(db, 'users', authorId);

    try {
        await runTransaction(db, async (transaction) => {
            const postSnap = await transaction.get(postRef);
            if (!postSnap.exists()) return;

            transaction.update(postRef, {
                reelViews: increment(1)
            });
            transaction.update(userRef, {
                reelViews: increment(1)
            });
        });
    } catch (error) {
        console.error("Error recording reel view:", error);
    }
};

export const logout = () => signOut(auth);

export const toggleFollow = async (currentUser: User, followedId: string, isFollowing: boolean) => {
    const followerId = currentUser.uid;
    const followId = `${followerId}_${followedId}`;
    const followRef = doc(db, 'follows', followId);
    const followerRef = doc(db, 'users', followerId);
    const followedRef = doc(db, 'users', followedId);

    try {
        await runTransaction(db, async (transaction) => {
            if (!isFollowing) {
                // Follow
                transaction.set(followRef, {
                    followerId,
                    followedId,
                    createdAt: serverTimestamp()
                });
                transaction.update(followerRef, { followingCount: increment(1) });
                transaction.update(followedRef, { followersCount: increment(1) });

                // Create notification
                const notifRef = doc(collection(db, 'notifications'));
                transaction.set(notifRef, {
                    type: 'follow',
                    fromUserId: followerId,
                    fromUserName: currentUser.displayName || 'Someone',
                    fromUserPhotoURL: currentUser.photoURL || '',
                    toUserId: followedId,
                    read: false,
                    createdAt: serverTimestamp()
                });
            } else {
                // Unfollow
                transaction.delete(followRef);
                transaction.update(followerRef, { followingCount: increment(-1) });
                transaction.update(followedRef, { followersCount: increment(-1) });
            }
        });
    } catch (error) {
        console.error("Follow/Unfollow transaction failed:", error);
        throw error;
    }
};

export const checkFollowStatus = async (followerId: string, followedId: string) => {
    const followId = `${followerId}_${followedId}`;
    const followRef = doc(db, 'follows', followId);
    const followSnap = await getDoc(followRef);
    return followSnap.exists();
};

export const toggleSave = async (userId: string, postId: string, isSaved: boolean) => {
    const saveId = `${userId}_${postId}`;
    const saveRef = doc(db, 'saves', saveId);

    try {
        if (!isSaved) {
            await setDoc(saveRef, {
                userId,
                postId,
                createdAt: new Date().toISOString()
            });
        } else {
            await deleteDoc(saveRef);
        }
    } catch (error) {
        console.error("Save/Unsave failed:", error);
        throw error;
    }
};

export const checkSaveStatus = async (userId: string, postId: string) => {
    const saveId = `${userId}_${postId}`;
    const saveRef = doc(db, 'saves', saveId);
    const saveSnap = await getDoc(saveRef);
    return saveSnap.exists();
};
