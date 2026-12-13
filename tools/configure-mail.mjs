// Configure Firebase Authentication email. Accept private inputs through stdin only.
import { readFile } from 'node:fs/promises';
import { sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { text } from 'node:stream/consumers';

const approved = ['todo-test-3e90b', 'todo-c739d'];
const relay = 'smtp.resend.com';
const from = 'no-reply@fiercespeed.nz';
const templateNames = ['verifyEmailTemplate', 'resetPasswordTemplate', 'changeEmailTemplate'];
async function adminClient(project) {
  const credential = JSON.parse(await readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
  if (
    credential.project_id !== project ||
    credential.type !== 'service_account' ||
    !credential.client_email.endsWith('@' + project + '.iam.gserviceaccount.com')
  )
    throw Error();
  const now = Math.floor(Date.now() / 1000);
  const endpoint = 'https://oauth2.googleapis.com/token';
  const encode = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const payload =
    encode({ alg: 'RS256', typ: 'JWT', kid: credential.private_key_id }) +
    '.' +
    encode({
      iss: credential.client_email,
      scope: 'https://www.googleapis.com/auth/identitytoolkit',
      aud: endpoint,
      iat: now - 30,
      exp: now + 300,
    });
  const assertion =
    payload + '.' + sign('RSA-SHA256', Buffer.from(payload), credential.private_key).toString('base64url');
  const auth = await fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!auth.ok) throw Error();
  const { access_token } = await auth.json();
  if (!access_token) throw Error();
  return mailClient(project, access_token);
}
function mailClient(project, access_token) {
  if (!approved.includes(project) || !access_token || /\s/.test(access_token)) throw Error();
  return async (mask, changes) => {
    const url = 'https://identitytoolkit.googleapis.com/v2/projects/' + project + '/config';
    const reply = await fetch(mask ? url + '?updateMask=' + mask.join(',') : url, {
      method: mask ? 'PATCH' : 'GET',
      headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      body: mask ? JSON.stringify({ notification: { sendEmail: changes } }) : undefined,
    });
    if (!reply.ok) {
      console.error('Firebase configuration HTTP', reply.status);
      throw Error();
    }
    const config = await reply.json();
    return config.notification?.sendEmail || {};
  };
}
export async function applyMail(project, mode, secret, api) {
  if (!approved.includes(project) || !['--brand', '--smtp', '--status'].includes(mode)) throw Error();
  if (mode === '--smtp' && !/^re_[a-zA-Z0-9_-]{16,}$/.test(secret)) throw Error();
  const call = api || (await adminClient(project));
  const title = project === approved[0] ? 'Closing the Loops Test' : 'Closing the Loops';
  const before = await call();
  const verify = (mail) =>
    mail.method === 'CUSTOM_SMTP' &&
    mail.smtp?.host === relay &&
    mail.smtp.port === 465 &&
    mail.smtp.securityMode === 'SSL' &&
    mail.smtp.senderEmail === from;
  if (mode === '--smtp') {
    if (before.smtp && !verify(before)) throw Error();
    await call(['notification.sendEmail.method', 'notification.sendEmail.smtp'], {
      method: 'CUSTOM_SMTP',
      smtp: {
        senderEmail: from,
        host: relay,
        port: 465,
        securityMode: 'SSL',
        username: 'resend',
        password: secret,
      },
    });
  }
  if (mode === '--brand') {
    const properties = Object.fromEntries(
      templateNames.map((name) => [name, { senderDisplayName: title }]),
    );
    await call(
      templateNames.map((n) => 'notification.sendEmail.' + n + '.senderDisplayName'),
      properties,
    );
  }
  const after = mode === '--status' ? before : await call();
  const branded = templateNames.every((n) => after[n]?.senderDisplayName === title);
  if ((mode === '--smtp' && !verify(after)) || (mode === '--brand' && !branded)) throw Error();
  return {
    project,
    branded,
    relay: verify(after) ? 'Resend' : after.method === 'DEFAULT' ? 'Firebase' : 'check configuration',
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [project, mode, ...rest] = process.argv.slice(2);
    if (rest.length || (['--smtp', '--gcloud-smtp'].includes(mode) && process.stdin.isTTY)) throw Error();
    if (mode === '--gcloud-smtp') {
      const { accessToken, key } = JSON.parse(await text(process.stdin));
      const result = await applyMail(project, '--smtp', key, mailClient(project, accessToken));
      console.log(result.relay);
    } else {
      const password = mode === '--smtp' ? (await text(process.stdin)).trim() : '';
      console.log(await applyMail(project, mode, password));
    }
  } catch {
    console.error(
      'Email configuration could not be verified. Check the project, permissions and secret source.',
    );
    process.exitCode = 1;
  }
}
