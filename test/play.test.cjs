const { test } = require('node:test');
const assert = require('node:assert/strict');
test('Play changes only internal drafts, refuses existing drafts and discards failed edits', async () => {
  const { draft } = await import('../tools/play-internal.mjs');
  let existing = [],
    routes = [];
  const send = async (url, { method, body }) => {
    const path = new URL(url).pathname;
    routes.push(method + ' ' + path);
    if (method === 'PUT') {
      assert(path.endsWith('/tracks/internal'));
      const result = JSON.parse(body);
      assert.deepEqual(result.releases, [{ versionCodes: ['44'], status: 'draft' }]);
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: 'my-edit', versionCode: 44, releases: existing }),
    };
  };
  await draft('fake', Buffer.from('test'), '44', send);
  assert(routes.at(-1).endsWith(':commit'));
  routes = [];
  existing = [{ status: 'draft' }];
  await assert.rejects(draft('fake', Buffer.from('test'), '44', send), /existing/);
  assert.equal(routes.length, 3);
  assert(routes.at(-1).startsWith('DELETE '));
});
