const { test } = require('node:test');
const assert = require('node:assert/strict');
const run = async (args) => (await import('../tools/go-tasks.mjs')).readTasks(args);
function fixture() {
  const calls = [];
  const config = { issuer: 'https://app.letsgogtm.com', token: 'example-only', workspace: 'alpha' };
  const row = {
    workspaceId: 'alpha',
    id: '42',
    title: 'Check delivery',
    assigneeUids: ['a'],
    body: 'must stay private',
  };
  const info = {
    workspaces: [{ id: 'alpha', mode: 'read' }],
    tools: [
      {
        name: 'project_tasks_list',
        mutation: false,
        inputSchema: {
          properties: { workspaces: {}, mine: {}, includeContentTasks: {}, pageSize: {}, cursor: {} },
        },
      },
    ],
  };
  config.fetcher = async (url, req) => {
    calls.push(url);
    assert.equal(req.redirect, 'error');
    if (url.endsWith('userinfo')) return Response.json({ sub: 'a' });
    if (url.endsWith('schemas=true')) return Response.json(info);
    assert(url.endsWith('/project_tasks_list'));
    const args = JSON.parse(req.body);
    assert.equal(args.mine, true);
    assert.equal(args.includeContentTasks, false);
    assert.deepEqual(args.workspaces, ['alpha']);
    return Response.json({ result: { items: [row], nextCursor: args.cursor ? null : 'page2' } });
  };
  return { config, row, info, calls };
}
test('Go discovery enforces one workspace, assigned board work and private field minimisation', async () => {
  const { config, calls } = fixture();
  const out = await run(config);
  assert.equal(calls.length, 4);
  assert.equal(out.items.length, 1);
  assert.deepEqual(Object.keys(out.items[0]), ['key', 'title']);
  assert.doesNotMatch(JSON.stringify(out), /example-only|must stay private/);
});
test('Go refuses unavailable filters, mixed workspaces and unknown issuers', async () => {
  const { config, info, calls, row } = fixture();
  await assert.rejects(run({ ...config, issuer: 'https://example.test' }), /verified/);
  assert.equal(calls.length, 0);
  row.workspaceId = 'beta';
  await assert.rejects(run(config), /scope/);
  delete info.tools[0].inputSchema.properties.mine;
  await assert.rejects(run(config), /unavailable/);
});
