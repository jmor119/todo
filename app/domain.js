// Pure domain functions shared by the browser, the packaged clients and tests.
(function (root) {
  'use strict';
  const lists = [
    'inbox',
    'ready',
    'active',
    'paused',
    'done',
    'waiting',
    'agenda',
    'someday',
    'reference',
    'tickler',
    'trash',
    'event',
  ];
  const contexts = ['Anywhere', 'Computer', 'Phone', 'Home', 'Errands', 'Office'];
  const energy = ['Low', 'Medium', 'High'];
  const id = () => root.crypto.randomUUID();
  const day = (d) =>
    [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const blank = () => ({
    version: 1,
    revision: 0,
    spaces: [],
    items: [],
    projects: [],
    settings: { name: '', buffer: 5, minutes: 30, context: 'Anywhere', energy: 'Medium' },
    review: { step: 0, finished: [] },
  });
  function check(condition, message) {
    if (!condition) throw Error(message);
  }
  function isDay(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && day(new Date(s + 'T12:00')) === s;
  }
  const clean = (s, n = 300) => {
    check(
      typeof s === 'string' && s.trim().length > 0 && s.length <= n,
      'Enter a name or description within the limit.',
    );
    return s.trim();
  };
  const repeats = ['daily', 'weekdays', 'weekly', 'monthly'];
  function shift(date, n, monthly = false, anchor = 0) {
    check(isDay(date) && Number.isInteger(n), 'Invalid calendar date.');
    const d = new Date(date + 'T12:00');
    if (monthly) {
      const wanted = anchor || d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + n);
      d.setDate(Math.min(wanted, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    } else d.setDate(d.getDate() + n);
    return day(d);
  }
  function nextOccurrence(i, now) {
    const start = i.date || day(now);
    let date = shift(start, i.repeat === 'weekly' ? 7 : 1, i.repeat === 'monthly', i.anchor);
    if (i.repeat === 'weekdays')
      while ([0, 6].includes(new Date(date + 'T12:00').getDay())) date = shift(date, 1);
    return date;
  }
  const planFields = ['purpose', 'vision', 'ideas', 'sequence', 'checklist'];
  const horizons = [
    'Areas of focus',
    'One to two year goals',
    'Three to five year vision',
    'Purpose and principles',
  ];
  function validate(data) {
    const invalid = 'This file is not a valid Closing the Loops backup.';
    check(data && data.version === 1 && Number.isSafeInteger(data.revision) && data.revision >= 0, invalid);
    const ids = new Set();
    for (const group of [data.spaces, data.projects, data.items]) {
      check(Array.isArray(group), invalid);
      for (const row of group) {
        check(typeof row.id === 'string' && /^[a-z0-9-]{36}$/.test(row.id) && !ids.has(row.id), invalid);
        ids.add(row.id);
      }
    }
    for (const s of data.spaces) {
      clean(s.name, 60);
      check(/^#[a-f0-9]{6}$/i.test(s.color), invalid);
    }
    for (const p of data.projects) {
      clean(p.name, 160);
      for (const key of planFields)
        check(p[key] === undefined || (typeof p[key] === 'string' && p[key].length <= 3000), invalid);
      check(
        typeof p.closed === 'boolean' && (!p.space || data.spaces.some((s) => s.id === p.space)),
        invalid,
      );
    }
    for (const item of data.items) {
      clean(item.title);
      clean(item.input);
      check(!item.repeat || repeats.includes(item.repeat), invalid);
      check(!item.anchor || (Number.isInteger(item.anchor) && item.anchor > 0 && item.anchor <= 31), invalid);
      check(!item.category || (typeof item.category === 'string' && item.category.length <= 60), invalid);
      check(
        !item.also ||
          (Array.isArray(item.also) && item.also.every((x) => data.spaces.some((s) => s.id === x))),
        invalid,
      );
      check(
        lists.includes(item.list) && (!item.space || data.spaces.some((s) => s.id === item.space)),
        invalid,
      );
      check(
        !item.project || data.projects.some((p) => p.id === item.project && p.space === item.space),
        invalid,
      );
      check(contexts.includes(item.context) && energy.includes(item.energy), invalid);
      check(Number.isInteger(item.minutes) && item.minutes >= 1 && item.minutes <= 1440, invalid);
      check([1, 2, 3].includes(item.priority), invalid);
      check(!item.date || isDay(item.date), 'Choose a valid date.');
      check(
        !item.time || (item.date && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)),
        'Choose a date and a valid time.',
      );
      check(!['event', 'tickler'].includes(item.list) || item.date, 'Choose a date.');
      check(item.list !== 'event' || item.time, 'Choose a start time.');
      check(
        !['waiting', 'agenda'].includes(item.list) || (typeof item.who === 'string' && item.who.trim()),
        'Enter a person or meeting.',
      );
      check(
        Array.isArray(item.history) &&
          item.history.every(
            (h) =>
              typeof h.action === 'string' && typeof h.at === 'string' && Number.isFinite(Date.parse(h.at)),
          ),
        invalid,
      );
      check(item.list !== 'done' || Number.isFinite(Date.parse(item.completed)), invalid);
      check(item.list !== 'trash' || (lists.includes(item.previous) && item.previous !== 'trash'), invalid);
    }
    check(
      data.sweep === undefined || (Number.isInteger(data.sweep) && data.sweep >= 0 && data.sweep <= 4),
      invalid,
    );
    check(
      data.horizons === undefined ||
        (Array.isArray(data.horizons) &&
          data.horizons.length === 4 &&
          data.horizons.every((s) => typeof s === 'string' && s.length <= 3000)),
      invalid,
    );
    const s = data.settings,
      r = data.review;
    check(!s?.daily || (typeof s.daily === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.daily)), invalid);
    check(
      s &&
        typeof s.name === 'string' &&
        s.name.length <= 60 &&
        contexts.includes(s.context) &&
        energy.includes(s.energy),
      invalid,
    );
    check(
      Number.isInteger(s.minutes) &&
        s.minutes > 0 &&
        s.minutes <= 1440 &&
        Number.isInteger(s.buffer) &&
        s.buffer >= 0 &&
        s.buffer <= 120,
      invalid,
    );
    check(
      r &&
        Number.isInteger(r.step) &&
        r.step >= 0 &&
        r.step < 11 &&
        Array.isArray(r.finished) &&
        r.finished.every(isDay),
      invalid,
    );
    return data;
  }
  function space(data, name, color = '#21846e', key = id()) {
    name = clean(name, 60);
    check(
      !data.spaces.some((s) => s.id !== key && s.name.toLowerCase() === name.toLowerCase()),
      'This space already exists.',
    );
    const old = data.spaces.find((s) => s.id === key);
    if (old) Object.assign(old, { name, color });
    else data.spaces.push({ id: key, name, color });
    return key;
  }
  function project(data, name, space) {
    name = clean(name, 160);
    const found = data.projects.find(
      (p) => p.name.toLowerCase() === name.toLowerCase() && p.space === space && !p.closed,
    );
    if (found) return found.id;
    const key = id();
    data.projects.push({ id: key, name, space, closed: false });
    return key;
  }
  function record(item, action, now) {
    item.history.push({ action, at: now.toISOString() });
  }
  function capture(data, text, space = '', now = new Date()) {
    const title = clean(text);
    const item = {
      id: id(),
      title,
      input: title,
      space,
      list: 'inbox',
      context: 'Anywhere',
      energy: 'Medium',
      priority: 2,
      minutes: 15,
      project: '',
      date: '',
      time: '',
      who: '',
      history: [],
    };
    record(item, 'Captured', now);
    data.items.unshift(item);
    return item;
  }
  function decide(data, key, values, now = new Date()) {
    const item = data.items.find((i) => i.id === key);
    check(item && !['done', 'trash'].includes(item.list), 'This item is no longer editable.');
    check(
      [
        'inbox',
        'ready',
        'waiting',
        'agenda',
        'someday',
        'tickler',
        'reference',
        'done',
        'event',
        'active',
        'paused',
      ].includes(values.list),
      'Choose where this belongs.',
    );
    const prev = item.list;
    const title = clean(values.title);
    const space = values.space || '';
    const projectId = values.outcome?.trim() ? project(data, values.outcome, space) : '';
    const dated = ['ready', 'active', 'paused', 'waiting', 'agenda', 'tickler', 'event'].includes(
      values.list,
    );
    const when = dated ? values.date || '' : '';
    check(!dated || !values.time || when, 'Choose a date for this start time.');
    Object.assign(item, {
      title,
      space,
      project: projectId,
      list: values.list,
      who: ['waiting', 'agenda'].includes(values.list) ? values.who.trim() : '',
      date: when,
      time: when ? values.time || '' : '',
      context: values.context || 'Anywhere',
      minutes: Number(values.minutes || 15),
      energy: values.energy || 'Medium',
      priority: Number(values.priority || 2),
    });
    if (Object.hasOwn(values, 'category')) item.category = values.category.trim();
    if (
      Object.hasOwn(values, 'repeat') &&
      values.repeat &&
      ['ready', 'paused', 'active'].includes(item.list)
    ) {
      check(item.date, 'Choose the first date for this repeat.');
      item.repeat = values.repeat;
      item.anchor = Number(item.date.slice(-2));
    } else if (Object.hasOwn(values, 'repeat') || !['ready', 'paused', 'active'].includes(item.list)) {
      delete item.repeat;
      delete item.anchor;
    }
    if (item.list === 'done') item.completed = now.toISOString();
    record(item, item.list === 'done' ? 'Completed' : prev === 'inbox' ? 'Clarified' : 'Edited', now);
    validate(data);
    return item;
  }
  function change(data, key, action, now = new Date()) {
    const item = data.items.find((i) => i.id === key);
    check(item, 'Item not found.');
    const from = item.list;
    const changes = {
      Start: { ready: 'active' },
      Pause: { active: 'paused' },
      Resume: { paused: 'active' },
      Complete: { active: 'done', ready: 'done', paused: 'done', waiting: 'done', agenda: 'done' },
      Reopen: { done: 'ready' },
      Revisit: { tickler: 'inbox', someday: 'inbox', reference: 'inbox', waiting: 'inbox', agenda: 'inbox' },
      Restore: { trash: item.previous },
    };
    if (action === 'Discard' && from !== 'trash') {
      item.previous = from;
      item.list = 'trash';
    } else {
      const next = changes[action]?.[from];
      check(next, 'This action has already changed.');
      item.list = next;
      if (action === 'Complete') {
        item.completed = now.toISOString();
        if (item.repeat && !item.successor) {
          const next = { ...item, id: id(), list: 'ready', date: nextOccurrence(item, now), history: [] };
          delete next.completed;
          delete next.external;
          delete next.source;
          record(next, 'Repeated', now);
          item.successor = next.id;
          data.items.unshift(next);
        }
      }
      if (action === 'Reopen') delete item.completed;
      if (action === 'Revisit') {
        item.date = '';
        item.time = '';
      }
      if (action === 'Restore') delete item.previous;
    }
    record(
      item,
      {
        Start: 'Started',
        Pause: 'Paused',
        Resume: 'Resumed',
        Complete: 'Completed',
        Reopen: 'Reopened',
        Revisit: 'Returned to Inbox',
        Restore: 'Restored',
        Discard: 'Discarded',
      }[action],
      now,
    );
  }
  const busy = (i) => ['event', 'ready', 'active', 'paused'].includes(i.list) && i.date && i.time;
  const start = (i) => new Date(i.date + 'T' + i.time);
  function gap(data, now = new Date()) {
    let available = data.settings.minutes;
    for (const i of data.items.filter(busy)) {
      const diff = (start(i) - now) / 60000;
      if (diff + i.minutes <= 0) continue;
      available = Math.min(available, Math.max(0, Math.floor(diff) - data.settings.buffer));
    }
    return available;
  }
  function overlaps(data, item) {
    if (!busy(item)) return [];
    const ends = (i) => +start(i) + i.minutes * 60000;
    return data.items.filter(
      (i) => i.id !== item.id && busy(i) && +start(i) < ends(item) && +start(item) < ends(i),
    );
  }
  function matches(data, scope = '', now = new Date()) {
    const today = day(now),
      n = gap(data, now),
      s = data.settings;
    return data.items
      .filter(
        (i) =>
          i.list === 'ready' &&
          (!scope || i.space === scope || i.also?.includes(scope)) &&
          (!i.date || i.date <= today) &&
          (!i.time || start(i) <= now) &&
          (s.context === 'Anywhere' || i.context === 'Anywhere' || s.context === i.context) &&
          i.minutes <= n &&
          energy.indexOf(i.energy) <= energy.indexOf(s.energy),
      )
      .sort(
        (a, b) => b.priority - a.priority || Number(!!b.date) - Number(!!a.date) || a.minutes - b.minutes,
      );
  }
  function recommend(data, scope, now) {
    return matches(data, scope, now)[0];
  }
  function advanceReview(data, now = new Date()) {
    const step = data.review.step;
    if ([1, 2, 10].includes(step))
      check(!data.items.some((i) => i.list === 'inbox'), 'Clear your Inbox before completing this step.');
    if (step === 10) {
      data.review.finished.push(day(now));
      data.review.step = 0;
    } else data.review.step++;
  }
  function command(data, scope, phrase) {
    const raw = clean(phrase);
    const m = /^(start|pause|resume|complete|finish|reopen|capture|add)\s+(.+?)[.!?]*$/i.exec(raw);
    const actions = {
      start: 'Start',
      pause: 'Pause',
      resume: 'Resume',
      finish: 'Complete',
      complete: 'Complete',
      reopen: 'Reopen',
    };
    if (!m) return { capture: raw };
    const action = actions[m[1].toLowerCase()];
    if (!action) return { capture: m[2] };
    const allowed = {
      Start: ['ready'],
      Pause: ['active'],
      Resume: ['paused'],
      Complete: ['ready', 'paused', 'active', 'waiting'],
      Reopen: ['done'],
    };
    const normalize = (s) =>
      s
        .toLowerCase()
        .trim()
        .replace(/[.!?]+$/, '');
    const matches = data.items.filter(
      (i) =>
        (!scope || i.space === scope) &&
        allowed[action].includes(i.list) &&
        normalize(i.title) === normalize(m[2]),
    );
    return matches.length === 1 ? { action, id: matches[0].id } : { capture: raw };
  }
  function tally(data, item, values) {
    check(
      item.list === 'done' && data.spaces.some((s) => s.id === item.space && s.timesheets === true),
      'Enable Tally drafts for this space first.',
    );
    const minutes = Number(values.duration);
    check(Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440, 'Enter your actual minutes.');
    check(
      isDay(values.date) && /^[A-Z]{3}$/.test(values.currency),
      'Use a real date and three-letter currency.',
    );
    const projectId = values.projectId.trim() || null;
    check(
      !projectId || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId),
      'Use a valid Tally project UUID.',
    );
    const entry = {
      description: clean(values.description),
      projectId,
      date: values.date,
      start: null,
      durationSec: minutes * 60,
      billable: false,
      source: 'mcp',
      rateMinor: 0,
      currency: values.currency,
      checkinId: null,
    };
    return {
      name: 'create_time_entry',
      arguments: { operation_id: item.id, id: item.id, version: 0, data: entry },
    };
  }
  const api = {
    tally,
    command,
    blank,
    validate,
    day,
    space,
    project,
    capture,
    change,
    decide,
    gap,
    overlaps,
    recommend,
    matches,
    contexts,
    energy,
    shift,
    repeats,
    horizons,
    planFields,
    advanceReview,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Loops = api;
})(globalThis);
