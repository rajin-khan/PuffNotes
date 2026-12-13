// src/lib/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth, getRedirectResult, signInWithRedirect, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from "firebase/auth";

// IMPORTANT: This safely parses the environment variable
const firebaseConfig = JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG);

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Add required scopes for Google Drive API
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.addScope('https://www.googleapis.com/auth/drive.appdata');


function googleSession(result) {
  if (!result) return null;
  return {
    user: result.user,
    accessToken: GoogleAuthProvider.credentialFromResult(result)?.accessToken,
  };
}

export async function signInWithGoogle() {
  try {
    return googleSession(await signInWithPopup(auth, provider));
  } catch (error) {
    if (error.code !== 'auth/popup-blocked') throw error;
    return signInWithRedirect(auth, provider);
  }
}

export async function resumeGoogleSignIn() {
  return googleSession(await getRedirectResult(auth));
}

export const signOut = () => {
  return firebaseSignOut(auth);
};

export const subscribeToAuthChanges = (callback) => onAuthStateChanged(auth, callback);
