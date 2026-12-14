import { createClient } from '@supabase/supabase-js';

const scopes = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.appdata',
].join(' ');

const storage = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => {
    const stored = JSON.parse(value);
    if (stored && typeof stored === 'object') {
      delete stored.provider_token;
      delete stored.provider_refresh_token;
    }
    window.sessionStorage.setItem(key, JSON.stringify(stored));
  },
  removeItem: (key) => window.sessionStorage.removeItem(key),
};

const { auth } = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { flowType: 'pkce', detectSessionInUrl: false, storage } }
);

export async function startGoogleSignIn() {
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes,
      redirectTo: new URL('/auth/callback', window.location.origin).href,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

let pendingExchange;

export function completeGoogleSignIn(code) {
  // React Strict Mode can rerun the effect. Exchange each code once.
  if (pendingExchange?.code !== code) {
    pendingExchange = { code, result: auth.exchangeCodeForSession(code) };
  }
  return pendingExchange.result;
}

export async function getSignedInUserId() {
  const { data, error } = await auth.getSession();
  if (error) throw error;
  return data.session?.user?.id;
}

export function subscribeToAuthChanges(callback) {
  const { data } = auth.onAuthStateChange((_event, session) => callback(session?.user?.id));
  return () => data.subscription.unsubscribe();
}

export async function signOut() {
  pendingExchange = undefined;
  const { error } = await auth.signOut({ scope: 'local' });
  if (error) throw error;
}
