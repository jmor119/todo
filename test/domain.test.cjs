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
