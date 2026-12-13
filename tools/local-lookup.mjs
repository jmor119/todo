// Only called by the loopback development server. No token logging or persistence.
import { json } from 'node:stream/consumers';
try {
  const { apiKey, idToken } = await json(process.stdin);
  const res = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) throw Error();
  const { users } = await res.json();
  if (users?.length !== 1) throw Error();
  const { localId, email, emailVerified, disabled, validSince } = users[0];
  process.stdout.write(
    JSON.stringify({ users: [{ localId, email, emailVerified, disabled, validSince }] }),
  );
} catch {
  process.exitCode = 1;
}
