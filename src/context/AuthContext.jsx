import { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, googleProvider, isFirebaseConfigured, storage } from '../firebase/config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return undefined;
    }

    let unsubscribeProfile = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(firebaseUser);
      const userRef = doc(db, 'users', firebaseUser.uid);

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'CareerAI User',
            photoURL: firebaseUser.photoURL || '',
            targetRole: 'Full Stack Software Engineer',
            experienceLevel: 'Fresh Graduate',
            skills: ['JavaScript', 'React', 'Node.js', 'SQL'],
            careerGoal: 'Land a high-impact software engineering role',
            bio: '',
            stats: {
              interviewsCompleted: 0,
              assessmentsCompleted: 0,
              resumesAnalyzed: 0,
            },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        unsubscribeProfile = onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data());
          }
          setLoading(false);
        });
      } catch (err) {
        console.error('Failed to sync user profile:', err);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const registerWithEmail = async ({ name, email, password, targetRole, experienceLevel }) => {
    if (!auth) throw new Error('Firebase is not configured.');
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      email,
      displayName: name,
      photoURL: '',
      targetRole: targetRole || 'Software Engineer',
      experienceLevel: experienceLevel || 'Fresh Graduate',
      skills: [],
      careerGoal: '',
      bio: '',
      stats: {
        interviewsCompleted: 0,
        assessmentsCompleted: 0,
        resumesAnalyzed: 0,
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return cred.user;
  };

  const loginWithEmail = async (email, password) => {
    if (!auth) throw new Error('Firebase is not configured.');
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  };

  const loginWithGoogle = async () => {
    if (!auth || !googleProvider) throw new Error('Firebase is not configured.');
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const updateUserProfile = async (updates) => {
    if (!user || !db) throw new Error('Not authenticated.');
    const userRef = doc(db, 'users', user.uid);
    if (updates.displayName) {
      await updateProfile(user, { displayName: updates.displayName });
    }
    await updateDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  };

  const uploadAvatar = async (file) => {
    if (!user || !storage) throw new Error('Firebase Storage is not configured.');
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const avatarRef = ref(storage, `avatars/${user.uid}/${safeName}`);
    await uploadBytes(avatarRef, file);
    const downloadURL = await getDownloadURL(avatarRef);
    await updateProfile(user, { photoURL: downloadURL });
    await updateDoc(doc(db, 'users', user.uid), {
      photoURL: downloadURL,
      updatedAt: serverTimestamp(),
    });
    return downloadURL;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isFirebaseConfigured,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        logout,
        updateUserProfile,
        uploadAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
