import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
} from 'firebase/auth';
import { auth, formatFirebaseAuthError } from './firebaseClient';

export const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
] as const;

export const GOOGLE_DRIVE_AND_SHEETS_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
] as const;

export const GOOGLE_CONTACTS_SCOPES = [
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
  'https://www.googleapis.com/auth/user.addresses.read',
  'https://www.googleapis.com/auth/user.birthday.read',
  'https://www.googleapis.com/auth/user.emails.read',
  'https://www.googleapis.com/auth/user.gender.read',
  'https://www.googleapis.com/auth/user.organization.read',
  'https://www.googleapis.com/auth/user.phonenumbers.read',
] as const;

export const ALL_GOOGLE_WORKSPACE_SCOPES = [
  ...GOOGLE_CALENDAR_SCOPES,
  ...GOOGLE_DRIVE_AND_SHEETS_SCOPES,
  ...GOOGLE_CONTACTS_SCOPES,
] as const;

// In-memory Workspace OAuth access token cache only (never stored in localStorage/sessionStorage).
let cachedWorkspaceAccessToken: string | null = null;
let cachedWorkspaceScopeGroups = new Set<string>();
let authListenerInitialized = false;

export function initWorkspaceAuthTokenListener(): void {
  if (authListenerInitialized) return;
  authListenerInitialized = true;
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedWorkspaceAccessToken = null;
      cachedWorkspaceScopeGroups.clear();
    }
  });
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceAccessToken = null;
  cachedWorkspaceScopeGroups.clear();
}

export function cacheWorkspaceToken(token: string, groups: string[] = ['all']): void {
  cachedWorkspaceAccessToken = token;
  groups.forEach((g) => cachedWorkspaceScopeGroups.add(g));
}

export function isGoogleAccountSignedIn(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'google.com');
}

export async function acquireGoogleWorkspaceAccessToken(params: {
  scopeGroup: 'contacts' | 'sheets' | 'calendar' | 'drive';
  scopes: readonly string[];
  forceRefresh?: boolean;
}): Promise<string> {
  initWorkspaceAuthTokenListener();
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in with Google first to connect Google Workspace.');
  }
  if (!isGoogleAccountSignedIn()) {
    throw new Error(
      'Google Workspace APIs require signing in with a Google Account. Email/Password users can still download CSV and .ics files.'
    );
  }

  if (
    !params.forceRefresh &&
    cachedWorkspaceAccessToken &&
    cachedWorkspaceScopeGroups.has(params.scopeGroup)
  ) {
    return cachedWorkspaceAccessToken;
  }

  try {
    const provider = new GoogleAuthProvider();
    params.scopes.forEach((s) => provider.addScope(s));
    provider.setCustomParameters({
      prompt: 'consent',
      ...(user.email ? { login_hint: user.email } : {}),
    });

    const result = await reauthenticateWithPopup(user, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      throw new Error(
        'Google did not return an OAuth access token. Please allow access in the Google prompt and try again.'
      );
    }
    cachedWorkspaceAccessToken = accessToken;
    cachedWorkspaceScopeGroups.add(params.scopeGroup);
    return accessToken;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function signInWithGoogleWorkspacePopup(
  scopes: readonly string[] = ALL_GOOGLE_WORKSPACE_SCOPES
) {
  initWorkspaceAuthTokenListener();
  const provider = new GoogleAuthProvider();
  scopes.forEach((s) => provider.addScope(s));
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedWorkspaceAccessToken = credential.accessToken;
    cachedWorkspaceScopeGroups = new Set(['contacts', 'sheets', 'calendar', 'drive']);
  }
  return result;
}
