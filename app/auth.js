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
  // Load the hosted web OAuth SDK only after a user asks for a social provider.
  let sdk, socialAuth;
  const integrity = {
    app: 'sha384-vUeQRrZnYEGSJG28QTRheyEPzsOvJZ7eZtcwAXRYwqdXxbds3zzelpA5IkfJst4T',
    auth: 'sha384-8vGoPNF0eSBQDVwYPTtpMBKGLPlwt3i4Fcm0S2n/yBS9Hm/K73f8BEbq5QVm8LGu',
  };
  function script(part) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.integrity = integrity[part];
      el.crossOrigin = 'anonymous';
      el.src = 'https://www.gstatic.com/firebasejs/13.4.0/firebase-' + part + '-compat.js';
      el.onload = resolve;
      el.onerror = () => reject(Error('Provider sign-in could not load. Try signing in by email.'));
      document.head.append(el);
    });
  }
  async function prepareSocial() {
    const cfg = await config();
    const enabled = ['google.com', 'microsoft.com'].filter((p) => cfg.social?.split(',').includes(p));
    if (native || !enabled.length)
      throw Error(
        'Social sign-in needs an administrator to configure a provider. Email sign-in is available.',
      );
    sdk ||= (async () => {
      await script('app');
      await script('auth');
      const app = root.firebase.initializeApp(
        {
          apiKey: cfg.apiKey,
          projectId: project,
          appId: cfg.appId,
          authDomain: project + '.firebaseapp.com',
        },
        'loops-session',
      );
      socialAuth = app.auth();
      await socialAuth.setPersistence(root.firebase.auth.Auth.Persistence.NONE);
    })();
    await sdk;
    return enabled;
  }
  async function social(provider) {
    if (!socialAuth || !['google.com', 'microsoft.com'].includes(provider))
      throw Error('Choose a sign-in provider.');
    const p =
      provider === 'google.com'
        ? new root.firebase.auth.GoogleAuthProvider()
        : new root.firebase.auth.OAuthProvider('microsoft.com');
    p.setCustomParameters({ prompt: 'select_account' });
    try {
      const { user } = await socialAuth.signInWithPopup(p);
      if (!user.email || !user.emailVerified) throw Error();
      const token = await user.getIdToken();
      return { email: user.email, getIdToken: async () => token };
    } catch {
      throw Error('Sign-in did not finish. Use a verified email, or sign in with your existing method.');
    } finally {
      await socialAuth.signOut();
    }
  }
  root.LoopsAuth = { login, base, local, project, native, prepareSocial, social };
})(globalThis);
