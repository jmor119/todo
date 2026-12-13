// One local MCP session per explicitly selected private scope. The host supplies
// a short-lived Firebase ID token. No secrets or tokens go through tool arguments.
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import D from '../app/domain.js';

const itemId = { type: 'string', pattern: '^[0-9a-f-]{36}$' };
const title = { type: 'string', minLength: 1, maxLength: 300 };
function tool(name, description, properties = {}, required = [], readOnlyHint = true) {
  return {
    name,
    description,
    inputSchema: { type: 'object', properties, required, additionalProperties: false },
    annotations: { readOnlyHint },
  };
}
const catalog = [
  tool(
    'list_items',
    'List items in the selected private scope. No source content or other spaces are included.',
    {
      list: {
        enum: [
          'inbox',
          'ready',
          'active',
          'paused',
          'waiting',
          'agenda',
          'someday',
          'tickler',
          'reference',
          'done',
          'event',
        ],
      },
      offset: { type: 'integer', minimum: 0 },
    },
    ['list'],
  ),
  tool('get_item', 'Inspect one item in the selected scope.', { id: itemId }, ['id']),
  tool('next_action', 'Suggest one existing ready action using the current context and free time.'),
  tool(
    'search_items',
    'Search titles and categories in this space.',
    { query: title, offset: { type: 'integer', minimum: 0 } },
    ['query'],
  ),
  tool(
    'agenda',
    'Read dated work in this space for an inclusive date range.',
    {
      from: { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
      through: { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
      offset: { type: 'integer', minimum: 0 },
    },
    ['from', 'through'],
  ),
  tool('list_projects', 'List outcomes in this space.', { offset: { type: 'integer', minimum: 0 } }),
  tool('capture', 'Save a private note for later clarification.', { title }, ['title'], false),
  tool(
    'clarify',
    'Decide the next action or file a private Inbox note.',
    {
      id: itemId,
      title,
      list: { enum: ['ready', 'waiting', 'agenda', 'reference', 'someday', 'tickler'] },
      who: { type: 'string', maxLength: 120 },
      date: { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
      minutes: { type: 'integer', minimum: 1, maximum: 1440 },
      context: { enum: D.contexts },
      energy: { enum: D.energy },
    },
    ['id', 'title', 'list'],
    false,
  ),
  tool(
    'change_progress',
    'Start, pause, resume, finish or reopen one action.',
    { id: itemId, action: { enum: ['Start', 'Pause', 'Resume', 'Complete', 'Reopen', 'Revisit'] } },
    ['id', 'action'],
    false,
  ),
];

function validArgs(schema, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return false;
  if (!schema.required.every((k) => Object.hasOwn(args, k))) return false;
  return Object.entries(args).every(([k, v]) => {
    if (!Object.hasOwn(schema.properties, k)) return false;
    const rule = schema.properties[k];
    if (rule.enum) return rule.enum.includes(v);
    if (rule.type === 'integer')
      return Number.isInteger(v) && v >= rule.minimum && v <= (rule.maximum ?? Number.MAX_SAFE_INTEGER);
    return (
      typeof v === 'string' &&
      (!rule.pattern || new RegExp(rule.pattern).test(v)) &&
      v.length <= (rule.maxLength ?? 300) &&
      v.length >= (rule.minLength ?? 0)
    );
  });
}
export function server({ project, token, scope, tenant = 'personal', write = false, fetcher = fetch }) {
  if (
    !['todo-test-3e90b', 'todo-c739d'].includes(project) ||
    !token ||
    !(tenant === 'personal' || /^[0-9a-f]{32}$/.test(tenant)) ||
    !(scope === 'unfiled' || /^[0-9a-f-]{36}$/.test(scope))
  )
    throw Error('Configure an approved project, an ID token and one explicit space ID or unfiled.');
  const space = scope === 'unfiled' ? '' : scope;
  const tools = catalog.filter((t) => write || t.annotations.readOnlyHint);
  const request = async (body) => {
    const response = await fetcher('https://' + project + '.web.app/api/v1/list', {
      method: body ? 'PUT' : 'GET',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'X-Loops-Tenant': tenant,
      },
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw Error('Cloud request failed.');
    return response.json();
  };
  const view = (i) =>
    i
      ? {
          id: i.id,
          title: i.title,
          list: i.list,
          minutes: i.minutes,
          context: i.context,
          energy: i.energy,
          date: i.date,
          time: i.time,
          who: i.who,
          completed: i.completed,
        }
      : null;
  async function execute(name, args) {
    const t = tools.find((t) => t.name === name);
    if (!t || !validArgs(t.inputSchema, args)) throw Error('Invalid tool or input.');
    const { data: stored, version } = await request();
    const data = stored ? D.validate(stored) : D.blank();
    if (space && !data.spaces.some((s) => s.id === space)) throw Error('Space unavailable.');
    const permitted = data.items.filter((i) => i.space === space && i.list !== 'trash');
    const target = permitted.find((i) => i.id === args.id);
    if (args.id && !target) throw Error('Item unavailable.');
    if (['list_projects', 'search_items', 'agenda'].includes(name)) {
      const start = args.offset || 0;
      let rows;
      if (name === 'list_projects')
        rows = data.projects
          .filter((p) => p.space === space)
          .map(({ id, name, closed }) => ({ id, name, closed }));
      else if (name === 'search_items')
        rows = permitted
          .filter((i) =>
            [i.title, i.category].some((v) => v && v.toLowerCase().includes(args.query.toLowerCase())),
          )
          .map(view);
      else
        rows = permitted
          .filter((i) => i.date >= args.from && i.date <= args.through && i.list !== 'done')
          .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
          .map(view);
      return {
        items: rows.slice(start, start + 50),
        nextOffset: start + 50 < rows.length ? start + 50 : null,
      };
    }
    if (name === 'list_items') {
      const start = args.offset || 0,
        matching = permitted.filter((i) => i.list === args.list);
      return {
        items: matching.slice(start, start + 50).map(view),
        nextOffset: start + 50 < matching.length ? start + 50 : null,
      };
    }
    if (name === 'get_item') return view(target);
    if (name === 'next_action') {
      // Filter candidates without exporting the other calendars used for availability.
      const available = D.gap(data);
      if (!available) return null;
      return view(
        D.recommend({ ...data, items: permitted, settings: { ...data.settings, minutes: available } }),
      );
    }
    let result = target;
    if (name === 'capture') result = D.capture(data, args.title, space);
    if (name === 'clarify') {
      if (target.list !== 'inbox') throw Error('Expected an Inbox item.');
      D.decide(data, target.id, { ...args, who: args.who || '', space });
    }
    if (name === 'change_progress') D.change(data, target.id, args.action);
    D.validate(data);
    data.revision++;
    await request({ data, version });
    return view(result);
  }
  let ready = false;
  return async (message) => {
    if (!message || message.jsonrpc !== '2.0' || !Object.hasOwn(message, 'id')) return null;
    const base = { jsonrpc: '2.0', id: message.id };
    const reply = (result) => ({ ...base, result });
    const error = (code, text) => ({ ...base, error: { code, message: text } });
    if (message.method === 'initialize') {
      ready = true;
      return reply({
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'closing-the-loops', version: '0.1.0' },
      });
    }
    if (message.method === 'ping') return reply({});
    if (!ready) return error(-32002, 'Initialize first.');
    if (message.method === 'tools/list') return reply({ tools });
    if (message.method !== 'tools/call') return error(-32601, 'Unknown method.');
    const { name, arguments: args = {} } = message.params || {};
    const t = tools.find((t) => t.name === name);
    if (!t || !validArgs(t.inputSchema, args)) return error(-32602, 'Tool unavailable or invalid arguments.');
    try {
      return reply({ content: [{ type: 'text', text: JSON.stringify(await execute(name, args)) }] });
    } catch {
      return reply({
        isError: true,
        content: [
          {
            type: 'text',
            text: 'Unable to confirm this operation. Check access, refresh and verify current state before retrying.',
          },
        ],
      });
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const handle = server({
    project: process.env.LOOPS_PROJECT,
    token: process.env.LOOPS_ID_TOKEN,
    scope: process.env.LOOPS_SPACE_ID,
    tenant: process.env.LOOPS_TENANT_ID,
    write: process.env.LOOPS_WRITE === 'true',
  });
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    let response;
    try {
      response = await handle(JSON.parse(line));
    } catch {
      response = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON.' } };
    }
    if (response) process.stdout.write(JSON.stringify(response) + '\n');
  }
}
