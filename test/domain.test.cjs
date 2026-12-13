const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../app/domain.js');
global.Loops = D;
require('../app/imports.js');
test('availability crosses spaces, and context, energy and priority limit the choice', () => {
  const d = D.blank(),
    now = new Date('2027-01-11T09:37:00');
  const one = D.space(d, 'Work'),
    two = D.space(d, 'Home');
  const add = (title, props) =>
    D.decide(d, D.capture(d, title).id, { space: one, title, list: 'ready', minutes: 10, ...props }, now);
  add('Busy', { list: 'event', space: two, date: D.day(now), time: '10:00' });
  d.settings.context = 'Phone';
  add('Too long', { minutes: 19 });
  add('Too hard', { energy: 'High' });
  add('Desk', { context: 'Computer' });
  add('Phone', { context: 'Phone', priority: 1 });
  add('Time sensitive', { priority: 3 });
  assert.equal(D.gap(d, now), 18);
  assert.equal(D.recommend(d, one, now).title, 'Time sensitive');
  assert.equal(D.recommend(d, two, now), undefined);
  assert.equal(D.gap(d, new Date('2027-01-11T10:03:00')), 0);
});
test('invalid transitions, duplicate spaces and corrupted backups are rejected', () => {
  const d = D.blank();
  D.space(d, 'Family');
  assert.throws(() => D.space(d, 'family'));
  assert.throws(() => D.change(d, D.capture(d, 'Test').id, 'Complete'));
  assert.throws(() => D.validate({ ...d, version: 2 }));
  d.spaces[0].color = 'red;display:none';
  assert.throws(() => D.validate(d));
});
test('calendar import normalises one-off events and rejects unsupported recurrence', () => {
  const text =
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:e1\r\nSUMMARY:Team\\, meeting\r\nDTSTART:20270111T090000\r\nDTEND:20270111T093000\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const [item] = Imports.events(text);
  assert.equal(item.title, 'Team, meeting');
  assert.equal(item.time, '09:00');
  assert.equal(item.minutes, 30);
  assert.throws(() => Imports.events(text.replace('UID:e1', 'UID:e1\nRRULE:FREQ=WEEKLY')));
});
test('monthly repeats retain the original day across February and never duplicate on reopen', () => {
  const data = D.blank();
  const x = D.capture(data, 'Submit report');
  D.decide(data, x.id, { list: 'ready', title: x.title, date: '2028-01-31', repeat: 'monthly' });
  D.change(data, x.id, 'Complete');
  assert.equal(data.items[0].date, '2028-02-29');
  D.change(data, x.id, 'Reopen');
  D.change(data, x.id, 'Complete');
  assert.equal(data.items.length, 2);
  D.change(data, data.items[0].id, 'Complete');
  assert.equal(data.items[0].date, '2028-03-31');
  assert.equal(D.shift('2026-12-31', 1), '2027-01-01');
  D.validate(data);
});
test('weekday repeats skip weekends and preserve selected space', () => {
  const data = D.blank(),
    space = D.space(data, 'Personal');
  const x = D.capture(data, 'Send update');
  D.decide(data, x.id, { list: 'ready', title: x.title, date: '2026-12-11', repeat: 'weekdays', space });
  D.change(data, x.id, 'Complete');
  assert.equal(data.items[0].date, '2026-12-14');
  assert.equal(data.items[0].space, space);
  assert.equal(data.items[0].list, 'ready');
});
test('speech commands only propose an exact match inside the current space', () => {
  const d = D.blank(),
    a = D.space(d, 'Home'),
    b = D.space(d, 'Work');
  const note = (space) =>
    D.decide(d, D.capture(d, 'Order milk').id, { title: 'Order milk', list: 'ready', space });
  const first = note(a);
  note(b);
  assert.deepEqual(D.command(d, a, 'Start order milk.'), { action: 'Start', id: first.id });
  assert.equal(first.list, 'ready');
  assert.deepEqual(D.command(d, '', 'Start order milk'), { capture: 'Start order milk' });
  assert.deepEqual(D.command(d, b, 'Complete order'), { capture: 'Complete order' });
  assert.deepEqual(D.command(d, a, 'Capture Check car'), { capture: 'Check car' });
});
test('Tally draft needs space consent and actual minutes, and is repeatable and non-billable', () => {
  const d = D.blank(),
    space = D.space(d, 'Studio');
  const i = D.capture(d, 'Private note', space);
  const values = {
    date: '2027-01-11',
    duration: '10',
    currency: 'NZD',
    description: 'Planning',
    projectId: '',
  };
  D.decide(d, i.id, { space, title: 'Discuss draft', list: 'done' });
  assert.throws(() => D.tally(d, i, values), /Enable Tally/);
  d.spaces[0].timesheets = true;
  for (const duration of ['', '-1', '0', '1.5', '1441'])
    assert.throws(() => D.tally(d, i, { ...values, duration }), /actual minutes/);
  const entry = D.tally(d, i, values);
  assert.deepEqual(D.tally(d, i, values), entry);
  assert.equal(entry.arguments.operation_id, i.id);
  assert.equal(entry.arguments.data.durationSec, 600);
  assert.equal(entry.arguments.data.billable, false);
  assert.doesNotMatch(JSON.stringify(entry), /Private note|Discuss draft/);
});
test('reconciling independent sessions preserves both records and stops on overlap', () => {
  const base = D.blank();
  const id = D.capture(base, 'Flight').id,
    draft = structuredClone(base),
    remote = structuredClone(base);
  D.decide(draft, id, { list: 'ready', title: 'Check flights' });
  const item = D.capture(remote, 'Get groceries');
  remote.revision += 1;
  const { merged, changes } = D.reconcile(base, draft, remote);
  assert.equal(merged.revision, 2);
  assert.deepEqual(changes, ['Check flights']);
  assert.equal(merged.items.length, 2);
  assert.equal(merged.items[0].id, item.id);
  assert.equal(remote.items[1].list, 'inbox');
  D.decide(remote, id, { list: 'waiting', title: 'Get quote', who: 'Travel agent' });
  assert.throws(() => D.reconcile(base, draft, remote), /Both sessions/);
  const a = D.blank(),
    b = D.blank();
  for (const d of [a, b])
    D.decide(d, D.capture(d, 'Meeting').id, {
      title: 'Meeting',
      list: 'event',
      date: '2027-01-05',
      time: '10:00',
    });
  assert.throws(() => D.reconcile(D.blank(), a, b), /Both sessions/);
});
test('monthly event sets keep local time and dated changes preserve history', () => {
  const d = D.blank();
  const first = D.capture(d, 'Review');
  const event = { title: 'Review', list: 'event', time: '12:00', date: '2027-01-31' };
  D.decide(d, first.id, event);
  const rows = D.appointments(d, first, 'monthly', 3);
  assert.deepEqual(
    rows.map((i) => i.date),
    ['2027-01-31', '2027-02-28', '2027-03-31'],
  );
  assert.equal(new Set(rows.map((i) => i.id)).size, 3);
  D.decide(d, first.id, { ...event, time: '11:00' });
  assert.match(first.history.at(-2).action, /12:00 to 2027-01-31 11:00/);
  assert.equal(rows[1].time, '12:00');
  const action = D.capture(d, 'Send message');
  const now = new Date('2027-01-02T09:00');
  D.decide(d, action.id, { list: 'done', title: action.title }, now);
  assert.throws(() => D.correctCompletion(d, action.id, '2027-01-02', '10:00', 'Later', now));
  D.correctCompletion(d, action.id, '2027-01-01', '15:30', 'Missed yesterday', now);
  assert.equal(D.day(new Date(action.completed)), '2027-01-01');
  assert.match(action.history.at(-1).action, /Missed yesterday/);
  assert(action.history.at(-1).action.includes(now.toISOString()));
});
test('regrouping notes cannot merge different private filing destinations', () => {
  const d = D.blank(),
    id = D.space(d, 'Work'),
    one = D.capture(d, 'x', id),
    two = D.capture(d, 'y');
  assert.throws(() => D.regroup(d, [one.id, two.id], ['combined']), /same space/);
  assert.equal(d.items.length, 2);
  assert.equal(one.list, 'inbox');
});
test('series edits are atomic and reminders deduplicate by start time', () => {
  const d = D.blank(),
    start = D.capture(d, 'Stand-up');
  D.decide(d, start.id, { list: 'event', title: 'Stand-up', date: '2027-02-01', time: '09:00', minutes: 20 });
  const batch = D.appointments(d, start, 'weekly', 3);
  const conflict = D.capture(d, 'Appointment');
  D.decide(d, conflict.id, {
    list: 'event',
    title: 'Appointment',
    date: batch[2].date,
    time: '10:00',
    minutes: 10,
  });
  const options = { range: 'future', change: 'update', time: '10:00', minutes: '30' };
  assert.throws(() => D.changeSeries(d, batch[1].id, options), /overlaps/);
  assert.equal(d.items.find((i) => i.id === batch[1].id).time, '09:00');
  D.changeSeries(d, batch[1].id, { ...options, time: '09:30' });
  assert.equal(d.items.find((i) => i.id === batch[0].id).time, '09:00');
  const now = new Date('2027-02-08T09:21');
  assert.equal(D.reminders(d, now).length, 0);
  d.settings.alerts = true;
  const due = D.reminders(d, now);
  assert.equal(due.length, 1);
  due[0].alerted = due[0].date + 'T' + due[0].time;
  assert.equal(D.reminders(d, now).length, 0);
  D.changeSeries(d, batch[1].id, { range: 'all', change: 'cancel' });
  assert.equal(d.items.filter((i) => i.list === 'trash').length, 3);
});
test('concurrent field edits keep the chosen value and protect the task workflow', () => {
  const base = D.blank();
  D.capture(base, 'Call office');
  const draft = structuredClone(base),
    latest = structuredClone(base);
  Object.assign(draft.items[0], { title: 'Call Sam', priority: 3 });
  Object.assign(latest.items[0], { title: 'Call Jo', minutes: 25 });
  assert.throws(() => D.reconcile(base, draft, latest), /Both sessions/);
  for (const pick of ['saved', 'mine']) {
    const { merged } = D.reconcile(base, draft, latest, ({ field }) => {
      assert.equal(field, 'title');
      return pick;
    });
    assert.equal(merged.items[0].title, pick === 'mine' ? 'Call Sam' : 'Call Jo');
    assert.equal(merged.items[0].minutes, 25);
    assert.equal(merged.items[0].priority, 3);
    assert.equal(merged.items[0].history.at(-1).action, 'Reconciled edits');
  }
  assert.throws(() => D.reconcile(base, draft, latest, () => null), /Both sessions/);
  latest.items[0].list = 'done';
  assert.throws(() => D.reconcile(base, draft, latest, () => 'mine'), /Both sessions/);
});
test('private sync reconciles a moved event once, preserves local edits and ignores completed records', () => {
  const d = D.blank(),
    one = D.space(d, 'House'),
    two = D.space(d, 'Office'),
    account = { id: 'work', label: 'Calendar' };
  const row = {
    title: 'Walk',
    key: 'a',
    remoteId: 'same',
    seriesKey: 'occurrence',
    etag: 'v1',
    start: '2027-01-12T21:30:00Z',
    minutes: 25,
  };
  const run = (r = row) => D.syncRows(d, account, 'primary', [one, two], [r]);
  assert.equal(run().added, 1);
  assert.equal(run().updated, 0);
  const i = d.items[0];
  assert.deepEqual(i.also, [two]);
  assert.equal(i.list, 'event');
  Object.assign(row, { key: 'b', start: '2027-01-12T22:30:00Z', etag: 'v2' });
  assert.equal(run().updated, 1);
  assert.equal(i.calendarLink.etag, 'v2');
  i.title = 'Local change';
  row.title = 'Incoming';
  assert.equal(run().conflicts, 1);
  assert.equal(i.title, 'Local change');
  i.list = 'done';
  i.completed = new Date().toISOString();
  assert.equal(run().conflicts, 0);
  assert.equal(d.items.length, 1);
  assert.equal(run({ key: 'subject', title: 'Mail subject' }).added, 1);
  assert.equal(run({ key: 'subject', title: 'Mail subject' }).added, 0);
  assert.equal(d.items.filter((x) => x.list === 'inbox').length, 1);
  assert.throws(() => D.syncRows(d, account, 'primary', ['removed'], [row]));
  D.validate(d);
});
