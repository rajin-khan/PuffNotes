import { findOrCreatePuffnotesFolder } from './googleDrive.js';

const pendingKey = 'puffnotes_google_pending';

export function hasPendingSignIn() {
  try {
    return sessionStorage.getItem(pendingKey) === 'true';
  } catch {
    return false;
  }
}

export async function connectDrive(client, resume, onAuthenticated) {
  // Only remember the outstanding request. Drive credentials stay in memory.
  try {
    sessionStorage.setItem(pendingKey, 'true');
  } catch {
    // Popup sign-in can still work without storage.
  }
  try {
    const session = await (resume ? client.resumeGoogleSignIn() : client.signInWithGoogle());
    if (!session?.user || !session.accessToken) {
      throw new Error('Google did not return Drive access. Sign in again and allow access to your files.');
    }
    onAuthenticated();
    const folderId = await findOrCreatePuffnotesFolder(session.accessToken);
    if (!folderId) throw new Error('Google Drive did not return a folder. Please try again.');
    return { ...session, folderId };
  } finally {
    try {
      sessionStorage.removeItem(pendingKey);
    } catch {
      // Storage is disabled.
    }
  }
}
