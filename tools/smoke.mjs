import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
const project = process.argv[2];
assert(['todo-test-3e90b', 'todo-c739d'].includes(project));
const base = 'https://' + project + '.web.app';
async function check(path, status = 200, method = 'GET') {
  const res = await fetch(base + path, {
    method,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  assert.equal(res.status, status, path);
  return res;
}
for (let n = 0; ; n++) {
  try {
    assert.match(await (await check('/')).text(), /<title>Takkie<\/title>/);
    assert.equal((await (await check('/__/firebase/init.json')).json()).projectId, project);
    assert.equal((await (await check('/api/health')).json()).ok, true);
    const client = await (await check('/api/v1/client')).json();
    assert.equal(client.projectId, project);
    assert.ok(typeof client.apiKey === 'string' && client.apiKey.length > 0);
    assert.equal(client.social, 'google.com', 'Google sign-in must be configured for both hosted releases');
    await check('/api/v1/tenants', 401);
    const denial = await check('/api/v1/list', 401);
    assert.match(denial.headers.get('Cache-Control') || '', /no-store/);
    for (const path of ['team', 'ai', 'memo', 'connections', 'consent']) {
      await check('/api/v1/' + path, 401);
    }
    const resource = await (await check('/.well-known/oauth-protected-resource/mcp')).json();
    assert.equal(resource.resource, base + '/mcp');
    const issuer = await (await check('/.well-known/oauth-authorization-server')).json();
    assert.equal(issuer.issuer, base);
    assert.equal(issuer.token_endpoint, base + '/oauth/token');
    const challenge = await check('/mcp', 401, 'POST');
    assert.ok(
      challenge.headers.get('www-authenticate')?.includes(base + '/.well-known/oauth-protected-resource/mcp'),
    );
    const files = await readdir('dist');
    assert(files.includes('app.js') && files.includes('worker.js'));
    for (const file of files) {
      const live = await check(file === 'index.html' ? '/' : '/' + file);
      assert.ok(
        Buffer.from(await live.arrayBuffer()).equals(await readFile('dist/' + file)),
        'Different deployed asset ' + file,
      );
    }
    console.log('Smoke checks passed for', project, 'including', files.length, 'deployed assets');
    break;
  } catch (e) {
    if (n >= 4) throw e;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}
