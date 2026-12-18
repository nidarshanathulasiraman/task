import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

export const isFirebaseConfigured = Boolean(
  (firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== 'your-firebase-api-key' &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'your-project-id') ||
    useEmulators
);

const effectiveConfig = isFirebaseConfigured
  ? {
      apiKey: firebaseConfig.apiKey || 'demo-careerai-api-key',
      authDomain: firebaseConfig.authDomain || 'careerai-platform.firebaseapp.com',
      projectId: firebaseConfig.projectId || 'careerai-platform',
      storageBucket: firebaseConfig.storageBucket || 'careerai-platform.firebasestorage.app',
      messagingSenderId: firebaseConfig.messagingSenderId || '000000000000',
      appId: firebaseConfig.appId || '1:000000000000:web:careerai',
    }
  : null;

let app = null;
let auth = null;
let db = null;
let storage = null;
let googleProvider = null;

if (effectiveConfig) {
  app = getApps().length ? getApps()[0] : initializeApp(effectiveConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
  googleProvider = new GoogleAuthProvider();

  if (useEmulators && typeof window !== 'undefined' && !window.__CAREERAI_EMULATORS_CONNECTED__) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
    window.__CAREERAI_EMULATORS_CONNECTED__ = true;
  }
}

export { app, auth, db, storage, googleProvider, useEmulators };
