import assert from 'node:assert/strict';
const project = process.argv[2];
assert(['todo-test-3e90b', 'todo-c739d'].includes(project));
const base = 'https://' + project + '.web.app';
async function check(path, status = 200) {
  const res = await fetch(base + path, {
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  assert.equal(res.status, status, path);
  return res;
}
for (let n = 0; ; n++) {
  try {
    assert.match(await (await check('/')).text(), /<title>Closing the Loops<\/title>/);
    assert.equal((await (await check('/__/firebase/init.json')).json()).projectId, project);
    assert.equal((await (await check('/api/health')).json()).ok, true);
    const client = await (await check('/api/v1/client')).json();
    assert.equal(client.projectId, project);
    assert.ok(typeof client.apiKey === 'string' && client.apiKey.length > 0);
    await check('/api/v1/tenants', 401);
    const denial = await check('/api/v1/list', 401);
    assert.match(denial.headers.get('Cache-Control') || '', /no-store/);
    console.log('Smoke checks passed for', project);
    break;
  } catch (e) {
    if (n >= 4) throw e;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}
