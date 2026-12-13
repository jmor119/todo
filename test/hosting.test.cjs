const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hosting } = require('../firebase.json');

test('one pinned Cloud Run rewrite covers only API, MCP and OAuth paths', () => {
  const pins = hosting.rewrites.filter((rule) => rule.run?.serviceId === 'loops-api' && rule.run.pinTag);
  assert.equal(pins.length, 1, 'The Firebase CLI pins each rewrite concurrently on one Cloud Run resource.');
  const routes = new RegExp(pins[0].regex);
  for (const url of [
    '/api/health',
    '/api/v1/list',
    '/oauth/token',
    '/oauth/revoke',
    '/oauth/authorize',
    '/mcp',
    '/.well-known/oauth-protected-resource/mcp',
    '/.well-known/oauth-authorization-server',
  ])
    assert(routes.test(url), url);
  for (const url of [
    '/',
    '/auth.js',
    '/mcp-console',
    '/api-docs',
    '/__/firebase/init.json',
    '/__/auth/handler',
    '/.well-known/assetlinks.json',
    '/return.html',
  ])
    assert(!routes.test(url), url);
});
