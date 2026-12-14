(function (root) {
  'use strict';
  function session(user, denied) {
    const abort = new AbortController();
    async function request(path, method = 'GET', body, tenant) {
      const token = await user.getIdToken();
      const headers = { Authorization: 'Bearer ' + token };
      if (body) headers['Content-Type'] = 'application/json';
      if (tenant) headers['X-Loops-Tenant'] = tenant;
      const url = LoopsAuth.base + '/api/v1/' + path;
      const r = await fetch(url, {
        method,
        cache: 'no-store',
        redirect: 'error',
        credentials: 'omit',
        headers,
        signal: AbortSignal.any([
          abort.signal,
          AbortSignal.timeout(path === 'ai' && LoopsAuth.local ? 145000 : 25000),
        ]),
        body: body ? JSON.stringify(body) : undefined,
      });
      if (abort.signal.aborted) throw Error('Session closed.');
      if (r.status === 423)
        throw Error('Transfer ownership of teams with other members before deleting your account.');
      if (r.status === 428)
        throw Error(
          'Sign out and sign in again, then retry deletion within five minutes. A previous attempt may already have removed your records.',
        );
      if (r.status === 422 && path === 'connections')
        throw Error(
          'Google did not grant the requested permissions. Add the account again or choose read-only calendar access.',
        );
      if (r.status === 422)
        throw Error(
          'Configure a model under Settings first. Hosted AI also needs the server encryption key.',
        );
      if (r.status === 429)
        throw Error(
          path === 'ai'
            ? 'Daily AI request limit reached. The regular suggestion is still available.'
            : 'The team board is full. Withdraw older posts first.',
        );
      if (r.status === 502 && path === 'connections')
        throw Error('Could not read this source. Check your connection and reconnect if access expired.');
      if (r.status === 502 && path === 'ai' && body?.action === 'models')
        throw Error('Couldn’t load models. Check the provider and try again, or enter a model ID.');
      if (r.status === 502)
        throw Error('No usable model response. Check the provider, key and model. Your list is unchanged.');
      if (r.status === 409)
        throw Object.assign(Error('The list changed in another session. Refresh before trying again.'), {
          stale: path === 'list',
        });
      if (r.status === 401 || (r.status === 403 && path === 'list')) {
        denied();
        throw Error('Your access changed. Please sign in again.');
      }
      if (r.status === 403) throw Error('Access denied. Check your role or invitation.');
      if (r.status === 400) throw Error('Check the supplied details and try again.');
      if (!r.ok) throw Error('Account service unavailable. Try again later.');
      const result = await r.json();
      if (abort.signal.aborted) throw Error('Session closed.');
      return result;
    }
    return {
      stop: () => abort.abort(),
      memberships: () => request('tenants'),
      manage: (values) => request('tenants', 'POST', values),
      list(tenant) {
        let version = null;
        return {
          tenant,
          label: user.email,
          version: () => version,
          consent: (body) => request('consent', body ? 'POST' : 'GET', body, tenant),
          memo: (body) => request('memo', 'POST', body, tenant),
          connections: (body) => request('connections', body ? 'POST' : 'GET', body, tenant),
          team: (body) => request('team', body ? 'POST' : 'GET', body, tenant),
          ai: (body) => request('ai', body ? 'POST' : 'GET', body, tenant),
          async load() {
            const result = await request('list', 'GET', null, tenant);
            const data = result.data ? Loops.validate(result.data) : Loops.blank();
            version = result.version;
            return data;
          },
          async resolve(base, draft, choose) {
            const remote = await request('list', 'GET', null, tenant);
            if (!remote.data)
              throw Error('The list changed in another session. Copy your draft before refreshing.');
            const { merged, changes } = Loops.reconcile(base, draft, Loops.validate(remote.data), choose);
            return { merged, changes, version: remote.version };
          },
          async save(next, expected = version) {
            if (version === null) throw Error('Load this list first.');
            const result = await request(
              'list',
              'PUT',
              { data: Loops.validate(next), version: expected },
              tenant,
            );
            version = result.version;
          },
        };
      },
    };
  }
  root.ListStore = { session };
})(globalThis);
