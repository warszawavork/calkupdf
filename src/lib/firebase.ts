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
    const { getFirestore, initializeFirestore } = await import("firebase/firestore");
    try {
      cachedDb = initializeFirestore(app, {
        ignoreUndefinedProperties: true,
        experimentalAutoDetectLongPolling: true,
      });
    } catch {
      cachedDb = getFirestore(app);
    }
  }
  return cachedDb;
}

let redirectResultChecked = false;
let lastRedirectAuthError: unknown = null;

export function getLastRedirectAuthError(): unknown {
  return lastRedirectAuthError;
}

export function clearLastRedirectAuthError(): void {
  lastRedirectAuthError = null;
}

export function formatFirebaseAuthError(
  err: unknown,
  lang: "pl" | "en" = "pl"
): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";
  const pl = lang === "pl";
  switch (code) {
    case "auth/popup-blocked":
      return pl
        ? "Przegladarka zablokowala okno logowania Google. Zezwol na wyskakujace okna lub sprobuj ponownie."
        : "Your browser blocked the Google sign-in popup. Allow popups or try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return pl
        ? "Logowanie Google zostalo anulowane przed zakonczeniem."
        : "Google sign-in was cancelled before completion.";
    case "auth/unauthorized-domain":
      return pl
        ? "Ta domena nie jest dodana do listy autoryzowanych domen w Firebase Authentication."
        : "This domain is not authorized in Firebase Authentication settings.";
    case "auth/network-request-failed":
      return pl
        ? "Blad sieci podczas logowania Google. Sprawdz polaczenie i sprobuj ponownie."
        : "Network error during Google sign-in. Check your connection and try again.";
    case "auth/too-many-requests":
      return pl
        ? "Zbyt wiele prob logowania. Odczekaj chwile i sprobuj ponownie."
        : "Too many sign-in attempts. Please wait a moment and try again.";
    case "auth/user-disabled":
      return pl
        ? "To konto zostalo wylaczone w Firebase Authentication."
        : "This account has been disabled in Firebase Authentication.";
    case "auth/internal-error":
      return pl
        ? "Wystapil blad uslugi logowania Google. Sprobuj ponownie za chwile."
        : "A Google sign-in service error occurred. Please try again shortly.";
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return pl
        ? "Nie udalo sie zalogowac przez Google."
        : "Google sign-in failed.";
  }
}

export async function subscribeAuthState(
  cb: (user: User | null) => void,
  onRedirectError?: (err: unknown) => void
): Promise<() => void> {
  const auth = await getFirebaseAuth();
  if (!auth) return () => {};
  const { getRedirectResult, onAuthStateChanged } = await import("firebase/auth");
  if (!redirectResultChecked) {
    redirectResultChecked = true;
    void getRedirectResult(auth)
      .then(() => {
        lastRedirectAuthError = null;
      })
      .catch((err) => {
        lastRedirectAuthError = err;
        if (onRedirectError) onRedirectError(err);
      });
  } else if (lastRedirectAuthError && onRedirectError) {
    onRedirectError(lastRedirectAuthError);
  }
  return onAuthStateChanged(auth, cb);
}

function isLikelyMobilePopupError(err: unknown): boolean {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";
  return (
    code === "auth/popup-blocked" ||
    code === "auth/operation-not-supported-in-this-environment" ||
    code === "auth/web-storage-unsupported"
  );
}

export async function signInWithGoogle(): Promise<User | null> {
  const auth = await getFirebaseAuth();
  if (!auth) {
    throw new Error("Logowanie Google (Firebase) nie jest jeszcze skonfigurowane.");
  }
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import(
    "firebase/auth"
  );
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  } catch (err) {
    if (isLikelyMobilePopupError(err)) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  const auth = await getFirebaseAuth();
  if (!auth) {
    throw new Error("System kont nie jest jeszcze skonfigurowany.");
  }
  const { signInWithEmailAndPassword } = await import("firebase/auth");
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const auth = await getFirebaseAuth();
  if (!auth) {
    throw new Error("System kont nie jest jeszcze skonfigurowany.");
  }
  const { createUserWithEmailAndPassword, updateProfile } = await import("firebase/auth");
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = (displayName || "").trim();
  if (cleanName) {
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch {
      /* ignore optional profile name failure */
    }
  }
  return cred.user;
}

export async function resetPasswordByEmail(email: string): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth) {
    throw new Error("System kont nie jest jeszcze skonfigurowany.");
  }
  const { sendPasswordResetEmail } = await import("firebase/auth");
  await sendPasswordResetEmail(auth, email.trim());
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

/**
 * Returns a fresh Firebase ID Token for the currently authenticated user,
 * suitable for `Authorization: Bearer <token>` requests to protected server routes.
 */
export async function getCurrentFirebaseIdToken(
  forceRefresh = false
): Promise<string | null> {
  const auth = await getFirebaseAuth();
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken(forceRefresh);
}

/**
 * Returns full Firebase ID token metadata (including expiration & claims)
 * for accurate client-side diagnostics without trusting claims as authorization.
 */
export async function getCurrentFirebaseIdTokenResult(forceRefresh = false) {
  const auth = await getFirebaseAuth();
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdTokenResult(forceRefresh);
}
