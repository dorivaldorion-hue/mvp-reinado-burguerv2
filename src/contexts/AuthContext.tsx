import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

interface UserProfile {
  name: string;
  email?: string;
  phone?: string;
  role: 'master' | 'admin' | 'client';
  createdAt: number;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isMaster: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
  isMaster: false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("Auth state changed. User:", firebaseUser?.email);
      setLoading(true);
      try {
        if (firebaseUser) {
          setUser(firebaseUser);
          const userRef = doc(db, 'users', firebaseUser.uid);
          const userSnap = await getDoc(userRef);
          
          if (userSnap.exists()) {
            const data = userSnap.data() as UserProfile;
            console.log("Existing profile found:", data);
            const isOwnerEmail = firebaseUser.email?.toLowerCase().trim() === 'dorivaldorion@gmail.com';
            
            if (isOwnerEmail && data.role !== 'master') {
              console.log("Upgrading owner to master role");
              data.role = 'master';
              try {
                await updateDoc(userRef, { role: 'master' });
              } catch (updateErr) {
                console.error("Failed to update master role in DB:", updateErr);
              }
            }
            
            setProfile(data);
          } else if (!firebaseUser.isAnonymous) {
            console.log("Creating new profile for:", firebaseUser.email);
            const isOwnerEmail = firebaseUser.email?.toLowerCase().trim() === 'dorivaldorion@gmail.com';
            let role: 'master' | 'admin' | 'client' = isOwnerEmail ? 'master' : 'client';
            let name = firebaseUser.displayName || 'Usuário';
            let inviteRefToDelete = null;

            if (firebaseUser.email) {
              try {
                const inviteRef = doc(db, 'invites', firebaseUser.email);
                const inviteSnap = await getDoc(inviteRef);
                
                if (inviteSnap.exists()) {
                  const inviteData = inviteSnap.data();
                  role = inviteData.role;
                  if (inviteData.name) name = inviteData.name;
                  
                  inviteRefToDelete = inviteRef;
                }
              } catch (e) {
                console.error("Error checking invites:", e);
              }
            }

            // Create new user profile for Google Logins
            const newProfile: UserProfile = {
              name,
              email: firebaseUser.email || '',
              role,
              createdAt: Date.now(),
            };
            await setDoc(userRef, newProfile);
            setProfile(newProfile);

            if (inviteRefToDelete) {
              await deleteDoc(inviteRefToDelete);
            }
          } else {
            console.log("Anonymous user, no profile");
            setProfile(null);
          }
        } else {
          console.log("No user signed in");
          setUser(null);
          setProfile(null);
        }
      } catch (error) {
        console.error("Auth state change error:", error);
      } finally {
        console.log("Auth loading finished");
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      profile, 
      loading, 
      isAdmin: profile?.role === 'admin' || profile?.role === 'master',
      isMaster: profile?.role === 'master'
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
