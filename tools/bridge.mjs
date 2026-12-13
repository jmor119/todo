// An MCP stdio client for the scoped HTTP server. No credentials in the command line or on disk.
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const client = 'loops-desktop';
const redirect = 'http://127.0.0.1:4174/finish';
const entry = {
  name: 'connect',
  description:
    'Get a one-time sign-in link for the person at this computer. Show the link to them. They choose a list and a space. Refresh the tool list after approval.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
};
const result = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });
const random = () => randomBytes(32).toString('base64url');

export function bridge({ target = 'local', write = false, notify = () => {}, fetcher = fetch } = {}) {
  const origin = new Map([
    ['local', 'http://127.0.0.1:4173'],
    ['test', 'https://todo-test-3e90b.web.app'],
    ['production', 'https://todo-c739d.web.app'],
  ]).get(target);
  if (!origin) throw Error('Unknown target.');
  const scope = write ? 'tasks.read tasks.write' : 'tasks.read';
  const resource = origin + '/mcp';
  let token,
    until = 0,
    callback,
    timer,
    ready = false,
    closed = false;
  function forget() {
    const connected = !!token;
    token = undefined;
    until = 0;
    if (connected && !closed) notify();
  }
  function cancel() {
    clearTimeout(timer);
    callback?.close();
    callback = undefined;
  }
  async function post(path, form) {
    const res = await fetcher(origin + path, {
      method: 'POST',
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    });
    if (!res.ok) throw Error('Request failed.');
    return res.json();
  }
  async function connect() {
    if (callback) throw Error('Already pairing.');
    const state = random(),
      verifier = random();
    const params = new URLSearchParams({
      response_type: 'code',
      resource,
      client_id: client,
      redirect_uri: redirect,
      state,
      scope,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    const server = createServer(
      { maxHeaderSize: 32768, requestTimeout: 20000, headersTimeout: 7000 },
      async (req, res) => {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('Connection', 'close');
        const reject = () => {
          res.writeHead(400);
          res.end('The connection was not approved. Close this tab and request a new sign-in link.');
        };
        if (
          req.method !== 'GET' ||
          req.headers.host !== '127.0.0.1:4174' ||
          !req.url.startsWith('/finish?') ||
          callback !== server
        )
          return reject();
        const p = new URL(req.url, redirect).searchParams;
        if (p.get('state') !== state || p.getAll('state').length !== 1) return reject();
        cancel();
        if (p.has('error') || !p.get('code') || p.getAll('code').length !== 1) return reject();
        try {
          const data = await post('/oauth/token', {
            grant_type: 'authorization_code',
            code: p.get('code'),
            code_verifier: verifier,
            resource,
            client_id: client,
            redirect_uri: redirect,
          });
          if (
            closed ||
            callback ||
            data.scope !== scope ||
            data.token_type !== 'Bearer' ||
            typeof data.access_token !== 'string' ||
            !data.access_token ||
            !Number.isInteger(data.expires_in) ||
            data.expires_in < 1 ||
            data.expires_in > 900
          )
            return reject();
          token = data.access_token;
          until = Date.now() + data.expires_in * 1000;
          res.end(
            'Closing the Loops connected. Return to your assistant and refresh its tools. You may close this tab.',
          );
          notify();
        } catch {
          reject();
        }
      },
    );
    server.maxConnections = 8;
    callback = server;
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(4174, '127.0.0.1', resolve);
      });
    } catch (e) {
      cancel();
      throw e;
    }
    timer = setTimeout(cancel, 180000);
    return origin + '/oauth/authorize?' + params;
  }
  async function handle(msg) {
    if (closed || !msg || msg.jsonrpc !== '2.0' || !['number', 'string'].includes(typeof msg.id)) return;
    const base = { jsonrpc: '2.0', id: msg.id };
    const reply = (result) => ({ ...base, result });
    const error = (code, message) => ({ ...base, error: { code, message } });
    if (msg.method === 'initialize') {
      ready = true;
      const versions = ['2025-11-25', '2025-06-18', '2025-03-26'];
      return reply({
        protocolVersion: versions.includes(msg.params?.protocolVersion)
          ? msg.params.protocolVersion
          : versions[0],
        capabilities: { tools: { listChanged: true } },
        serverInfo: { name: 'closing-the-loops', version: '0.2.0' },
      });
    }
    if (msg.method === 'ping') return reply({});
    if (!ready) return error(-32002, 'Initialize first.');
    if (!['tools/list', 'tools/call'].includes(msg.method)) return error(-32601, 'Unknown method.');
    if (Date.now() >= until) forget();
    if (!token) {
      if (msg.method === 'tools/list') return reply({ tools: [entry] });
      if (msg.params?.name !== 'connect')
        return reply(result('Call connect to authorise a space first.', true));
      try {
        return reply(
          result(
            'Open this link on this computer within three minutes. Requested access is ' +
              scope +
              '.\n' +
              (await connect()),
          ),
        );
      } catch {
        return reply(
          result(
            'A sign-in is pending or local port 4174 is in use. Finish that sign-in or retry in three minutes.',
            true,
          ),
        );
      }
    }
    try {
      const r = await fetcher(resource, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify(msg),
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
      if (r.status === 401) {
        forget();
        return msg.method === 'tools/list'
          ? reply({ tools: [entry] })
          : reply(result('Access expired or was revoked. Call connect to sign in again.', true));
      }
      if (!r.ok) throw Error();
      const body = await r.json();
      if (body.jsonrpc !== '2.0' || body.id !== msg.id) throw Error();
      return body;
    } catch {
      return error(
        -32000,
        'Could not confirm this operation. Check the server and review the list before retrying.',
      );
    }
  }
  async function close() {
    closed = true;
    cancel();
    if (token) await post('/oauth/revoke', { client_id: client, token }).catch(() => {});
    forget();
  }
  return { handle, close };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (
    args.some((x) => !['--test', '--production', '--write'].includes(x)) ||
    (args.includes('--test') && args.includes('--production'))
  )
    throw Error('Choose one environment and optionally --write.');
  const emit = (value) => process.stdout.write(JSON.stringify(value) + '\n');
  const app = bridge({
    target: args.includes('--test') ? 'test' : args.includes('--production') ? 'production' : 'local',
    write: args.includes('--write'),
    notify: () => emit({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' }),
  });
  try {
    for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
      try {
        const response = await app.handle(JSON.parse(line));
        if (response) emit(response);
      } catch {
        emit({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid request.' } });
      }
    }
  } finally {
    await app.close();
  }
}
