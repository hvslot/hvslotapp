import { getApp, getApps, initializeApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import {
  getAuth,
  sendPasswordResetEmail,
  signInAnonymously,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export { firebaseConfig };

export function isFirebaseConfigPlaceholder(): boolean {
  const cfg = firebaseConfig as Record<string, unknown>;
  const apiKey = String(cfg.apiKey || '').trim();
  const projectId = String(cfg.projectId || '').trim();
  return (
    !apiKey ||
    !projectId ||
    apiKey.includes('YOUR_') ||
    apiKey.includes('PLACEHOLDER') ||
    projectId.includes('YOUR_')
  );
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance(firebaseApp: FirebaseApp, databaseId: string): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      typeof window !== 'undefined'
        ? {
            experimentalAutoDetectLongPolling: true,
          }
        : {},
      databaseId
    );
  } catch {
    return getFirestore(firebaseApp, databaseId);
  }
}

const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663';

export const db = createFirestoreInstance(app, firestoreDatabaseId);
export const auth = getAuth(app);

/**
 * Silently ensures an authenticated Firebase user (Anonymous Auth for no-login
 * public guest chat threads when no email/Google session is active).
 */
export async function ensureGuestAnonymousAuth(): Promise<string | null> {
  if (auth.currentUser) {
    return auth.currentUser.uid;
  }
  try {
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } catch (err) {
    console.warn('Silent anonymous guest auth fallback to local thread storage:', err);
    return null;
  }
}

export async function sendOwnerPasswordResetEmail(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('No email address is linked to this account.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function updateOwnerDisplayName(displayName: string): Promise<void> {
  const cleanName = displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  if (!auth.currentUser) {
    throw new Error('Please sign in again before updating your profile.');
  }
  await updateProfile(auth.currentUser, { displayName: cleanName });
}

export function isOfflineFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    code.includes('unavailable') ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes("backend didn't respond")
  );
}

export async function ensureFirestoreNetwork(): Promise<void> {
  try {
    await enableNetwork(db);
  } catch {
    // Ignore network enable errors when device is offline
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void ensureFirestoreNetwork();
  });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void ensureFirestoreNetwork();
      }
    });
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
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
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const isOffline =
    isOfflineFirestoreError(error) ||
    (error instanceof Error && error.message.includes('Could not reach Cloud Firestore backend'));

  const errInfo: FirestoreErrorInfo = {
    error: isOffline
      ? 'Cloud Firestore is operating offline due to network timeout or connectivity. Please check your internet connection.'
      : error instanceof Error
        ? error.message
        : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Operation Notice: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code.includes('email-already-in-use')) {
    return 'This email is already registered. Please switch to Sign In or use another email.';
  }
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found')
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code.includes('weak-password')) {
    return 'Password is too weak. Please use at least 6 characters.';
  }
  if (code.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
    return 'Google sign-in popup was closed before completing. Please try again.';
  }
  if (code.includes('popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (code.includes('account-exists-with-different-credential')) {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code.includes('unauthorized-domain')) {
    return 'This preview domain needs to be allowlisted in Firebase Console (Authentication → Settings → Authorized domains) for Google Sign-In.';
  }
  if (code.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code.includes('operation-not-allowed') || code.includes('configuration-not-found')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password).';
  }
  if (code.includes('network-request-failed')) {
    return 'Network error while reaching Firebase Authentication. Please check your connection.';
  }
  return msg || 'Authentication failed. Please try again.';
}

async function testConnection() {
  if (typeof window === 'undefined' || navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore connection check: client reported offline; attempting network recovery.');
      void ensureFirestoreNetwork();
    }
  }
}

void testConnection();
