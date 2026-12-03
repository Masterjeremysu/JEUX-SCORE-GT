import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, setDoc, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (!authInstance) {
    const app = getFirebaseApp();
    if (!app) return null;
    try {
      authInstance = getAuth(app);
    } catch {
      return null;
    }
  }
  return authInstance;
}

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  const provider = new GoogleAuthProvider();
  try {
    const res = await signInWithPopup(auth, provider);
    return res.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    // Mobile browsers & PWAs often block popups -> fall back seamlessly to redirect!
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || window.innerWidth <= 960) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signOutGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function onGoogleAuthChange(cb: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth();
  if (!auth) return () => {};
  return onAuthStateChanged(auth, cb);
}

export async function saveCloudProfile(uid: string, profile: unknown, displayName: string): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;
  await setDoc(
    doc(db, 'users', uid),
    {
      displayName,
      profile,
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}

export async function loadCloudProfile(uid: string): Promise<{ displayName?: string; profile?: unknown } | null> {
  const db = getFirestoreDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as { displayName?: string; profile?: unknown };
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (!appInstance) {
    try {
      appInstance = initializeApp(firebaseConfig);
    } catch {
      return null;
    }
  }
  return appInstance;
}

export function getFirestoreDb(): Firestore | null {
  if (!isFirebaseConfigured) return null;
  if (!dbInstance) {
    const app = getFirebaseApp();
    if (!app) return null;
    try {
      dbInstance = getFirestore(app);
    } catch {
      return null;
    }
  }
  return dbInstance;
}
