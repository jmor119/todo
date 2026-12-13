import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export async function readTasks({ issuer, token, workspace, fetcher = fetch }) {
  if (!['https://app.letsgogtm.com', 'https://go.liverem.com'].includes(issuer))
    throw Error('Set GO_ISSUER to the verified sign-in origin.');
  if (!token || !workspace) throw Error('Supply GO_ACCESS_TOKEN and one workspace ID.');
  const get = async (path, body) => {
    const r = await fetcher(issuer + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status !== 200) throw Error('Go request returned ' + r.status + '. No import written.');
    return r.json();
  };
  const { sub } = await get('/oauth/userinfo');
  if (typeof sub !== 'string' || !sub) throw Error('An openid grant with a stable subject is required.');
  const info = await get('/api/v1/tools?schemas=true');
  const tool = info.tools?.find((t) => t.name === 'project_tasks_list');
  const props = tool?.inputSchema?.properties;
  if (
    !info.workspaces?.some((w) => w.id === workspace && ['read', 'write'].includes(w.mode)) ||
    tool?.mutation !== false ||
    !['workspaces', 'mine', 'includeContentTasks', 'cursor', 'pageSize'].every((k) =>
      Object.hasOwn(props || {}, k),
    )
  )
    throw Error('The workspace or required Tasks board filters are unavailable.');
  const items = new Map(),
    seen = new Set();
  let cursor;
  do {
    if (seen.has(cursor) || seen.size >= 50) throw Error('Incomplete pagination. No import written.');
    seen.add(cursor);
    const { result } = await get('/api/v1/tools/project_tasks_list', {
      workspaces: [workspace],
      mine: true,
      includeContentTasks: false,
      pageSize: 100,
      cursor,
    });
    if (
      !Array.isArray(result?.items) ||
      !(result.nextCursor === null || (typeof result.nextCursor === 'string' && result.nextCursor))
    )
      throw Error('Unexpected task page.');
    for (const item of result.items) {
      const assignees = item.assigneeUids ?? [item.assigneeUid];
      if (
        item.workspaceId !== workspace ||
        !Array.isArray(assignees) ||
        !assignees.includes(sub) ||
        item.source === 'content' ||
        !item.id ||
        typeof item.id !== 'string'
      )
        throw Error('Unexpected task scope. No import written.');
      if (item.doneAt) continue;
      if (typeof item.title !== 'string' || !item.title.trim()) throw Error('Task has no usable title.');
      const key = createHash('sha256')
        .update(JSON.stringify([issuer, sub, workspace, 'projectTask', item.id]))
        .digest('hex');
      items.set(key, { key, title: item.title.trim().slice(0, 300) });
    }
    cursor = result.nextCursor;
  } while (cursor);
  return { kind: 'loops-go-v1', workspace, items: [...items.values()] };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const output = await readTasks({
      issuer: process.env.GO_ISSUER,
      token: process.env.GO_ACCESS_TOKEN,
      workspace: process.argv[2],
    });
    await mkdir('private/imports', { recursive: true, mode: 0o700 });
    const path = 'private/imports/go-' + randomUUID() + '.json';
    await writeFile(path, JSON.stringify(output), { mode: 0o600, flag: 'wx' });
    console.log(output.items.length + ' tasks ready for private review in ' + path);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
