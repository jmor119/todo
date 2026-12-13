// Resolve public Firebase web settings from the selected project with the
// deployment job's short-lived identity. No account keys are stored in CI.
import { text } from 'node:stream/consumers';
import { appendFile } from 'node:fs/promises';
const { PROJECT, WEB_APP_ID, GITHUB_ENV } = process.env;
try {
  const id = { 'todo-test-3e90b': '765749504763', 'todo-c739d': '280606548665' }[PROJECT];
  if (!id || !/^1:[0-9]+:web:[a-f0-9]+$/.test(WEB_APP_ID) || WEB_APP_ID.split(':')[1] !== id) throw Error();
  const token = (await text(process.stdin)).trim();
  if (!token) throw Error();
  const url =
    'https://firebase.googleapis.com/v1beta1/projects/' + PROJECT + '/webApps/' + WEB_APP_ID + '/config';
  const r = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error();
  const data = await r.json();
  if (
    data.projectId !== PROJECT ||
    data.appId !== WEB_APP_ID ||
    !/^AIza[A-Za-z0-9_-]{35}$/.test(data.apiKey)
  )
    throw Error();
  if (process.env.GITHUB_ACTIONS === 'true' && GITHUB_ENV) {
    console.log('::add-mask::' + data.apiKey);
    await appendFile(GITHUB_ENV, 'WEB_API_KEY=' + data.apiKey + '\n');
  }
  console.log('Verified web client for', PROJECT);
} catch {
  console.error('Unable to resolve the expected Firebase web client.');
  process.exitCode = 1;
}
