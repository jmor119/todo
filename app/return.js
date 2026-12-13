(() => {
  'use strict';
  const params = new URLSearchParams(location.search);
  history.replaceState(null, '', location.pathname);
  const state = params.get('state');
  if (!/^[0-9a-f]{64}$/.test(state || '') || !window.BroadcastChannel) return;
  const channel = new BroadcastChannel('loops-oauth-' + state);
  channel.onmessage = (e) => {
    if (e.data === 'received') {
      channel.close();
      window.close();
    }
  };
  channel.postMessage({ state, code: params.get('code') || '' });
})();
