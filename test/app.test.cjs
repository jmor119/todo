const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const key = 'closing-the-loops.v1';
const tick = () => new Promise((resolve) => setImmediate(resolve));
async function open(t, saved = null, signedOut = false, google = false) {
  const dom = new JSDOM(fs.readFileSync('app/index.html', 'utf8'), {
    url: 'http://localhost/',
    runScripts: 'outside-only',
  });
  const w = dom.window,
    d = w.document,
    errors = [];
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  w.addEventListener('error', (e) => errors.push(e.message));
  w.structuredClone = structuredClone;
  w.confirm = () => false;
  Object.defineProperty(w, 'crypto', { value: require('node:crypto').webcrypto });
  w.TextEncoder = TextEncoder;
  w.TextDecoder = TextDecoder;
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const fixture = {
    verified: true,
    blocked: false,
    stale: false,
    calls: [],
    tenants: [{ id: 'personal', name: 'Personal', role: 'private' }],
  };
  if (google) {
    const auth = {
      async setPersistence(value) {
        assert.equal(value, 'memory');
      },
      async signInWithPopup(provider) {
        assert.equal(provider.parameters.prompt, 'select_account');
        fixture.popups = (fixture.popups || 0) + 1;
        if (fixture.popupError) throw { code: fixture.popupError };
        return {
          user: { email: 'social@example.test', emailVerified: true, getIdToken: async () => 'fake-session' },
        };
      },
      async signOut() {
        fixture.released = true;
      },
    };
    w.firebase = {
      apps: [],
      initializeApp(opts) {
        assert.equal(opts.authDomain, 'todo-test-3e90b.firebaseapp.com');
        return { auth: () => auth };
      },
      auth: {
        Auth: { Persistence: { NONE: 'memory' } },
        GoogleAuthProvider: class {
          setCustomParameters(params) {
            this.parameters = params;
          }
        },
      },
    };
  }
  const email = 'test@example.test';
  const lists = { personal: saved };
  fixture.lists = lists;
  w.localStorage.setItem(key, 'private record from an older install');
  w.fetch = async (url, req) => {
    fixture.calls.push(url);
    const body = JSON.parse(req.body || '{}');
    if (url === '/api/v1/client')
      return Response.json({
        projectId: 'todo-test-3e90b',
        apiKey: 'fixture',
        social: google ? 'google.com' : '',
      });
    if (url.startsWith('https://identitytoolkit.googleapis.com/'))
      return Response.json(
        url.includes(':lookup')
          ? { users: [{ email, emailVerified: fixture.verified }] }
          : { idToken: 'fake-session' },
      );
    assert.equal(req.headers.Authorization, 'Bearer fake-session');
    if (fixture.blocked) return new Response(null, { status: 401 });
    if (url === '/api/v1/tenants') {
      if (body.action === 'create') {
        const org = {
          name: body.name,
          role: 'owner',
          id: String.fromCharCode(97 + fixture.tenants.length).repeat(32),
        };
        fixture.tenants.push(org);
        return Response.json(org);
      }
      if (body.action === 'invite') return Response.json({ code: 'single-use-code' });
      return Response.json({ email, tenants: fixture.tenants });
    }
    if (url.endsWith('/connections'))
      return Response.json(
        fixture.source
          ? fixture.source(body, req.headers['X-Loops-Tenant'])
          : { links: [], available: {}, version: '' },
      );
    if (url.endsWith('/ai') || url.endsWith('/team')) {
      if (!fixture.workspace && url.endsWith('/team') && req.method === 'GET')
        return Response.json({ me: 'a', members: [], items: [] });
      assert(fixture.workspace);
      return Response.json(fixture.workspace(url, req.method, body, req.headers['X-Loops-Tenant']));
    }
    assert.equal(url, '/api/v1/list');
    const id = req.headers['X-Loops-Tenant'];
    assert(fixture.tenants.some((t) => t.id === id));
    if (req.method === 'PUT') {
      if (fixture.stale) return new Response(null, { status: 409 });
      lists[id] = JSON.stringify(body.data);
    }
    return Response.json({ version: 'v1', data: JSON.parse(lists[id] || 'null') });
  };
  for (const script of d.querySelectorAll('script[src]'))
    w.eval(fs.readFileSync('app/' + script.getAttribute('src'), 'utf8'));
  await tick();
  function field(name) {
    const el = d.querySelector('dialog [name="' + name + '"]') || d.querySelector('[name="' + name + '"]');
    assert(el, name);
    return el;
  }
  function set(name, value) {
    const el = field(name);
    el.value = value;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  async function click(text, area) {
    const container = d.querySelector(area || (d.querySelector('dialog').open ? 'dialog' : '#app'));
    const button = [...container.querySelectorAll('button')].find(
      (b) =>
        b.textContent.trim().replace(/^(Inbox)\d+$/, '$1') === text || b.getAttribute('aria-label') === text,
    );
    assert(button, 'Missing button ' + text + ' in ' + container.textContent.trim().slice(0, 550));
    button.click();
    await tick();
    assert.deepEqual(errors, []);
  }
  function has(text) {
    assert(
      d.body.textContent.includes(text),
      'Missing ' + text + ' in ' + d.body.textContent.trim().slice(-440),
    );
  }
  async function login() {
    set('email', email);
    set('password', 'fixture only long password');
    await click('Sign in');
  }
  if (!signedOut) {
    await login();
    has('Capture');
  }
  return {
    fixture,
    login,
    w,
    d,
    set,
    click,
    field,
    has,
    save: () => lists.personal,
    state: () => JSON.parse(lists.personal),
  };
}
test('UI captures privately, creates a space inline and persists work across reloads', async (t) => {
  const a = await open(t);
  await a.click('Capture');
  a.set('title', '<b>Call builder</b>');
  a.set('space', 'new');
  a.set('spaceName', 'Renovation');
  await a.click('Save to Inbox');
  a.has('<b>Call builder</b>');
  assert.equal(a.d.querySelector('.task-title b'), null);
  await a.click('Clarify');
  assert.equal(a.field('space').value, a.state().spaces[0].id);
  a.set('title', 'Phone builder');
  a.set('outcome', 'Roof fixed');
  a.set('minutes', '2');
  await a.click('Save decision');
  const b = await open(t, a.save());
  b.has('Phone builder');
  await b.click('Start');
  await b.click('Pause');
  await b.click('Resume');
  await b.click('Done', 'main .content');
  await b.click('Done', 'aside');
  b.has('Finished');
  await b.click('Reopen');
  await b.click('Projects');
  b.has('Roof fixed');
  await b.click('Phone builder');
  b.has('<b>Call builder</b>');
  assert.deepEqual(
    b.state().items[0].history.map((h) => h.action),
    ['Captured', 'Clarified', 'Started', 'Paused', 'Resumed', 'Completed', 'Reopened'],
  );
});
test('UI clarifies, files and restores notes and resumes the 11-step review', async (t) => {
  const a = await open(t);
  await a.click('Capture');
  a.set('title', 'Save idea');
  await a.click('Save to Inbox');
  await a.click('Weekly Review');
  await a.click('Checked · Next');
  await a.click('Checked · Next');
  a.has('Clear your Inbox');
  await a.click('Inbox', 'aside');
  await a.click('Clarify');
  a.set('list', 'someday');
  await a.click('Save decision');
  await a.click('All lists');
  await a.click('Someday / Maybe');
  await a.click('Save idea');
  await a.click('Move to Trash');
  await a.click('All lists');
  await a.click('Trash');
  await a.click('Restore');
  const b = await open(t, a.save());
  await b.click('Weekly Review');
  b.has('Step 2 of 11');
  for (let n = 2; n < 11; n++) await b.click('Checked · Next');
  await b.click('Finish review');
  assert.equal(b.state().review.finished.length, 1);
  assert.equal(b.state().items[0].list, 'someday');
});
test('UI protects data on validation errors, conflicts and storage races', async (t) => {
  const a = await open(t);
  await a.click('Calendar');
  await a.click('Add appointment');
  a.set('title', 'Planning');
  a.set('time', '14:00');
  await a.click('Save');
  a.has('Planning');
  await a.click('Add appointment');
  a.set('title', 'Double booking');
  a.set('time', '14:15');
  await a.click('Save');
  a.has('Time overlaps');
  assert.equal(a.state().items.length, 1);
  await a.click('Cancel');
  await a.click('Capture');
  a.set('title', 'Keep draft');
  const saved = a.save();
  a.fixture.stale = true;
  await a.click('Save to Inbox');
  a.has('another session');
  assert.equal(a.field('title').value, 'Keep draft');
  assert.equal(a.save(), saved);
});
test('UI handles time, energy and context, filters, waits and due ticklers', async (t) => {
  const a = await open(t);
  await a.click('Settings', 'aside');
  await a.click('Edit preferences');
  a.set('name', 'Mel');
  a.set('minutes', '5');
  await a.click('Save preferences');
  await a.click('Today');
  a.has('Hello, Mel');
  await a.click('Capture');
  a.set('title', 'Quote');
  await a.click('Save to Inbox');
  await a.click('Clarify');
  a.set('list', 'waiting');
  a.set('who', 'Ari');
  await a.click('Save decision');
  await a.click('Waiting For');
  a.has('Ari');
  await a.click('Done', 'main .content');
  await a.click('Done', 'aside');
  a.has('Quote');
  await a.click('Capture');
  a.set('title', 'Check response');
  await a.click('Save to Inbox');
  await a.click('Clarify');
  a.set('list', 'tickler');
  a.set('date', '2024-01-02');
  await a.click('Save decision');
  await a.click('Today');
  a.has('Needs a check');
  await a.click('To Inbox');
  await a.click('Search');
  a.set('search', 'response');
  assert.equal(a.d.querySelectorAll('#results article').length, 1);
});

test('UI reviews Go tasks once per source, imported events and selected email subjects', async (t) => {
  const a = await open(t);
  async function file(name, contents) {
    const el = a.field(name);
    Object.defineProperty(el, 'files', {
      configurable: true,
      value: [{ size: contents.length, text: async () => contents }],
    });
    el.dispatchEvent(new a.w.Event('change', { bubbles: true }));
    await tick();
  }
  const batch = JSON.stringify({
    kind: 'loops-go-v1',
    workspace: 'Field team',
    items: [{ key: 'a'.repeat(64), title: 'Confirm roster' }],
  });
  await a.click('Connections', 'aside');
  await file('goFile', batch);
  a.field('goSelection').click();
  await a.click('Capture selected');
  a.has('Confirm roster');
  a.has('Go · Field team');
  await a.click('Connections', 'aside');
  await file('goFile', batch);
  a.has('No new tasks');
  await file(
    'calendarFile',
    'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:unique1\nDTSTART:20270101T110000\nDTEND:20270101T114500\nSUMMARY:Planning\nEND:VEVENT\nEND:VCALENDAR',
  );
  await a.click('Import events');
  assert.equal(a.state().items[0].minutes, 45);
  await a.click('Connections', 'aside');
  await file('emailFile', 'Subject: Pick a date\r\n\r\nprivate body');
  await a.click('Save to Inbox');
  a.has('Pick a date');
  assert.doesNotMatch(a.save(), /private body/);
});
test('backup restore requires confirmation and rejects corrupt files', async (t) => {
  const a = await open(t);
  await a.click('Capture');
  a.set('title', 'Keep me');
  await a.click('Save to Inbox');
  await a.click('Settings', 'aside');
  const restore = async (text) => {
    const el = a.field('restore');
    Object.defineProperty(el, 'files', {
      configurable: true,
      value: [{ size: text.length, text: async () => text }],
    });
    el.dispatchEvent(new a.w.Event('change', { bubbles: true }));
    await tick();
  };
  const before = a.save();
  await restore('{}');
  assert.equal(a.save(), before);
  const copy = a.state();
  copy.items[0].title = 'A replacement';
  await restore(JSON.stringify(copy));
  assert.equal(a.save(), before);
  await a.click('Cancel');
  await restore(JSON.stringify(copy));
  await a.click('Replace list');
  a.has('A replacement');
});
test('cloud storage sends the authenticated token and only updates version after success', async (t) => {
  const a = await open(t);
  const requests = [];
  const results = [{ data: null, version: '' }, { version: 'v1' }, 409, { version: 'v2' }];
  a.w.fetch = async (url, req) => {
    assert.equal(url, '/api/v1/list');
    assert.equal(req.headers.Authorization, 'Bearer stub');
    assert.equal(req.headers['X-Loops-Tenant'], 'personal');
    requests.push(req.body ? JSON.parse(req.body) : null);
    const response = results.shift();
    return response === 409 ? new Response(null, { status: 409 }) : Response.json(response);
  };
  const store = a.w.ListStore.session({ getIdToken: async () => 'stub' }, () => assert.fail()).list(
    'personal',
  );
  const data = await store.load();
  await store.save(data);
  await assert.rejects(store.save(data), /another session/);
  await store.save(data);
  assert.deepEqual(
    requests.slice(1).map((r) => r.version),
    ['', 'v1', 'v1'],
  );
  assert.equal(a.save(), null);
});

test('requires verification before reading a list, ignores old device data, clears the session on exit', async (t) => {
  const a = await open(t, null, true);
  assert.deepEqual(a.fixture.calls, ['/api/v1/client']);
  assert.equal(a.d.querySelector('aside'), null);
  a.fixture.verified = false;
  await a.login();
  a.has('Verify your email first');
  assert(!a.fixture.calls.includes('/api/v1/list'));
  await a.click('Reset password');
  a.set('email', 'test@example.test');
  await a.click('Reset password');
  a.has('If your account is eligible');
  a.fixture.verified = true;
  await a.login();
  await a.click('Capture');
  a.set('title', 'Never show after logout');
  await a.click('Save to Inbox');
  await a.click('Sign out');
  assert.equal(a.d.querySelector('aside'), null);
  assert(!a.d.body.textContent.includes('Never show'));
  assert.equal(a.w.localStorage.getItem(key), 'private record from an older install');
  assert.equal(a.w.sessionStorage.length, 0);
});
test('Settings lists all memberships and limits management to the chosen organisation', async (t) => {
  const a = await open(t);
  await a.click('Manage');
  for (const name of ['Family', 'Studio', 'Studio']) {
    await a.click('Create organisation');
    a.set('name', name);
    await a.click('Create');
  }
  const list = () => a.d.querySelector('[aria-label="Your organisations"]');
  assert.equal(list()?.querySelectorAll('li').length, 4);
  assert.equal(list().querySelectorAll('[aria-current="true"]').length, 1);
  assert.match(list().textContent, /Family/);
  assert.match(list().textContent, /cccccc/);
  assert.match(list().textContent, /dddddd/);
  a.fixture.tenants[1].role = 'member';
  await a.click('Switch to Family · bbbbbb');
  assert.equal(a.field('tenant').value, 'b'.repeat(32));
  a.has('Leave organisation');
  assert(!a.d.body.textContent.includes('Invite member'));
  await a.click('Switch to Personal');
  assert.equal(a.field('tenant').value, 'personal');
  assert(!a.d.body.textContent.includes('Leave organisation'));
});
test('All organisations combines Today, Calendar and lists while keeping writes scoped', async (t) => {
  const D = require('../app/domain.js');
  const a = await open(t, null, true);
  const date = D.day(new Date());
  const names = ['Home', 'Work', 'Family', 'Studio'];
  for (const [n, name] of names.entries()) {
    const id = n ? String(n).repeat(32) : 'personal';
    if (n) a.fixture.tenants.push({ id, name, role: 'owner' });
    const data = D.blank();
    const entry = D.capture(data, name + ' call');
    D.decide(data, entry.id, {
      list: 'event',
      title: entry.title,
      date,
      time: '0' + (9 - n) + ':00',
      minutes: 15,
    });
    const note = D.capture(data, name + ' note');
    if (n) note.id = JSON.parse(a.fixture.lists.personal).items[0].id;
    a.fixture.lists[id] = JSON.stringify(data);
  }
  a.fixture.workspace = (_url, _method, _body, id) => ({
    me: 'a',
    members: [],
    items:
      id === '3'.repeat(32)
        ? [{ kind: 'delegate', from: 'b', to: 'a', date, state: 'Accepted', title: 'Finish team work' }]
        : [],
  });
  await a.login();
  a.has('Finish team work');
  assert.equal(a.field('tenant').value, 'all');
  const titles = () => [...a.d.querySelectorAll('.slot .task-title')].map((b) => b.textContent);
  const expected = names.map((x) => x + ' call').reverse();
  assert.deepEqual(titles(), expected);
  await a.click('Calendar', 'aside');
  assert.deepEqual(titles(), expected);
  await a.click('Week');
  a.set('tenant', '1'.repeat(32));
  await tick();
  assert.equal(a.d.querySelector('.modes [aria-pressed=true]').textContent, 'Week');
  assert.deepEqual(titles(), ['Work call']);
  assert(!a.d.body.textContent.includes('Finish team work'));
  a.set('tenant', 'all');
  await tick();
  assert.deepEqual(titles(), expected);
  await a.click('Inbox', 'aside');
  for (const name of names) a.has(name + ' note');
  const previous = a.save();
  await a.click('Capture');
  a.set('title', 'For Studio');
  a.set('captureTenant', '3'.repeat(32));
  await a.click('Save to Inbox');
  assert.equal(a.save(), previous);
  assert.equal(JSON.parse(a.fixture.lists['3'.repeat(32)]).items[0].title, 'For Studio');
  assert.equal(a.field('tenant').value, 'all');
  await a.click('Family note');
  assert.equal(a.field('tenant').value, '2'.repeat(32));
  assert.match(a.d.querySelector('dialog').textContent, /Family note/);
  assert(!a.d.body.textContent.includes('Studio note'));
  await a.click('Close');
  a.set('tenant', 'all');
  await tick();
  a.fixture.tenants = a.fixture.tenants.filter((t) => t.name !== 'Studio');
  Object.defineProperty(a.d, 'hidden', { value: false });
  a.w.dispatchEvent(new a.w.Event('focus'));
  await tick();
  assert(!a.d.body.textContent.includes('Studio note'));
  assert(!a.d.body.textContent.includes('For Studio'));
  await a.click('Sign out');
  assert(!a.d.body.textContent.includes('Family note'));
});
test('cross-list suggestions, updates, search, conflicts and incomplete reads stay private', async (t) => {
  const D = require('../app/domain.js');
  const a = await open(t, null, true);
  const team = 'a'.repeat(32),
    unavailable = 'b'.repeat(32);
  a.fixture.tenants.push(
    { id: team, name: 'Team <one>', role: 'member' },
    { id: unavailable, name: 'Unavailable', role: 'owner' },
  );
  a.fixture.lists[unavailable] = '{}';
  const tasks = D.blank();
  const s = D.space(tasks, 'Calls');
  const next = D.capture(tasks, 'Arrange pickup', s);
  D.decide(tasks, next.id, {
    list: 'ready',
    title: next.title,
    space: s,
    minutes: 2,
    context: 'Anywhere',
    energy: 'Low',
    outcome: 'Dispatch order',
  });
  a.fixture.lists[team] = JSON.stringify(tasks);
  await a.login();
  a.has('Some lists could not load');
  a.has('Arrange pickup');
  assert(!a.d.querySelector('.feature [data-action="ws-rank"]'));
  await a.click('Start', '.feature');
  assert.equal(JSON.parse(a.fixture.lists[team]).items[0].list, 'active');
  assert.equal(a.save(), null);
  await a.click('Projects', 'aside');
  a.has('Dispatch order');
  a.has('Team <one>');
  await a.click('Search');
  a.set('search', 'pickup');
  a.has('Arrange pickup');
  await a.click('Calendar', 'aside');
  await a.click('Add appointment');
  a.set('captureTenant', team);
  a.set('space', s);
  a.set('title', 'Office visit');
  a.set('time', '14:30');
  await a.click('Save');
  a.has('Office visit');
  assert.equal(JSON.parse(a.fixture.lists[team]).items[0].space, s);
  assert.equal(a.save(), null);
  await a.click('Add appointment');
  a.set('title', 'Home visit');
  a.set('time', '14:35');
  await a.click('Save');
  a.has('Time overlaps with Team <one> · Office visit');
  assert.equal(a.save(), null);
});
test('organisation switching clears previous work, loss of access closes the list', async (t) => {
  const a = await open(t);
  await a.click('Capture');
  a.set('title', 'Private');
  await a.click('Save to Inbox');
  await a.click('Settings', 'aside');
  await a.click('Create organisation');
  a.set('name', 'Studio');
  await a.click('Create');
  a.has('Studio · owner');
  await a.click('Invite member');
  a.set('email', 'member@example.test');
  await a.click('Create invitation');
  assert.equal(a.field('inviteCode').value, 'single-use-code');
  await a.click('Close');
  await a.click('Inbox', 'aside');
  assert.equal(a.d.querySelectorAll('article').length, 0);
  a.set('tenant', 'personal');
  await tick();
  await a.click('Inbox', 'aside');
  a.has('Private');
  a.fixture.blocked = true;
  await a.click('Capture');
  a.set('title', 'Hidden draft');
  await a.click('Save to Inbox');
  a.has('Your access changed');
  assert(!a.d.querySelector('aside') && !a.d.querySelector('dialog').open);
});
test('AI setup is scoped, preview is explicit and the user saves the suggestion', async (t) => {
  const a = await open(t);
  const info = { admin: true, local: true, models: {}, limit: 10, used: 0, version: 'v1', active: '' };
  let asks = 0;
  a.fixture.workspace = (url, method, body, tenant) => {
    assert.equal(tenant, 'personal');
    if (method === 'GET') return info;
    if (body.action === 'models') {
      assert.equal(body.provider, 'claude');
      assert(!body.ids);
      if (body.key === 'wrong-credential') return { problem: 'credentials' };
      assert.equal(body.key, info.active ? '' : 'synthetic-value');
      return { items: ['sample-model', 'other-model'] };
    }
    if (body.action === 'configure') {
      assert.equal(body.key, 'synthetic-value');
      info.active = 'claude';
      info.models.claude = body.model;
      info.version = 'v2';
      return info;
    }
    assert.equal(body.version, 'v2');
    assert.equal(body.ids.length, 1);
    asks++;
    return body.action === 'clarify'
      ? { suggestion: 'Ask Jo for a quote' }
      : { id: body.ids[0], reason: 'Priority' };
  };
  await a.click('Settings');
  await a.click('AI settings');
  a.d.querySelector('[data-action="ws-config"][data-id="claude"]').click();
  assert(!a.d.querySelector('[name=model]'));
  a.set('apiKey', 'wrong-credential');
  await a.click('Find models');
  a.has('Check the API key');
  a.set('apiKey', 'synthetic-value');
  await a.click('Find models');
  a.has('2 models found');
  assert.equal(info.active, '');
  a.set('model', 'sample-model');
  await a.click('Save and activate');
  a.has('sample-model');
  assert(!a.d.body.innerHTML.includes('synthetic-value'));
  a.d.querySelector('[data-action="ws-config"][data-id="claude"]').click();
  await tick();
  assert.equal(a.field('apiKey').value, '');
  assert.equal(a.field('model').value, 'sample-model');
  a.set('apiKey', 'different-value');
  assert(!a.d.querySelector('[name=model]'));
  await a.click('Close');
  await a.click('Capture');
  a.set('title', 'Quote');
  await a.click('Save to Inbox');
  await a.click('Clarify');
  await a.click('Suggest a next action');
  assert.equal(asks, 0);
  await a.click('Send for suggestion');
  assert.equal(a.state().items[0].list, 'inbox');
  await a.click('Use in Clarify');
  await a.click('Save decision');
  assert.equal(a.state().items[0].title, 'Ask Jo for a quote');
  assert(!a.save().includes('synthetic-value'));
  await a.click('Today');
  await a.click('Ask AI');
  await a.click('Send for suggestion');
  await a.click('View action');
  assert.equal(asks, 2);
  assert.equal(a.state().items[0].list, 'ready');
});
test('team capture requires recipient preview and never sends a private list', async (t) => {
  const a = await open(t);
  const sent = [];
  a.fixture.workspace = (url, method, body, tenant) => {
    assert.equal(tenant, 'b'.repeat(32));
    if (method === 'POST') sent.push(body);
    return {
      me: 'a',
      members: [{ id: 'b', email: 'sam@example.test', intake: true }],
      version: 'v1',
      items: [],
      enabled: false,
    };
  };
  await a.click('Settings');
  await a.click('Create organisation');
  a.set('name', 'Studio');
  await a.click('Create');
  await a.click('Capture');
  a.set('title', 'Phone supplier');
  await a.click('Capture for a teammate');
  a.set('to', 'b');
  await a.click('Review before sending');
  assert.equal(sent.length, 0);
  a.has('sam@example.test');
  await a.click('Confirm and send');
  assert.equal(sent[0].title, 'Phone supplier');
  assert.deepEqual(Object.keys(sent[0]).sort(), ['action', 'id', 'kind', 'title', 'to', 'version']);
  a.has('Team board');
});
test('guided sweep saves passes, plans and checklists with an actionable outcome', async (t) => {
  const a = await open(t);
  await a.click('Start guided sweep');
  a.set('thoughts', 'Phone Pat\nBuy milk');
  await a.click('Save and continue');
  a.has('Digital inboxes');
  assert.equal(a.state().items.length, 2);
  await a.click('Close');
  await a.click('Resume sweep');
  a.has('Digital inboxes');
  await a.click('Close');
  await a.click('Projects');
  await a.click('New project');
  a.set('outcome', 'Holiday booked');
  await a.click('Save project');
  await a.click('Plan & checklist');
  a.set('checklist', 'Book travel\nArrange cover');
  a.set('next', 'Email travel agent');
  await a.click('Save plan');
  a.has('Email travel agent');
  a.d.querySelector('[data-step="0"]').click();
  await tick();
  assert.match(a.state().projects[0].checklist, /^\[x\]/);
});
test('calendar keeps its week and date when choosing a space in any organisation', async (t) => {
  const D = require('../app/domain.js'),
    a = await open(t, null, true);
  const org = '6'.repeat(32),
    data = D.blank(),
    space = D.space(data, 'Launch');
  const date = '2027-03-10';
  for (const title of ['Review', 'Feedback']) {
    const i = D.capture(data, title, space);
    D.decide(data, i.id, { title, space, list: 'event', date, time: '10:00', minutes: 45 });
  }
  a.fixture.tenants.push({ id: org, name: 'Design', role: 'owner' });
  a.fixture.lists[org] = JSON.stringify(data);
  await a.login();
  await a.click('Calendar', 'aside');
  await a.click('Week');
  a.set('calendarDate', date);
  a.set('scope', org + ':' + space);
  await tick();
  assert.equal(a.field('tenant').value, org);
  assert.equal(a.field('calendarDate').value, date);
  assert.equal(a.d.querySelector('.modes [aria-pressed=true]').textContent, 'Week');
  assert.equal(a.d.querySelectorAll('.hour-cell:has(.slot) .slot').length, 2);
  a.set('scope', '');
  assert.equal(a.field('calendarDate').value, date);
  await a.click('Next Actions', 'aside');
  a.set('scope', space);
  assert.equal(a.d.querySelector('h1').textContent, 'Next Actions');
});
test('combined calendar sync runs on open, follows pages, keeps list ownership and ignores disabled sources', async (t) => {
  const a = await open(t, null, true),
    org = '3'.repeat(32),
    D = require('../app/domain.js');
  const now = new Date();
  now.setHours(11, 0, 0, 0);
  a.fixture.tenants.push({ id: org, name: 'Studio', role: 'owner' });
  a.fixture.lists[org] = JSON.stringify(D.blank());
  const previews = [];
  let revised = false;
  a.fixture.source = (body, tenant) => {
    const link = {
      provider: 'gcal',
      label: 'Diary',
      id: 'a'.repeat(32),
      routes: { main: [], off: [] },
      auto: { main: true, off: false },
    };
    if (!body.action) return { links: [link], version: 'v1' };
    previews.push([tenant, body.collection, body.cursor]);
    if (!body.cursor) return { items: [], more: true, cursor: 'more', version: 'v2' };
    assert.equal(body.version, 'v2');
    return {
      items: [
        {
          title: tenant === 'personal' ? 'Home' : revised ? 'New time' : 'Studio call',
          key: 'c'.repeat(64),
          remoteId: 'meeting',
          etag: revised ? 'b' : 'a',
          start: now.toISOString(),
          minutes: 30,
        },
      ],
      more: false,
      version: 'v3',
    };
  };
  Object.defineProperty(a.d, 'hidden', { value: false });
  await a.login();
  assert.deepEqual(previews, [
    ['personal', 'main', ''],
    ['personal', 'main', 'more'],
    [org, 'main', ''],
    [org, 'main', 'more'],
  ]);
  assert.deepEqual(
    [...a.d.querySelectorAll('.slot .task-title')].map((el) => el.textContent),
    ['Home', 'Studio call'],
  );
  await a.click('Calendar', 'aside');
  a.has('2 calendars synced');
  await a.click('Week');
  assert.equal(a.d.querySelectorAll('.week-day').length, 7);
  assert.equal(a.d.querySelectorAll('.week-grid .task-title').length, 2);
  await a.click('Month');
  assert.equal(a.d.querySelectorAll('.diary-chip').length, 2);
  a.d.querySelector('.month-grid .is-today').click();
  assert.equal(a.d.querySelector('.modes [aria-pressed=true]').textContent, 'Day');
  revised = true;
  await a.click('Sync now');
  a.has('New time');
  assert.deepEqual(
    JSON.parse(a.fixture.lists[org]).items.map((i) => i.title),
    ['New time'],
  );
  assert.deepEqual(
    JSON.parse(a.fixture.lists.personal).items.map((i) => i.title),
    ['Home'],
  );
});
test('combined calendar account picker imports only to the chosen organisation', async (t) => {
  const a = await open(t, null, true),
    org = '5'.repeat(32),
    D = require('../app/domain.js');
  a.fixture.tenants.push({ id: org, name: 'Work', role: 'owner' });
  a.fixture.lists[org] = JSON.stringify(D.blank());
  const calls = [];
  a.fixture.source = (body, tenant) => {
    calls.push([tenant, body.action]);
    if (tenant === 'personal') return { version: 'a', links: [] };
    if (body.action === 'collections')
      return { version: 'b', collections: [{ id: 'main', name: 'Appointments' }] };
    if (body.action === 'preview')
      return {
        version: 'b',
        items: [
          {
            title: 'Special meeting',
            key: 'c'.repeat(64),
            remoteId: 'm',
            etag: 'v1',
            start: new Date().toISOString(),
            minutes: 30,
          },
        ],
      };
    return {
      version: 'b',
      links: [{ id: 'a'.repeat(32), provider: 'gcal', label: 'Company', routes: {}, auto: {} }],
    };
  };
  await a.login();
  await a.click('Calendar', 'aside');
  await a.click('Manage accounts');
  a.has('No accounts connected in this list.');
  a.set('sourceList', org);
  await tick();
  a.has('Company');
  await a.click('Choose source');
  await a.click('Preview items');
  a.field('selected').click();
  await a.click('Import selected');
  assert.equal(a.field('tenant').value, 'all');
  assert.equal(JSON.parse(a.fixture.lists[org]).items[0].title, 'Special meeting');
  assert(!a.fixture.lists.personal);
  assert.deepEqual(
    calls.filter(([, action]) => action),
    [
      [org, 'collections'],
      [org, 'preview'],
    ],
  );
});
test('calendar mapping starts private sync immediately only on request', async (t) => {
  const a = await open(t);
  const link = { id: 'a'.repeat(32), provider: 'gcal', label: 'Diary', routes: {}, auto: {} };
  let previews = 0;
  a.fixture.source = (body) => {
    if (body.action === 'collections') return { collections: [{ id: 'main', name: 'Work' }], version: 'v1' };
    if (body.action === 'route') {
      link.routes[body.collection] = body.spaces;
      link.auto[body.collection] = body.auto;
    }
    if (body.action === 'preview') {
      previews++;
      return { items: [], more: false, version: 'v2' };
    }
    return { links: [link], version: 'v1' };
  };
  await a.click('Calendar', 'aside');
  await a.click('Sync now');
  a.has('turn on sync');
  await a.click('Manage accounts');
  await a.click('Choose source');
  assert.equal(previews, 0);
  await a.click('Sync this calendar');
  assert.equal(previews, 1);
  a.has('1 calendar synced');
});
test('combined calendar includes personal events privately and clears after switching lists', async (t) => {
  const a = await open(t);
  await a.click('Calendar');
  await a.click('Add appointment');
  a.set('title', 'Home meeting');
  a.set('time', '10:00');
  await a.click('Save');
  await a.click('Settings');
  await a.click('Create organisation');
  a.set('name', 'Studio');
  await a.click('Create');
  await a.click('Calendar');
  assert(!a.d.body.textContent.includes('Home meeting'));
  await a.click('Combine my calendars');
  a.has('Home meeting');
  await a.click('Month');
  assert(a.d.querySelectorAll('.month-grid button').length >= 28);
  await a.click('Current list only');
  assert(!a.d.body.textContent.includes('Home meeting'));
});
test('Connections offers only configured services, scopes and calendar confirmation', async (t) => {
  const a = await open(t);
  a.w.BroadcastChannel = class {
    constructor() {
      a.fixture.channel = this;
    }
    close() {}
    postMessage() {}
  };
  const book = { links: [], available: {}, callback: 'http://localhost/return.html', version: 'one' };
  const state = 'a'.repeat(64);
  a.fixture.source = (body) => {
    if (body.action === 'begin') {
      a.fixture.begin = body;
      return { url: 'https://accounts.google.com/o/oauth2/v2/auth?state=' + state, version: 'two' };
    }
    if (body.action === 'finish') {
      assert.equal(body.code, 'approval');
      assert.equal(body.state, state);
      return {
        ...book,
        version: 'three',
        linked: 'link',
        links: [{ id: 'link', label: 'Gmail', provider: 'gmail', routes: {} }],
      };
    }
    if (body.action === 'collections')
      return { collections: [{ id: 'INBOX', name: 'Inbox' }], version: 'three' };
    return book;
  };
  await a.click('Connections', 'aside');
  await a.click('Add account');
  a.has('No services are available');
  assert(!a.d.querySelector('dialog').textContent.includes('return.html'));
  await a.click('Close');
  book.available = { gmail: true, gcal: true };
  await a.click('Add account');
  assert.deepEqual(
    [...a.field('provider').options].map((e) => e.text),
    ['Gmail', 'Google Calendar'],
  );
  assert(a.field('writable').disabled);
  a.set('provider', 'gcal');
  assert(!a.field('writable').disabled);
  assert(!a.field('writable').checked);
  a.field('writable').click();
  a.set('provider', 'gmail');
  assert(a.field('writable').disabled);
  await a.click('Next');
  assert.equal(a.fixture.begin.writable, false);
  assert.equal(a.fixture.begin.label, 'Gmail');
  a.has('Continue to Gmail');
  a.fixture.channel.onmessage({ data: { state, code: 'approval' } });
  await tick();
  assert.equal(a.field('collection').value, 'INBOX');
  assert(!a.field('auto').checked);
});
test('one account source can be mapped to two private spaces without duplicate captures', async (t) => {
  const D = require('../app/domain.js');
  const data = D.blank();
  D.space(data, 'Office');
  D.space(data, 'Business');
  const a = await open(t, JSON.stringify(data));
  const entry = { id: 'connection', label: 'Office mail', provider: 'gmail', routes: {} };
  const book = {
    links: [entry],
    version: 'a',
    available: { gmail: true },
    callback: 'http://localhost/return.html',
  };
  a.fixture.source = (body) => {
    if (body.action === 'collections') return { version: 'a', collections: [{ id: 'one', name: 'Inbox' }] };
    if (body.action === 'preview') return { version: 'a', items: [{ key: 'mail1', title: 'Check quote' }] };
    if (body.action === 'route') entry.routes.one = body.spaces;
    return book;
  };
  await a.click('Connections', 'aside');
  await a.click('Manage accounts');
  await a.click('Choose source');
  for (const c of a.d.querySelectorAll('[name=routes]')) c.click();
  await a.click('Save mapping');
  for (let n = 0; n < 2; n++) {
    if (n) await a.click('Manage accounts');
    await a.click('Choose source');
    assert.equal(a.d.querySelectorAll('[name=routes]:checked').length, 2);
    await a.click('Preview items');
    const filter = a.d.querySelector('[name=filterSource]');
    const choice = a.d.querySelector('[name=selected]');
    choice.click();
    filter.value = 'no matches here';
    filter.dispatchEvent(new a.w.Event('input'));
    assert(!choice.checked && choice.disabled);
    filter.value = '';
    filter.dispatchEvent(new a.w.Event('input'));
    assert(!choice.disabled);
    choice.click();
    await a.click('Import selected');
  }
  const d = a.state();
  assert.equal(d.items.length, 1);
  assert.equal(d.items[0].space, d.spaces[0].id);
  assert.deepEqual(d.items[0].also, [d.spaces[1].id]);
});
test('unconfigured Google login is omitted, leaving email and password available', async (t) => {
  const a = await open(t, null, true);
  assert.equal(a.d.querySelector('[data-action=social]'), null);
  assert.equal(a.d.querySelector('aside'), null);
  await a.login();
  a.has('Capture');
});
test('one direct Google popup, recovery after cancellation and no mail authorisation', async (t) => {
  const a = await open(t, null, true, true);
  assert.equal(a.d.querySelectorAll('[data-action=social]').length, 1);
  assert.equal(a.fixture.popups, undefined);
  a.fixture.popupError = 'auth/popup-closed-by-user';
  const click = a.click('Continue with Google');
  assert.equal(a.fixture.popups, 1);
  await click;
  a.has('Google sign-in was cancelled');
  assert(!a.fixture.calls.includes('/api/v1/tenants'));
  a.fixture.popupError = 'auth/popup-blocked';
  await a.click('Continue with Google');
  a.has('Allow pop-ups');
  a.fixture.popupError = '';
  await a.click('Continue with Google');
  a.has('Capture');
  assert.equal(a.fixture.released, true);
  assert(!a.fixture.calls.includes('/api/v1/connections'));
  assert(!a.fixture.calls.some((x) => x.includes('signInWithPassword')));
});
test('Google signup requires terms and never requires a Takkie password', async (t) => {
  const a = await open(t, null, true, true);
  await a.click('Create account');
  await a.click('Continue with Google');
  a.has('Read and accept the pilot terms');
  assert.equal(a.fixture.popups, undefined);
  a.field('acceptTerms').checked = true;
  await a.click('Continue with Google');
  assert.equal(a.fixture.popups, 1);
  a.has('Capture');
});
test('agendas group talking points by person and preserve the date', async (t) => {
  const a = await open(t);
  await a.click('Weekly Review', 'aside');
  await a.click('Agendas', 'main');
  await a.click('Add topic');
  a.set('title', 'Discuss trip arrangements');
  a.set('who', 'Jo');
  a.set('date', '2027-01-11');
  await a.click('Save');
  assert.equal(a.state().items[0].list, 'agenda');
  assert.equal(a.state().items[0].date, '2027-01-11');
  assert.match(a.d.querySelector('main').textContent, /Jo/);
  await a.click('Calendar', 'aside');
  a.set('calendarDate', '2027-01-11');
  assert.match(a.d.querySelector('main').textContent, /Discuss trip arrangements/);
});
test('delegation views use current team state and disappear on account change', async (t) => {
  const a = await open(t);
  const posts = [
    {
      kind: 'delegate',
      title: 'My accepted task',
      state: 'Accepted',
      from: 'b',
      to: 'a',
      date: '2021-01-01',
    },
    { kind: 'delegate', title: 'Sent by me', state: 'New date proposed', from: 'a', to: 'b' },
    { kind: 'request', title: 'Proposed note', state: 'Pending', from: 'b', to: 'a' },
    { kind: 'delegate', title: 'Finished task', state: 'Done', from: 'a', to: 'b' },
  ];
  a.fixture.workspace = () => ({ me: 'a', members: [{ id: 'b', email: 'sam@example.test' }], items: posts });
  await a.click('Settings');
  await a.click('Create organisation');
  a.set('name', 'Studio');
  await a.click('Create');
  await a.click('Today', 'aside');
  a.has('Team follow-ups');
  for (const [page, title] of [
    ['Next Actions', 'My accepted task'],
    ['Waiting For', 'Sent by me'],
    ['Inbox', 'Proposed note'],
    ['Done', 'Finished task'],
  ]) {
    await a.click(page, 'aside');
    const view = a.d.querySelector('[data-commitments]').textContent;
    assert.deepEqual(
      posts.filter((p) => view.includes(p.title)).map((p) => p.title),
      [title],
    );
  }
  a.set('tenant', 'personal');
  await tick();
  assert.equal(a.d.querySelector('[data-commitments]'), null);
  assert(!a.d.body.textContent.includes('Finished task'));
});
test('Markdown import previews only unchecked tasks and requires individual selection', async (t) => {
  const a = await open(t);
  const raw =
    '# Project\n- [x] Done\n- [ ] First\n- [ ] first\n* [ ] Second\n~~~\n- [ ] Example only\n~~~\n- [ ] <em>plain</em>';
  const preview = async () => {
    await a.click('Settings');
    const el = a.field('checklistFile');
    Object.defineProperty(el, 'files', {
      configurable: true,
      value: [{ size: raw.length, text: async () => raw }],
    });
    el.dispatchEvent(new a.w.Event('change', { bubbles: true }));
    await tick();
  };
  await preview();
  const boxes = a.d.querySelectorAll('dialog [name=selected]');
  assert.equal(boxes.length, 3);
  assert.equal(a.d.querySelector('dialog em'), null);
  assert.equal(boxes[0].checked, false);
  await a.click('Import selected');
  assert.equal(a.state(), null);
  boxes[1].checked = true;
  await a.click('Import selected');
  assert.equal(a.state().items.length, 1);
  assert.equal(a.state().items[0].title, 'Second');
  await preview();
  assert.equal(a.d.querySelectorAll('dialog [name=selected]').length, 2);
});
test('interrupting clarification keeps the original and resumes the selected decision', async (t) => {
  const a = await open(t);
  await a.click('Capture');
  a.set('title', 'Check on keys');
  await a.click('Save to Inbox');
  await a.click('Clarify');
  a.set('list', 'waiting');
  a.set('who', 'Jo');
  a.set('title', 'Key collection');
  await a.click('Save for later');
  assert.equal(a.state().items[0].title, 'Check on keys');
  const b = await open(t, a.save());
  await b.click('Inbox', 'aside');
  await b.click('Clarify');
  assert.equal(b.field('who').value, 'Jo');
  assert.equal(b.field('list').value, 'waiting');
  await b.click('Save decision');
  const item = b.state().items[0];
  assert.equal(item.title, 'Key collection');
  assert.equal(item.input, 'Check on keys');
  assert.equal(item.draft, undefined);
});
test('splitting and merging Inbox notes retains private originals in Reference', async (t) => {
  const a = await open(t);
  await a.click('Capture');
  a.set('title', 'Book flights and pack');
  await a.click('Save to Inbox');
  await a.click('Clarify');
  await a.click('Split note');
  a.set('titles', 'Book flights\nPack');
  await a.click('Split into notes');
  assert.equal(a.state().items.length, 3);
  await a.click('Clarify');
  await a.click('Merge notes');
  a.field('original').checked = true;
  a.set('title', 'Prepare for trip');
  await a.click('Merge into one');
  assert.equal(a.state().items.filter((i) => i.list === 'reference').length, 3);
  assert.equal(a.state().items[0].origins.length, 2);
});
test('account settings can send a password reset and close other sessions after confirmation', async (t) => {
  const a = await open(t);
  await a.click('Settings', 'aside');
  await a.click('Sign out everywhere');
  assert(a.d.querySelector('aside'));
  a.w.confirm = () => true;
  await a.click('Send password reset');
  assert(a.fixture.calls.some((x) => x.includes('sendOobCode')));
  await a.click('Sign out everywhere');
  assert(!a.d.querySelector('aside'));
  a.has('Signed out on all devices');
});
