import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

interface AuthContextType {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (authUser) => {
      setUser(authUser);
      setLoading(false);

      if (authUser) {
        // Mark user as online
        const userRef = doc(db, 'users', authUser.uid);
        updateDoc(userRef, {
          isOnline: true,
          lastSeen: serverTimestamp()
        }).catch(err => {
            // If document doesn't exist, it might be first login
            console.log("Presence update failed, document might not exist yet");
        });

        const handleVisibilityChange = () => {
          updateDoc(userRef, {
            isOnline: document.visibilityState === 'visible',
            lastSeen: serverTimestamp()
          });
        };

        const handleBeforeUnload = () => {
          // This is a best effort
          updateDoc(userRef, {
            isOnline: false,
            lastSeen: serverTimestamp()
          });
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
          document.removeEventListener('visibilitychange', handleVisibilityChange);
          window.removeEventListener('beforeunload', handleBeforeUnload);
          // Set offline when context unmounts or user changes
          updateDoc(userRef, {
            isOnline: false,
            lastSeen: serverTimestamp()
          });
        };
      }
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
