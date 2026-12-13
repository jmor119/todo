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
