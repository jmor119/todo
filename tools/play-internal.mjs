import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = 'https://androidpublisher.googleapis.com';
const app = '/androidpublisher/v3/applications/com.fiercespeed.closingtheloops/edits';
export async function draft(token, bundle, expected, request = fetch) {
  if (!token || !bundle?.length || !/^\d+$/.test(expected)) throw Error('Missing release inputs');
  async function call(method, path, data) {
    const file = Buffer.isBuffer(data);
    const r = await request(root + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(150000),
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': file ? 'application/octet-stream' : 'application/json',
      },
      body: file ? data : JSON.stringify(data),
    });
    if (!r.ok) throw Error('Play API ' + method + ' failed with status ' + r.status);
    return r.status === 204 ? {} : r.json();
  }
  const { id } = await call('POST', app, {});
  if (!/^[\w-]{1,200}$/.test(id || '')) throw Error('Missing Play edit');
  const edit = app + '/' + id,
    track = edit + '/tracks/internal';
  try {
    const prior = await call('GET', track);
    const releases = prior.releases || [];
    if (releases.some((r) => r.status !== 'completed'))
      throw Error('Resolve the existing internal release first');
    const upload = await call('POST', '/upload' + edit + '/bundles?uploadType=media', bundle);
    if (String(upload.versionCode) !== expected) throw Error('Unexpected Play version code');
    await call('PUT', track, {
      track: 'internal',
      releases: [...releases, { versionCodes: [expected], status: 'draft' }],
    });
    await call('POST', edit + ':commit');
  } catch (e) {
    await call('DELETE', edit).catch(() => {});
    throw e;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  if (env.GITHUB_REPOSITORY !== 'jmor119/todo' || !env.GITHUB_REF?.startsWith('refs/tags/v'))
    throw Error('Expected a release tag');
  await draft(env.PLAY_TOKEN, await readFile(join(env.RUNNER_TEMP, 'signed.aab')), env.GITHUB_RUN_NUMBER);
  console.log('Internal test draft saved. Review in Play Console.');
}
