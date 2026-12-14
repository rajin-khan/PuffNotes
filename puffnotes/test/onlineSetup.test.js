import test from 'node:test';
import assert from 'node:assert/strict';
import { connectDrive } from '../src/lib/onlineSetup.js';

const user = { id: 'new-account' };
const session = { user, provider_token: 'test-token' };
function client(value = session) {
  return {
    async completeGoogleSignIn(code) {
      assert.equal(code, 'return-code');
      return { data: { session: value } };
    },
    subscribeToAuthChanges: () => () => {},
    getSignedInUserId: async () => user.id,
  };
}

test('a Google return creates the first Drive folder before opening the editor', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    calls.push(options.method || 'GET');
    return Response.json(options.method === 'POST' ? { id: 'new-folder' } : { files: [] });
  });
  const result = await connectDrive(client(), 'return-code', () => calls.push('authenticated'));
  assert.deepEqual(calls, ['authenticated', 'GET', 'POST']);
  assert.deepEqual(result, { user, accessToken: 'test-token', folderId: 'new-folder' });
});

test('returning sign-in reuses an existing folder', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [{ id: 'existing' }] }));
  const result = await connectDrive(client(), 'return-code', () => {});
  assert.equal(result.folderId, 'existing');
  assert.equal(fetch.mock.callCount(), 1);
});

test('missing Google credentials stop setup before Drive', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected Drive request'));
  for (const result of [null, { user, access_token: 'app-only' }]) {
    await assert.rejects(connectDrive(client(result), 'return-code', assert.fail), /Drive access/);
  }
});

test('a changed account cannot open the editor', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [{ id: 'existing' }] }));
  const changed = { ...client(), getSignedInUserId: async () => 'other' };
  await assert.rejects(connectDrive(changed, 'return-code', () => {}), /Account changed/);
});

test('an imported account can cancel before creating an empty folder', async t => {
  const imported = client({ ...session, user: { ...user, app_metadata: { firebase_uid: 'legacy' } } });
  const old = globalThis.window;
  globalThis.window = { confirm: () => false };
  t.after(() => { if (old === undefined) delete globalThis.window; else globalThis.window = old; });
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] }));
  await assert.rejects(connectDrive(imported, 'return-code', () => {}), /No Drive folder/);
  assert.equal(fetch.mock.callCount(), 1);
});
