// Keep credentials in memory. Every launch starts signed out.
(function (root) {
  'use strict';
  const native = ['loops.local', 'appassets.androidplatform.net'].includes(location.hostname);
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const project =
    local ||
    location.hostname === 'todo-test-3e90b.web.app' ||
    location.hostname === 'todo-test-3e90b.firebaseapp.com'
      ? 'todo-test-3e90b'
      : 'todo-c739d';
  const base = native ? 'https://' + project + '.web.app' : '';
  async function config() {
    if (!local && location.protocol !== 'https:')
      throw Error('Open Closing the Loops from its secure app address.');
    const response = await fetch(base + '/api/v1/client', {
      cache: 'no-store',
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error('Account service unavailable. Try again later.');
    const cfg = await response.json();
    if (cfg.projectId !== project || !cfg.apiKey) throw Error('Account service configuration mismatch.');
    return cfg;
  }
  async function login(method, email, password) {
    const cfg = await config();
    const request = async (action, data) => {
      const r = await fetch(
        'https://identitytoolkit.googleapis.com/v1/accounts:' +
          action +
          '?key=' +
          encodeURIComponent(cfg.apiKey),
        {
          method: 'POST',
          redirect: 'error',
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(20000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        },
      );
      if (!r.ok) throw Error('Unable to sign in. Check your email and password or try again later.');
      return r.json();
    };
    if (method === 'reset') {
      await request('sendOobCode', { requestType: 'PASSWORD_RESET', email });
      return { message: 'If your account is eligible, check your email for a reset link.' };
    }
    const result = await request(method === 'signup' ? 'signUp' : 'signInWithPassword', {
      email,
      password,
      returnSecureToken: true,
    });
    if (!result.idToken) throw Error('Could not start a secure session.');
    const token = result.idToken;
    const { users } = await request('lookup', { idToken: token });
    const user = users?.[0];
    if (!user || user.disabled || !user.email) throw Error('Sign-in unavailable.');
    if (!user.emailVerified) {
      if (method === 'signup' || method === 'verify') {
        await request('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: token });
        return { message: 'Check your email for a verification link, then sign in.' };
      }
      throw Error('Verify your email first. Choose Resend verification if you need a new link.');
    }
    return { email: user.email, getIdToken: async () => token };
  }
  root.LoopsAuth = { login, base, local, project };
})(globalThis);
