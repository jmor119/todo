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
test('Takkie has one display name and retains the existing installed app identity', () => {
  const read = (file) => require('node:fs').readFileSync(file, 'utf8');
  const manifest = JSON.parse(read('app/manifest.webmanifest'));
  assert.equal(manifest.name, 'Takkie');
  assert.equal(manifest.short_name, manifest.name);
  assert.equal(manifest.start_url, './');
  for (const page of ['index', 'return', 'about', 'privacy', 'terms', 'delete-account']) {
    assert.match(read('app/' + page + '.html'), /<title>[^<]*Takkie[^<]*<\/title>/);
  }
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android:label="Takkie"/);
  assert.match(read('android/app/build.gradle'), /applicationId 'com\.fiercespeed\.closingtheloops'/);
  assert.match(read('windows/Loops.csproj'), /<Product>Takkie<\/Product>/);
});
