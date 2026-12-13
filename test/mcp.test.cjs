const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../app/domain.js');

async function session(write) {
  const { server } = await import('../tools/mcp.mjs');
  const data = D.blank(),
    privateId = D.space(data, 'Private');
  const excluded = D.capture(data, 'Hidden', privateId);
  const db = { data, version: 'v1' };
  let writes = 0;
  const run = server({
    token: 'sample',
    project: 'todo-test-3e90b',
    scope: 'unfiled',
    tenant: 'c'.repeat(32),
    write,
    fetcher: async (url, req) => {
      assert.equal(req.headers.Authorization, 'Bearer sample');
      assert.equal(req.headers['X-Loops-Tenant'], 'c'.repeat(32));
      if (req.body) {
        const body = JSON.parse(req.body);
        assert.equal(body.version, db.version);
        assert.deepEqual(
          body.data.items.find((i) => i.id === excluded.id),
          excluded,
        );
        db.data = body.data;
        db.version = 'v' + (++writes + 1);
      }
      return Response.json(db);
    },
  });
  const rpc = (method, params) => run({ id: 1, jsonrpc: '2.0', method, params });
  const call = (name, args) => rpc('tools/call', { name, arguments: args });
  await rpc('initialize');
  return { rpc, call, excluded, db };
}
test('MCP denies writes by default and rejects cross-space items and argument injection', async () => {
  const { call, rpc, excluded } = await session(false);
  assert.equal((await rpc('tools/list')).result.tools.length, 6);
  assert.equal((await call('capture', { title: 'Work' })).error.code, -32602);
  assert.equal((await call('get_item', { id: excluded.id })).result.isError, true);
  assert.equal((await call('list_items', { list: 'inbox', scope: 'everything' })).error.code, -32602);
  assert.doesNotMatch(JSON.stringify(await call('search_items', { query: 'Hidden' })), /Hidden/);
  assert.deepEqual(JSON.parse((await call('list_projects', {})).result.content[0].text).items, []);
  assert.doesNotMatch(JSON.stringify(await call('list_items', { list: 'inbox' })), /Hidden/);
});
test('MCP capture, clarification and completion share the same domain and versioned list', async () => {
  const { call, db } = await session(true);
  const get = async (name, args) => JSON.parse((await call(name, args)).result.content[0].text);
  const { id } = await get('capture', { title: 'Deliver timetable' });
  await get('clarify', { id, list: 'ready', title: 'Email the timetable', minutes: 5 });
  assert.equal((await get('next_action', {})).id, id);
  assert.equal((await get('change_progress', { id, action: 'Complete' })).list, 'done');
  assert.equal(db.data.revision, 3);
});
test('paired stdio connects through exact loopback, validates state and handles revocation', async (t) => {
  const { bridge } = await import('../tools/bridge.mjs');
  const { createHash } = require('node:crypto');
  assert.throws(() => bridge({ target: 'https://other.invalid/' }), /Unknown target/);
  let challenge,
    events = 0,
    revoked = false;
  const app = bridge({
    notify: () => events++,
    fetcher: async (url, r) => {
      assert.equal(r.redirect, 'error');
      if (url === 'http://127.0.0.1:4173/oauth/token') {
        assert.equal(r.body.get('code'), 'synthetic');
        assert.equal(createHash('sha256').update(r.body.get('code_verifier')).digest('base64url'), challenge);
        return Response.json({
          scope: 'tasks.read',
          token_type: 'Bearer',
          access_token: 'private-test',
          expires_in: 900,
        });
      }
      assert.equal(url, 'http://127.0.0.1:4173/mcp');
      assert.equal(r.headers.Authorization, 'Bearer private-test');
      return revoked
        ? new Response(null, { status: 401 })
        : Response.json({ jsonrpc: '2.0', id: 1, result: { tools: [{ name: 'get_item' }] } });
    },
  });
  t.after(() => app.close());
  const invoke = (method, params) => app.handle({ jsonrpc: '2.0', id: 1, method, params });
  await invoke('initialize');
  assert.equal((await invoke('tools/list')).result.tools[0].name, 'connect');
  const start = await invoke('tools/call', { name: 'connect' });
  const first = new URL(start.result.content[0].text.split('\n').pop());
  const url = new URL(first.searchParams.get('redirect_uri'));
  assert.equal(url.href, 'http://127.0.0.1:4174/finish');
  challenge = first.searchParams.get('code_challenge');
  assert.equal(first.searchParams.get('scope'), 'tasks.read');
  url.searchParams.set('code', 'synthetic');
  assert.equal((await fetch(url)).status, 400);
  url.searchParams.set('state', first.searchParams.get('state'));
  const res = await fetch(url);
  assert.equal(res.status, 200);
  assert.doesNotMatch(await res.text(), /private-test/);
  assert.equal(events, 1);
  assert.equal((await invoke('tools/list')).result.tools[0].name, 'get_item');
  revoked = true;
  assert.equal((await invoke('tools/list')).result.tools[0].name, 'connect');
  assert.equal(events, 2);
});
