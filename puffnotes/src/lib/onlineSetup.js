import { findOrCreatePuffnotesFolder } from './googleDrive.js';

export async function connectDrive(client, code, onAuthenticated) {
  const { data, error } = await client.completeGoogleSignIn(code);
  const user = data?.session?.user;
  const accessToken = data?.session?.provider_token;
  if (error || !user?.id || !accessToken) throw new Error('Missing Drive access.');
  const controller = new AbortController();
  const unsubscribe = client.subscribeToAuthChanges(id => {
    if (id !== user.id) controller.abort();
  });
  try {
    onAuthenticated();
    const folderId = await findOrCreatePuffnotesFolder(accessToken, {
      signal: controller.signal,
      confirmCreate: user.app_metadata?.firebase_uid
        ? () => window.confirm('Existing folder missing. Cancel if you have old notes. Create a folder only for an empty account.')
        : undefined,
    });
    if (!folderId) throw new Error('No Drive folder.');
    if (await client.getSignedInUserId() !== user.id || controller.signal.aborted) {
      throw new Error('Account changed.');
    }
    return { user, accessToken, folderId };
  } finally {
    unsubscribe();
  }
}
