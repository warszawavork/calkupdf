"use client";

import type { FirebaseApp } from "firebase/app";
import type { Auth, User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export async function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return null;
  if (!cachedApp) {
    const { getApps, initializeApp } = await import("firebase/app");
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export async function getFirebaseAuth(): Promise<Auth | null> {
  const app = await getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    const { getAuth } = await import("firebase/auth");
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

export async function getFirebaseDb(): Promise<Firestore | null> {
  const app = await getFirebaseApp();
  if (!app) return null;
  if (!cachedDb) {
    const { getFirestore } = await import("firebase/firestore");
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

export async function subscribeAuthState(
  cb: (user: User | null) => void
): Promise<() => void> {
  const auth = await getFirebaseAuth();
  if (!auth) return () => {};
  const { onAuthStateChanged } = await import("firebase/auth");
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const auth = await getFirebaseAuth();
  if (!auth) {
    throw new Error("Logowanie Google (Firebase) nie jest jeszcze skonfigurowane.");
  }
  const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth) return;
  const { signOut } = await import("firebase/auth");
  await signOut(auth);
}

/**
 * Deletes the currently signed-in Firebase Auth account (GDPR Art. 17 full erasure).
 * Throws code "auth/requires-recent-login" if the session is stale.
 */
export async function deleteCurrentAuthAccount(): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth?.currentUser) return;
  const { deleteUser } = await import("firebase/auth");
  await deleteUser(auth.currentUser);
}
