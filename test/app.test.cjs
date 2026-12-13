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
  const org = { name: 'Studio', role: 'owner', id: 'b'.repeat(32) };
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
        fixture.tenants.push(org);
        return Response.json(org);
      }
      if (body.action === 'invite') return Response.json({ code: 'single-use-code' });
      return Response.json({ email, tenants: fixture.tenants });
    }
    if (url.endsWith('/connections')) return Response.json(fixture.source(body));
    if (url.endsWith('/ai') || url.endsWith('/team')) {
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
  a.set('model', 'sample-model');
  a.set('apiKey', 'synthetic-value');
  await a.click('Save and activate');
  a.has('sample-model');
  assert(!a.d.body.innerHTML.includes('synthetic-value'));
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
  a.set('calendarView', 'month');
  assert(a.d.querySelectorAll('.month-grid button').length >= 28);
  await a.click('Current list only');
  assert(!a.d.body.textContent.includes('Home meeting'));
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
