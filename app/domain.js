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
      check(
        !item.draft ||
          (typeof item.draft === 'object' &&
            !Array.isArray(item.draft) &&
            Object.entries(item.draft).every(
              ([k, v]) => draftFields.includes(k) && typeof v === 'string' && v.length <= 300,
            )),
        invalid,
      );
      check(
        !item.origins ||
          (Array.isArray(item.origins) &&
            item.origins.length <= 12 &&
            item.origins.every((v) => typeof v === 'string' && ids.has(v))),
        invalid,
      );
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
    const before = [item.date, item.time].filter(Boolean).join(' ');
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
    delete item.draft;
    const after = [item.date, item.time].filter(Boolean).join(' ');
    if (before && before !== after)
      record(item, 'Rescheduled from ' + before + ' to ' + (after || 'undated'), now);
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
  // Merge only independent edits. Whole records are the smallest unit because
  // a task's destination, progress, dates and history must change together.
  function reconcile(base, draft, latest, choose) {
    const merged = structuredClone(latest);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const changes = [];
    const fail = () => {
      throw Error('Both sessions edited related work. Copy your draft before refreshing. No changes saved.');
    };
    for (const name of ['settings', 'review', 'sweep', 'horizons']) {
      if (same(base[name], draft[name])) continue;
      if (!same(base[name], latest[name])) fail();
      merged[name] = structuredClone(draft[name]);
      changes.push(name);
    }
    const edited = [];
    for (const field of ['spaces', 'items', 'projects']) {
      const previous = new Map(base[field].map((i) => [i.id, i]));
      const fresh = new Map(latest[field].map((i) => [i.id, i]));
      const next = new Map(draft[field].map((i) => [i.id, i]));
      if (base[field].some((i) => !next.has(i.id) || !fresh.has(i.id))) fail();
      const additions = [],
        replacements = new Map();
      for (let row of draft[field]) {
        const old = previous.get(row.id);
        if (same(row, old)) continue;
        const current = fresh.get(row.id);
        if (!same(old, current)) {
          // Workflow state, audience and linked records must still match the original.
          if (field !== 'items' || !old || !current || typeof choose !== 'function') fail();
          const editable = ['title', 'category', 'context', 'energy', 'priority', 'minutes'];
          const history = (x) => x.history || [];
          const keys = new Set([...Object.keys(old), ...Object.keys(current), ...Object.keys(row)]);
          for (const key of keys) {
            if (editable.includes(key) || key === 'history') continue;
            if (!same(old[key], current[key]) || !same(old[key], row[key])) fail();
          }
          if (
            !same(history(current).slice(0, history(old).length), history(old)) ||
            !same(history(row).slice(0, history(old).length), history(old))
          )
            fail();
          const result = structuredClone(current);
          let kept = false;
          for (const key of editable) {
            if (same(row[key], old[key]) || same(row[key], current[key])) continue;
            if (!same(current[key], old[key])) {
              const pick = choose({ title: old.title, field: key, saved: current[key], mine: row[key] });
              if (pick === 'saved') continue;
              if (pick !== 'mine') fail();
            }
            result[key] = row[key];
            kept = true;
          }
          if (!kept) continue;
          record(result, 'Reconciled edits', new Date());
          row = result;
        }
        if (field === 'items') {
          if (row.external && latest.items.some((i) => i.id !== row.id && i.external === row.external))
            fail();
          if (
            row.project &&
            !same(
              base.projects.find((x) => x.id === row.project),
              latest.projects.find((x) => x.id === row.project),
            )
          )
            fail();
          if (
            row.space &&
            !same(
              base.spaces.find((x) => x.id === row.space),
              latest.spaces.find((x) => x.id === row.space),
            )
          )
            fail();
          edited.push(row);
        }
        changes.push(row.name || row.title);
        if (old) replacements.set(row.id, row);
        else additions.push(row);
      }
      merged[field] = [...additions, ...merged[field].map((i) => replacements.get(i.id) || i)];
    }
    for (const list of [merged.spaces, merged.projects.filter((p) => !p.closed)]) {
      const keys = new Set(list.map((s) => JSON.stringify([s.space, s.name.toLowerCase()])));
      if (keys.size !== list.length) fail();
    }
    if (edited.some((i) => overlaps(merged, i).length)) fail();
    merged.revision = latest.revision + 1;
    return { merged: validate(merged), changes };
  }
  const draftFields = [
    'list',
    'title',
    'space',
    'spaceName',
    'color',
    'outcome',
    'category',
    'repeat',
    'who',
    'date',
    'time',
    'minutes',
    'context',
    'energy',
    'priority',
  ];
  function suspend(data, id, values, now = new Date()) {
    const item = data.items.find((i) => i.id === id && i.list === 'inbox');
    check(item, 'Only an Inbox decision can be saved for later.');
    item.draft = Object.fromEntries(
      draftFields.filter((k) => typeof values[k] === 'string').map((k) => [k, values[k]]),
    );
    record(item, 'Saved clarification draft', now);
  }
  function sameFiling(a, b) {
    return a.space === b.space && JSON.stringify(a.also || []) === JSON.stringify(b.also || []);
  }
  function regroup(data, ids, titles, now = new Date()) {
    check(
      new Set(ids).size === ids.length && ids.length > 0 && ids.length <= 12,
      'Choose distinct Inbox notes.',
    );
    check(
      ids.length === 1 ? titles.length >= 2 && titles.length <= 12 : titles.length === 1,
      'Split into 2 to 12 titles or merge into one.',
    );
    const originals = ids.map((id) => data.items.find((i) => i.id === id));
    check(
      originals.every((i) => i?.list === 'inbox' && sameFiling(originals[0], i)),
      'Choose Inbox notes with the same space links.',
    );
    const names = titles.map((title) => clean(title));
    check(new Set(names.map((n) => n.toLowerCase())).size === names.length, 'Use different titles.');
    const label = ids.length === 1 ? 'Split' : 'Merged';
    for (const i of originals) {
      i.list = 'reference';
      record(i, label + ' · original kept as Reference', now);
    }
    for (const title of names.reverse()) {
      const item = capture(data, title, originals[0].space, now);
      item.also = [...(originals[0].also || [])];
      item.origins = [...ids];
      if (originals.some((i) => i.source || i.external)) item.source = 'From imported notes';
      record(item, label + ' from Inbox', now);
    }
  }
  function appointments(data, item, pattern, count) {
    if (!pattern) return [item];
    check(
      item.list === 'event' &&
        repeats.includes(pattern) &&
        Number.isInteger(count) &&
        count >= 2 &&
        count <= 52,
      'Choose between 2 and 52 appointments.',
    );
    const anchor = Number(item.date.slice(-2)),
      batch = [item];
    item.series = item.id;
    while (batch.length < count) {
      const date = nextOccurrence({ date: batch.at(-1).date, anchor, repeat: pattern });
      batch.push({ ...structuredClone(item), id: id(), date });
    }
    data.items.unshift(...batch.slice(1));
    return batch;
  }
  function correctCompletion(data, id, date, time, reason, now = new Date()) {
    const item = data.items.find((i) => i.id === id && i.list === 'done');
    check(
      item && isDay(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
      'Enter a valid finish date and time.',
    );
    const corrected = new Date(date + 'T' + time);
    check(
      corrected <= now && day(corrected) === date && corrected.toTimeString().slice(0, 5) === time,
      'Choose a real finish time no later than now.',
    );
    const stamp = corrected.toISOString();
    record(item, 'Finish changed from ' + item.completed + ' to ' + stamp + ' · ' + clean(reason, 160), now);
    item.completed = stamp;
  }
  function changeSeries(data, id, options, other = [], now = new Date()) {
    const i = data.items.find((x) => x.id === id && x.list === 'event');
    check(
      i?.series && ['all', 'future'].includes(options.range) && ['update', 'cancel'].includes(options.change),
      'Choose an appointment series.',
    );
    const copy = structuredClone(data);
    const rows = copy.items.filter(
      (x) => x.series === i.series && x.list === 'event' && (options.range === 'all' || x.date >= i.date),
    );
    check(
      rows.every((x) => sameFiling(x, i)),
      'Some appointments belong to other spaces. Edit them individually.',
    );
    for (const row of rows) {
      if (options.change === 'cancel') {
        change(copy, row.id, 'Discard', now);
        continue;
      }
      const minutes = Number(options.minutes);
      record(
        row,
        'Series changed from ' +
          row.time +
          ' for ' +
          row.minutes +
          ' minutes to ' +
          options.time +
          ' for ' +
          minutes +
          ' minutes',
        now,
      );
      row.time = options.time;
      row.minutes = minutes;
    }
    validate(copy);
    const schedule = { items: [...copy.items, ...other] };
    if (options.change === 'update')
      check(
        !rows.some((x) => overlaps(schedule, x).length),
        'Time overlaps another appointment. Series unchanged.',
      );
    data.items = copy.items;
  }
  function reminders(data, now = new Date()) {
    if (!data.settings.alerts) return [];
    return data.items.filter((i) => {
      if (!i.date || !i.time || i.date !== day(now) || !['ready', 'event', 'paused'].includes(i.list))
        return false;
      const when = +new Date(i.date + 'T' + i.time);
      return (
        when <= +now + 10 * 60000 && when + i.minutes * 60000 > +now && i.alerted !== i.date + 'T' + i.time
      );
    });
  }
  // Never let an import alter the audience, revive a completed action or
  // silently replace a locally edited task. Provider data stays in this list.
  function feedMatch(data, row, link, collection) {
    return data.items.find(
      (i) =>
        i.external === 'feed:' + row.key ||
        (row.remoteId &&
          i.calendarLink?.account === link.id &&
          i.calendarLink?.collection === collection &&
          i.calendarLink?.remoteId === row.remoteId) ||
        (row.seriesKey && i.feedSeries === row.seriesKey),
    );
  }
  function syncRows(data, link, collection, spaceIds, rows, reviewed = false) {
    const stats = { added: 0, updated: 0, conflicts: 0 };
    if (spaceIds.some((id) => !data.spaces.some((s) => s.id === id)))
      throw Error('Choose the private spaces again for ' + link.label + '.');
    const [space = '', ...also] = spaceIds;
    for (const row of rows) {
      const active = feedMatch(data, row, link, collection);
      if (active && (active.detached || ['trash', 'done'].includes(active.list))) continue;
      const start = row.start ? new Date(row.start) : null;
      const snapshot = {
        title: row.title,
        ...(start
          ? { date: day(start), time: start.toTimeString().slice(0, 5), minutes: row.minutes }
          : row.day
            ? { date: row.day }
            : {}),
      };
      if (active) {
        const prior = active.feedSnapshot;
        const links = [...new Set([...(active.also || []), ...spaceIds])].filter((s) => s !== active.space);
        if (JSON.stringify(links) !== JSON.stringify(active.also || [])) {
          active.also = links;
          stats.updated++;
        }
        if (!prior || active.feedAccount !== link.id || active.feedCollection !== collection) continue;
        if (
          JSON.stringify(prior) === JSON.stringify(snapshot) &&
          (!start || active.calendarLink?.etag === row.etag)
        )
          continue;
        const safe =
          Object.keys(prior).every((k) => prior[k] === active[k]) &&
          Object.keys(prior).join() === Object.keys(snapshot).join() &&
          (start ? active.list === 'event' : row.day ? active.list === 'tickler' : active.list === 'inbox');
        if (!safe && !reviewed) {
          stats.conflicts++;
          continue;
        }
        if (
          !safe &&
          ((start && active.list !== 'event') ||
            (row.day && active.list !== 'tickler') ||
            (!start && !row.day && active.list !== 'inbox'))
        ) {
          stats.conflicts++;
          continue;
        }
        const candidate = { ...active, ...snapshot };
        if (start && overlaps(data, candidate).length && !reviewed) {
          stats.conflicts++;
          continue;
        }
        Object.assign(active, snapshot);
        record(active, 'Refreshed from source', new Date());
        stats.updated++;
      }
      const i = active || capture(data, row.title, space);
      if (!active) {
        if (start || row.day) decide(data, i.id, { ...snapshot, list: start ? 'event' : 'tickler', space });
        i.also = also;
        i.source = link.label;
        stats.added++;
      }
      i.external = 'feed:' + row.key;
      i.feedSnapshot = snapshot;
      i.feedAccount = link.id;
      i.feedCollection = collection;
      if (row.seriesKey) i.feedSeries = row.seriesKey;
      if (start && row.remoteId)
        i.calendarLink = {
          account: link.id,
          collection,
          remoteId: row.remoteId,
          etag: row.etag || '',
          instant: row.start,
        };
    }
    return stats;
  }
  const api = {
    syncRows,
    feedMatch,
    changeSeries,
    reminders,
    suspend,
    draftFields,
    sameFiling,
    regroup,
    appointments,
    correctCompletion,
    reconcile,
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
