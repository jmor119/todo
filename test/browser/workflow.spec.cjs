const { test, expect } = require('@playwright/test');
async function preview(page, name) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  if (process.env.CI)
    await page.screenshot({
      path: 'build/ux/' + test.info().project.name + '-' + name + '.png',
      scale: 'css',
    });
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T09:00:00Z'));
  let list = null;
  const email = 'test@example.test';
  await page.route('https://identitytoolkit.googleapis.com/**', (route) =>
    route.fulfill({
      json: route.request().url().includes(':lookup')
        ? { users: [{ email, emailVerified: true }] }
        : { idToken: 'fake-session' },
    }),
  );
  await page.route('**/api/v1/**', (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/api/v1/client')
      return route.fulfill({ json: { projectId: 'todo-test-3e90b', apiKey: 'fixture' } });
    if (req.headers().authorization !== 'Bearer fake-session') return route.fulfill({ status: 401 });
    if (path === '/api/v1/tenants')
      return route.fulfill({
        json: { email, tenants: [{ id: 'personal', name: 'Personal', role: 'private' }] },
      });
    if (req.headers()['x-loops-tenant'] !== 'personal') return route.fulfill({ status: 403 });
    if (path === '/api/v1/connections')
      return route.fulfill({ json: { links: [], version: 'a', available: {} } });
    if (path === '/api/v1/ai') {
      if (req.method() === 'GET')
        return route.fulfill({
          json: {
            admin: true,
            local: true,
            active: 'openai',
            models: { openai: 'synthetic' },
            version: 'cfg',
            limit: 3,
            used: 0,
          },
        });
      if (req.postDataJSON().action === 'models')
        return route.fulfill({ json: { items: ['sample-fast', 'sample-pro'] } });
      return route.fulfill({ json: { suggestion: 'Call Sam about the invoice' } });
    }
    if (req.method() === 'PUT') list = req.postDataJSON().data;
    return route.fulfill({ json: { data: list, version: 'v1' } });
  });
});
async function signIn(page) {
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.locator('aside')).toHaveCount(0);
  await page.getByLabel('Email', { exact: true }).fill('test@example.test');
  await page.getByLabel('Password', { exact: true }).fill('fixture long password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('header')).toBeVisible();
}
test('capture to completion across a reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const fits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/');
  await fits();
  await signIn(page);
  await click('Capture');
  await page.getByRole('textbox', { name: 'What’s on your mind?' }).fill('Trip permission');
  await page.getByRole('combobox', { name: 'Space', exact: true }).selectOption('new');
  await page.getByLabel('Space name').fill('Family');
  await click('Save to Inbox');
  await click('Clarify');
  await page.getByLabel('Next action or title').fill('Text Jo');
  await page.getByLabel('Minutes', { exact: true }).fill('2');
  await fits();
  await click('Save decision');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.getByText('Text Jo')).toHaveCount(0);
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Text Jo' })).toBeVisible();
  await click('Start');
  await click('Pause');
  await click('Resume');
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.locator('main .task .controls').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.locator('main .stat').getByText('1 today', { exact: true })).toBeVisible();
  await page.locator('main [data-action="page"][data-id="done"]').click();
  await expect(page.getByText(/Finished/)).toBeVisible();
  await click('Reopen');
  await expect(page.getByText('No items in this list.')).toBeVisible();
  await fits();
  expect(errors).toEqual([]);
});
test('offline shell hides the private list and excludes API traffic', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await signIn(page);
  await page.getByRole('button', { name: 'Capture', exact: true }).click();
  await page.locator('textarea').fill('Buy milk');
  await page.getByRole('button', { name: 'Save to Inbox' }).click();
  await expect(page.getByText('Buy milk')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByText('Buy milk')).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(await page.evaluate(async () => !!(await caches.match('/api/v1/list')))).toBe(false);
});
test('provider setup accepts Enter and requires a model before saving', async ({ page }) => {
  await page.goto('/');
  await preview(page, 'sign-in');
  await signIn(page);
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  await button('Settings').click();
  await button('AI settings').click();
  await expect(button('Connect Claude')).toBeVisible();
  await preview(page, 'providers');
  await button('Connect Claude').click();
  const key = page.locator('dialog input[name=apiKey]');
  await key.fill('test-placeholder-only');
  const save = button('Save and activate');
  await expect(save).toBeDisabled();
  await key.press('Enter');
  const model = page.getByRole('combobox', { name: 'Model', exact: true });
  await expect(model).toBeVisible();
  await expect(save).toBeDisabled();
  await model.selectOption('sample-fast');
  await expect(save).toBeEnabled();
  await preview(page, 'models');
  await key.fill('test-changed-value');
  await expect(model).toHaveCount(0);
  await expect(save).toBeDisabled();
});
test('AI clarification is previewed and requires a decision', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  await click('Capture');
  await page.locator('textarea').fill('Invoice');
  await click('Save to Inbox');
  await click('Clarify');
  await click('Suggest a next action');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('synthetic');
  await click('Send for suggestion');
  await click('Use in Clarify');
  await expect(dialog.getByLabel('Next action or title')).toHaveValue('Call Sam about the invoice');
  await click('Save decision');
  await click('Today');
  await expect(page.getByRole('heading', { name: 'Call Sam about the invoice' })).toBeVisible();
});
test('guided sweep saves each pass and resumes after signing in again', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  await click('Start guided sweep');
  const dialog = page.getByRole('dialog');
  await dialog.locator('textarea').fill('Update the kitchen list\nCall a friend');
  await click('Save and continue');
  await expect(dialog).toContainText('Pass 2 of 4');
  await page.reload();
  await signIn(page);
  await click('Resume sweep');
  await expect(dialog).toContainText('Pass 2 of 4');
  await click('Save and continue');
  await expect(dialog).toContainText('Pass 3 of 4');
  await click('Save and continue');
  await click('Finish sweep');
  await expect(dialog).toBeHidden();
  await expect(page.locator('main .task')).toHaveCount(2);
  await expect(page.locator('main')).toContainText('Call a friend');
});
test('keyboard sign-in, account controls and confirmed global sign-out', async ({ page }) => {
  await page.goto('/');
  const email = page.getByLabel('Email', { exact: true });
  await email.focus();
  await email.fill('test@example.test');
  await page.keyboard.press('Tab');
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toBeFocused();
  await password.fill('fixture long password');
  await page.keyboard.press('Enter');
  const preferences = page.locator('aside [data-action="page"][data-id="settings"]').first();
  await expect(preferences).toBeAttached();
  await preferences.evaluate((el) => el.click());
  const button = page.getByRole('button', { name: 'Sign out everywhere', exact: true });
  await expect(button).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await button.press('Enter');
  await expect(page.locator('#signin')).toBeVisible();
  await expect(page.locator('aside')).toHaveCount(0);
  await expect(page.locator('#authNotice')).toContainText('Signed out on all devices');
});
test('one day across Personal and three organisations, with scoped actions and private connections', async ({
  page,
}) => {
  const D = require('../../app/domain.js');
  const tenants = ['Personal', 'Work', 'Family', 'Studio'].map((name, index) => ({
    name,
    id: index ? String(index).repeat(32) : 'personal',
    role: index ? 'owner' : 'private',
  }));
  const lists = new Map();
  const events = [];
  for (const [index, tenant] of tenants.entries()) {
    const data = D.blank();
    const title = tenant.name + ' meeting';
    events.push(title);
    const event = D.capture(data, title);
    D.decide(data, event.id, {
      title,
      list: 'event',
      date: '2026-12-14',
      time: '1' + index + ':00',
      minutes: 20,
    });
    D.capture(data, tenant.name + ' note');
    lists.set(tenant.id, data);
  }
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (req.headers().authorization !== 'Bearer fake-session') return route.fallback();
    if (path === '/api/v1/tenants') return route.fulfill({ json: { tenants, email: 'test@example.test' } });
    const tenant = req.headers()['x-loops-tenant'];
    if (!lists.has(tenant)) return route.fulfill({ status: 403 });
    if (path === '/api/v1/list') {
      if (req.method() === 'PUT') lists.set(tenant, req.postDataJSON().data);
      return route.fulfill({ json: { data: lists.get(tenant), version: 'v1' } });
    }
    if (path === '/api/v1/team') return route.fulfill({ json: { me: 'self', members: [], items: [] } });
    if (path === '/api/v1/connections')
      return route.fulfill({
        json: {
          available: { gmail: true, gcal: true },
          links: [],
          callback: 'http://127.0.0.1:4173/return.html',
          version: 'a',
        },
      });
    return route.fallback();
  });
  await page.goto('/');
  await signIn(page);
  const picker = page.getByRole('combobox', { name: 'Organisation', exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
  await expect(picker).toHaveValue('all');
  await expect(page.locator('.slot .task-title')).toHaveText(events);
  await preview(page, 'today');
  await button('Calendar').click();
  await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();
  await expect(page.locator('.slot .task-title')).toHaveText(events);
  await button('Week').click();
  await expect(page.locator('.week-grid .task-title')).toHaveText(events);
  await preview(page, 'week');
  await button('Month').click();
  await expect(page.locator('.month-grid .is-today .diary-chip')).toHaveCount(3);
  await expect(page.locator('.modes button[aria-pressed="true"]')).toHaveCSS('white-space', 'nowrap');
  // The controls must fill their track on small phones too.
  const track = page.locator('.modes');
  const endOfTrack = await track.evaluate(
    (el) => el.getBoundingClientRect().right - el.lastElementChild.getBoundingClientRect().right,
  );
  expect(endOfTrack).toBeLessThan(8);
  await preview(page, 'month');
  await page.locator('.month-grid .is-today').click();
  await expect(button('Day')).toHaveAttribute('aria-pressed', 'true');
  await button('Agenda').click();
  await picker.selectOption(tenants[1].id);
  await expect(page.locator('.slot .task-title')).toHaveText(['Work meeting']);
  await picker.selectOption('all');
  await expect(page.locator('.slot .task-title')).toHaveText(events);
  await button('Capture').click();
  await page.locator('dialog textarea[name=title]').fill('Buy wrapping paper');
  await page.getByRole('combobox', { name: 'Save in', exact: true }).selectOption(tenants[2].id);
  await button('Save to Inbox').click();
  await expect(button('Buy wrapping paper')).toBeVisible();
  expect(lists.get(tenants[2].id).items).toHaveLength(3);
  expect(lists.get('personal').items).toHaveLength(2);
  await button('Manage').click();
  await expect(page.getByRole('list', { name: 'Your organisations' }).getByRole('listitem')).toHaveCount(4);
  await button('Connections').click();
  await button('Add account').click();
  await expect(page.getByRole('combobox', { name: 'Service', exact: true })).toHaveValue('gmail');
  await expect(page.getByRole('dialog')).not.toContainText('return.html');
  await page.getByRole('combobox', { name: 'Service', exact: true }).selectOption('gcal');
  await expect(page.getByRole('checkbox', { name: /calendars I own/ })).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
test('review a working day, calendar and capture on one account with several lists', async ({ page }) => {
  const D = require('../../app/domain.js');
  const tenants = ['Personal', 'North Studio', 'Family', 'Orchard'].map((name, i) => ({
    name,
    id: i ? String(i).repeat(32) : 'personal',
    role: i ? 'owner' : 'private',
  }));
  const lists = new Map();
  const date = '2026-12-14';
  const schedule = [
    [
      [0, '17:00', 'Walk Takkie along the river'],
      [2, '08:30', 'Dentist appointment'],
    ],
    [
      [0, '09:30', 'Design review with Ana'],
      [1, '11:00', 'Sprint planning'],
      [3, '13:00', 'Studio walkthrough'],
      [4, '09:00', 'Roadmap review'],
    ],
    [
      [0, '15:30', 'Pick up the kids'],
      [2, '15:30', 'Music lesson'],
      [5, '10:00', 'Saturday market'],
    ],
    [
      [0, '11:00', 'Product launch planning'],
      [1, '15:30', 'Call with Sam'],
      [4, '13:00', 'Weekly team check-in'],
    ],
  ];
  for (const [i, t] of tenants.entries()) {
    const d = D.blank();
    const space = D.space(
      d,
      ['Home', 'Design', 'School', 'Operations'][i],
      ['#427469', '#7362af', '#bf652a', '#297aaa'][i],
    );
    const add = (title, values) => D.decide(d, D.capture(d, title, space).id, { title, space, ...values });
    for (const [n, time, title] of schedule[i])
      add(title, { list: 'event', date: D.shift(date, n), time, minutes: i === 1 ? 45 : 30 });
    add(
      [
        'Book a bike service',
        'Send Ana the revised floor plan',
        'Confirm the school trip',
        'Review supplier estimates',
      ][i],
      { list: 'ready', minutes: [10, 15, 2, 25][i], priority: i === 1 ? 3 : 2 },
    );
    D.capture(
      d,
      [
        'List the repairs for the deck',
        'New photos for the spring catalogue',
        'Weekend picnic ideas',
        'Follow up with the printer',
      ][i],
      space,
    );
    lists.set(t.id, d);
  }
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      p = new URL(req.url()).pathname;
    if (req.headers().authorization !== 'Bearer fake-session') return route.fallback();
    if (p.endsWith('/tenants')) return route.fulfill({ json: { tenants, email: 'test@example.test' } });
    const id = req.headers()['x-loops-tenant'];
    if (!lists.has(id)) return route.fulfill({ status: 403 });
    if (p.endsWith('/list')) return route.fulfill({ json: { version: 'v1', data: lists.get(id) } });
    if (p.endsWith('/team')) return route.fulfill({ json: { me: 'self', members: [], items: [] } });
    if (p.endsWith('/connections'))
      return route.fulfill({
        json: {
          links: [],
          available: { gmail: true, gcal: true },
          callback: 'http://127.0.0.1:4173/return.html',
          version: 'a',
        },
      });
    return route.fallback();
  });
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  const snap = async (name) => {
    await preview(page, 'day-' + name);
  };
  await page.goto('/');
  await signIn(page);
  await expect(page.locator('.slot .task-title')).toHaveCount(4);
  await snap('focus');
  await expect(page.locator('.alternatives .count')).toHaveCSS('position', 'static');
  if (test.info().project.name === 'desktop') {
    await expect(page.getByRole('button', { name: 'Manage spaces', exact: true })).toHaveCSS(
      'color',
      'rgb(222, 238, 231)',
    );
    const rail = page.locator('.space-options');
    expect(await rail.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThan(2);
  }
  const firstMeeting = page.locator('.slot .task-title').first();
  const agendaBounds = await firstMeeting.boundingBox();
  const navigation = await page.locator('nav.bottom').boundingBox();
  expect(agendaBounds.y + agendaBounds.height).toBeLessThan(navigation?.y || page.viewportSize().height);
  await button('Capture').click();
  await snap('capture');
  await button('Close').click();
  await button('Calendar').click();
  await button('Week').click();
  await snap('week');
  await button('Month').click();
  await snap('month');
  await button('Agenda').click();
  await snap('agenda');
  await button('Next Actions').click();
  await snap('tasks');
  await button('Manage').click();
  await expect(page.getByRole('heading', { name: 'Organisations', exact: true })).toBeInViewport();
  await page.locator('header').getByRole('button', { name: 'Settings', exact: true }).click();
  await snap('settings');
  await button('Connections').click();
  await snap('accounts');
});
test('keep capture private and submit it once with the keyboard', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  await page.keyboard.press('c');
  const input = page.locator('dialog textarea[name=title]');
  await input.fill('Confirm plans with Jo');
  await input.press('Control+Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('.task-title').filter({ hasText: 'Confirm plans with Jo' })).toHaveCount(1);
});
test('public pages work without a session and return to the signed-out gate', async ({ page }) => {
  for (const path of ['about', 'terms', 'privacy', 'delete-account']) {
    await page.goto('/' + path + '.html');
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  await page.locator('a[href="./#delete-account"]').click();
  await expect(page.locator('#signin')).toBeVisible();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('input[name=acceptTerms]')).toHaveAttribute('required', '');
});
