import test from 'node:test';
import assert from 'node:assert/strict';
import { connectDrive, hasPendingSignIn } from '../src/lib/onlineSetup.js';

const session = { user: { uid: 'new-account' }, accessToken: 'test-token' };

function mockStorage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const data = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: key => data.get(key),
      setItem: (key, value) => data.set(key, value),
      removeItem: key => data.delete(key),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
  });
  return data;
}

test('a Google return creates the first Drive folder before opening the editor', async t => {
  const storage = mockStorage(t);
  const calls = [];
  const client = {
    resumeGoogleSignIn: async () => {
      assert.equal(hasPendingSignIn(), true);
      return session;
    },
  };
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.deepEqual([...storage.values()], ['true']);
    calls.push(options.method || 'GET');
    return Response.json(options.method === 'POST' ? { id: 'new-folder' } : { files: [] });
  });
  const result = await connectDrive(client, true, () => calls.push('authenticated'));
  assert.deepEqual(calls, ['authenticated', 'GET', 'POST']);
  assert.deepEqual(result, { ...session, folderId: 'new-folder' });
  assert.equal(hasPendingSignIn(), false);
});

test('popup sign-in reuses an existing folder', async t => {
  mockStorage(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [{ id: 'existing' }] }));
  const result = await connectDrive({ signInWithGoogle: async () => session }, false, () => {});
  assert.equal(result.folderId, 'existing');
  assert.equal(fetch.mock.callCount(), 1);
});

test('missing Google credentials stop setup and clear the pending request', async t => {
  mockStorage(t);
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected Drive request'));
  for (const result of [null, { user: session.user }]) {
    await assert.rejects(connectDrive({ resumeGoogleSignIn: async () => result }, true, assert.fail), /Drive access/);
    assert.equal(hasPendingSignIn(), false);
  }
  assert.equal(fetch.mock.callCount(), 0);
});
