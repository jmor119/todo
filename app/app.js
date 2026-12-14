(function () {
  'use strict';
  const glyphs = {
    settings:
      'M9 3l1-2h4l1 2 2 1 2-.5 2 3.5-1.5 2v2l2 1-1 4-2.5.2-1.5 1.6.2 2.3L13 22l-1.5-2h-2L8 21l-3-2 1-2.5L4.5 15 2 14.5V10l2.5-.5L6 7.5 5 5l3-2zM15 11.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    teams:
      'M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m2 3a4 4 0 0 1 4 4v2',
    spark: 'M9 3L11 10L18 12L11 14L9 21L7 14L1 12L7 10Z M19 2v6M16 5h6',
    back: 'M15 5l-7 7 7 7',
    forward: 'M9 5l7 7-7 7',
    sharing: 'M5 11V7a7 7 0 0 1 14 0v4M3 11h18v10H3zM12 15v2',
    logo: 'M19 5a9.4 9.4 0 1 0 2.4 9M8 11l4 4L22 5',
    today:
      'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    inbox: 'M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5',
    calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h3',
    lists: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
    actions: 'M3 6l2 2 4-5M12 6h9M3 16l2 2 4-5m3 3h9',
    projects: 'M3 5h7l2 3h9v12H3z',
    waiting: 'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M12 7v5l3 2',
    review: 'M4 12a8 8 0 1 1 3 6M4 6v6h6m0 0 2 2 4-5',
    done: 'M20 12a8 8 0 1 1-4-7M9 11l3 3 9-10',
    spaces: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    plus: 'M12 5v14M5 12h14',
    start: 'M7 4l12 8-12 8z',
    pause: 'M8 5v14m8-14v14',
    tick: 'M4 12l5 5L20 6',
    note: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    search: 'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    menu: 'M3 6h18M3 12h18M3 18h18',
    close: 'M6 6l12 12M18 6L6 18',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    edit: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
    down: 'M6 9l6 6 6-6',
    someday: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    export: 'M12 4v12m-5-5 5 5 5-5M4 16v5h16v-5',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
    connections: 'M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-3 3M14 18l-2 2a5 5 0 0 1-7-7l3-3',
    mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
  };
  const $ = (s) => document.querySelector(s),
    main = $('#app'),
    sheet = $('#sheet'),
    notice = $('#message');
  const D = window.Loops,
    today = () => D.day(new Date());
  const esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  const icon = (k) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k] || glyphs.note}"/></svg>`;
  // Takkie's walk, shared by the sign-in page and the daily planner.
  const walk = `<svg class="walk" aria-hidden="true" viewBox="0 0 460 230" xmlns="http://www.w3.org/2000/svg">
    <circle cx="340" cy="83" r="48" fill="#ffb197"/>
    <path fill="#b4e0ce" d="M0 135Q64 154 155 130T298 102T460 58V230H0Z"/>
    <path fill="#7cc4a7" d="M0 112C118 113 218 193 320 144Q394 114 460 116V230H0Z"/>
    <path fill="#44987f" d="M0 177Q72 198 225 161T460 165V230H0Z"/>
    <path fill="#f8e6bf" d="M460 147Q390 155 394 171C404 192 240 200 201 230H55C138 188 396 182 369 170Q363 155 460 147Z"/>
    <g fill="#176252"><path d="M12 173L54 73L89 173H61V190H50V173ZM67 180L98 114L123 180H101V193H93V180ZM390 146L419 72L447 146H423V159H415V146Z"/></g>
    <g fill="#123e38" transform="translate(216 124)">
      <path d="M21 38Q-6 35 0 12Q4 8 7 13Q9 29 29 29L65 29L76 11Q77-1 85 4Q94-1 98 11L111 13Q117 24 99 27L87 27Q86 44 73 50L87 65Q88 70 77 68L58 52H38L21 69H10Q8 66 14 63L22 49Q17 43 21 38Z"/>
      <path d="M32 44L39 62Q48 64 45 68H34L22 48ZM68 45L60 62Q68 62 66 68H52L54 46Z"/>
      <path fill="#34695c" d="M84 5Q67 9 70 23Q84 29 84 5Z"/>
      <circle cx="94" cy="11" r="1.8" fill="#fff"/>
      <path d="M71 21l16 10" stroke="#ffab90" stroke-width="5"/>
    </g>
    <path d="M207 54q7-1 12 6q3-7 10-9M178 81q6-1 10 4q3-6 9-7" stroke="#447c6e" stroke-width="3"/>
    <path fill="#176252" d="M0 191Q47 194 67 219L58 193L83 226L89 202L95 230H0ZM349 230L378 209L368 225L403 191L392 217Q410 200 460 197V230Z"/>
  </svg>`;
  const act = (name, label, glyph = '', style = '', key = '', aria = '') =>
    `<button type="button" class="${style}" data-action="${name}" data-id="${esc(key)}" ${aria ? 'aria-label="' + esc(aria) + '" title="' + esc(aria) + '"' : ''}>${glyph ? icon(glyph) : ''}${label}</button>`;
  const opts = (choices, selected) =>
    choices
      .map((v) => {
        const [key, label] = Array.isArray(v) ? v : [v, v];
        return `<option value="${esc(key)}" ${String(key) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`;
      })
      .join('');
  const field = (label, name, value = '', attrs = '') =>
    `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const pick = (label, name, choices, value) =>
    `<label>${label}<select name="${name}">${opts(choices, value)}</select></label>`;
  const card = (title, body, extra = '') =>
    `<section class="card"><div class="between"><h2>${title}</h2>${extra}</div>${body}</section>`;
  const dateLabel = (date) =>
    new Date(date + 'T12:00').toLocaleDateString('en-NZ', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: date.slice(0, 4) !== today().slice(0, 4) ? 'numeric' : undefined,
    });
  const stamp = (at) => new Date(at).toLocaleString('en-NZ', { dateStyle: 'medium', timeStyle: 'short' });
  const labels = {
    today: 'Today',
    inbox: 'Inbox',
    actions: 'Next Actions',
    calendar: 'Calendar',
    projects: 'Projects',
    waiting: 'Waiting For',
    agenda: 'Agendas',
    review: 'Weekly Review',
    done: 'Done',
    someday: 'Someday / Maybe',
    tickler: 'Tickler',
    reference: 'Reference',
    trash: 'Trash',
    spaces: 'Spaces',
    settings: 'Settings',
    search: 'Search',
    lists: 'All lists',
    connections: 'Connections',
  };
  const primary = ['today', 'inbox', 'actions', 'calendar', 'projects', 'waiting', 'review', 'done'];
  const secondary = [
    'agenda',
    'tickler',
    'someday',
    'reference',
    'trash',
    'spaces',
    'connections',
    'settings',
  ];
  const stateNames = {
    agenda: 'Agenda',
    inbox: 'Inbox',
    ready: 'Ready',
    active: 'In progress',
    paused: 'Paused',
    done: 'Done',
    event: 'Appointment',
    waiting: 'Waiting For',
    reference: 'Reference',
    someday: 'Someday / Maybe',
    tickler: 'Tickler',
    trash: 'Trash',
  };
  const steps = [
    [
      'Gather loose inputs',
      'Collect notes, receipts, messages and anything you have left elsewhere.',
      'inbox',
    ],
    ['Empty collection points', 'Clarify each item in your Inbox and check external inboxes.', 'inbox'],
    [
      'Sweep your memory',
      'Think through work, family and home. Capture anything still on your mind.',
      'inbox',
    ],
    ['Check your actions', 'Finish, revise or remove commitments. Look at paused work too.', 'actions'],
    ['Look back', 'Review the last two to three weeks for missed promises.', 'calendar'],
    ['Look ahead', 'Check upcoming commitments and capture preparation work.', 'calendar'],
    ['Follow up', 'Do you have what you need? Update your outstanding follow-ups.', 'waiting'],
    ['Review project outcomes', 'Check every open project for an action, date or genuine wait.', 'projects'],
    [
      'Check responsibilities',
      'Review routines, checklists and the areas of your life that need attention.',
      'spaces',
    ],
    ['Revisit possibilities', 'Activate, keep or release items on Someday / Maybe.', 'someday'],
    ['Make room for ideas', 'Capture and clarify anything new before finishing your review.', 'inbox'],
  ];
  let data,
    store = null,
    generation = 0,
    tenants = [],
    lastActive = 0,
    deadline = 0,
    queuedText = '',
    page = 'today',
    scope = '',
    query = '',
    filter = '',
    timer,
    saving = false,
    auth = null,
    voice = null;
  let calendarDay = today(),
    pendingImport = null,
    calendarView = 'agenda',
    otherLists = null,
    returnList = 'personal';
  // A projected row carries its source only in memory. Never pass a merged list to a store.
  const origin = Symbol('source list');
  const shortName = (t) =>
    t.id === 'personal'
      ? 'Personal'
      : tenants.some((x) => x.id !== t.id && x.name === t.name)
        ? tenantName(t)
        : t.name;
  const tenantName = (t) => (t.id === 'personal' ? 'Personal' : t.name + ' · ' + t.id.slice(0, 6));
  const selection = () => (otherLists ? 'all' : store.tenant);
  const tenantOptions = () =>
    opts(
      [
        ...(tenants.length > 1 ? [['all', 'All organisations']] : []),
        ...tenants.map((t) => [t.id, shortName(t)]),
      ],
      selection(),
    );
  const loadedLists = () => (otherLists || []).filter((part) => part.data);
  const writableLists = () => [
    { store, data, tenant: tenants.find((t) => t.id === store.tenant) },
    ...loadedLists(),
  ];
  function targetList(id) {
    const match = writableLists().find((part) => part.store.tenant === (id || store.tenant));
    if (!match) throw Error('This list is unavailable. Refresh and try again.');
    return match;
  }
  const sourceKey = (i) => i[origin].tenant.id + ':' + i.id;
  const sourceLabel = (i) =>
    otherLists ? esc(i[origin] ? shortName(i[origin].tenant) : 'Personal') + ' · ' : '';
  const itemSpace = (i) => (i[origin]?.data || data).spaces.find((s) => s.id === i.space);
  const filing = (i) => sourceLabel(i) + dot(itemSpace(i)) + esc(itemSpace(i)?.name || 'Unfiled');
  const titleButton = (i) =>
    act(
      i[origin] ? 'otherDetail' : 'detail',
      esc(i.title),
      '',
      'task-title',
      i[origin] ? sourceKey(i) : i.id,
    );
  function otherSchedule(except = store.tenant) {
    if (!otherLists) return [];
    return writableLists()
      .filter((p) => p.store.tenant !== except)
      .flatMap((part) =>
        part.data.items.filter(onCalendar).map((i) => ({
          id: part.store.tenant + ':' + i.id,
          title: part.tenant.name + ' · ' + i.title,
          list: i.list,
          date: i.date,
          time: i.time,
          minutes: i.minutes,
        })),
      );
  }
  const hosted =
    location.protocol === 'https:' &&
    !['appassets.androidplatform.net', 'loops.local'].includes(location.hostname);
  const item = (k) => data.items.find((i) => i.id === k);
  const space = (k) => data.spaces.find((s) => s.id === k);
  const outcome = (i) => (i[origin]?.data || data).projects.find((p) => p.id === i.project);
  const visible = (i) => !scope || i.space === scope || i.also?.includes(scope);
  const projected = (field) =>
    otherLists
      ? [
          ...data[field],
          ...loadedLists().flatMap((part) => part.data[field].map((i) => ({ ...i, [origin]: part }))),
        ]
      : data[field].filter(visible);
  const scoped = () => projected('items');
  const spaceList = () => [['', 'Unfiled · Private'], ...data.spaces.map((s) => [s.id, s.name])];
  const dot = (s) => (s ? `<i class="dot" style="background:${s.color}"></i>` : '');
  const spaceTag = (k) => dot(space(k)) + esc(space(k)?.name || 'Unfiled');
  const nav = (k, text = labels[k], style = '') => act('page', text, k, style, k);
  const link = (k, text = labels[k]) => nav(k, text, 'link');
  const title = (t, sub = '', extra = '') =>
    `<div class="heading between"><div><h1 tabindex="-1">${esc(t)}</h1><p>${esc(sub)}</p></div>${extra}</div>`;
  const empty = (text, glyph = 'inbox') => `<div class="empty">${icon(glyph)}<p>${esc(text)}</p></div>`;
  function flash(text) {
    clearTimeout(timer);
    notice.textContent = text;
    timer = setTimeout(() => (notice.textContent = ''), 4500);
  }
  function error(e) {
    const msg =
      e.name === 'QuotaExceededError'
        ? 'Storage is full. Export a backup and free up space before retrying.'
        : e.message;
    if (sheet.open && $('#error')) $('#error').textContent = msg;
    else flash(msg);
  }
  function controls(i) {
    const key = i.id;
    const button = (action, label, glyph, css = '') =>
      i[origin]
        ? act('otherItem', label, glyph, css, action + ':' + sourceKey(i))
        : act(action, label, glyph, css, key);
    if (i.list === 'inbox') return button('edit', 'Clarify', 'arrow', 'soft');
    if (i.list === 'trash') return button('Restore', 'Restore', 'review');
    if (i.list === 'done')
      return (
        button('Reopen', 'Reopen', 'review') +
        (!i[origin] && itemSpace(i)?.timesheets === true ? button('tally', 'Tally draft', 'waiting') : '')
      );
    if (['someday', 'reference', 'tickler'].includes(i.list)) return button('Revisit', 'To Inbox', 'inbox');
    if (i.list === 'event') return button('edit', 'Edit', 'edit');
    const start = { ready: 'Start', active: 'Pause', paused: 'Resume' }[i.list];
    return (
      (start ? button(start, start, start === 'Pause' ? 'pause' : 'start') : '') +
      button('Complete', 'Done', 'tick', 'soft')
    );
  }
  function meta(i) {
    const fields = [filing(i)];
    if (i.source && !i.hideSource) fields.push(esc(i.source));
    if (i.draft && i.list === 'inbox') fields.push('Decision in progress');
    if (i.series) fields.push('Repeating appointment');
    if (i.reviewVisibility) fields.push('Private · review visibility');
    if (i.repeat) fields.push('Repeats ' + esc(i.repeat));
    if (i.category) fields.push(esc(i.category));
    if (i.project) fields.push(esc(outcome(i)?.name));
    if (i.list === 'done') fields.push('Finished ' + esc(stamp(i.completed)));
    else {
      if (i.date) fields.push((i.list === 'waiting' ? 'Check ' : '') + dateLabel(i.date) + ' ' + esc(i.time));
      if (['waiting', 'agenda'].includes(i.list)) fields.push(esc(i.who));
      if (['ready', 'active', 'paused'].includes(i.list)) {
        fields.push('<span class="duration">' + i.minutes + '&nbsp;min</span>');
        if (i.context !== 'Anywhere') fields.push(esc(i.context));
        if (i.energy !== 'Medium') fields.push(esc(i.energy) + ' energy');
      }
      if (i.list === 'event') fields.push(i.minutes + ' min');
    }
    return fields.join(' · ');
  }
  function row(i) {
    return `<article class="task"><div class="grow">${titleButton(i)}<small>${meta(i)}</small></div>
 ${['active', 'paused'].includes(i.list) ? '<span class="badge">' + stateNames[i.list] + '</span>' : ''}
 <div class="controls">${controls(i)}</div></article>`;
  }
  const rows = (items, msg = 'Nothing here yet.') => (items.length ? items.map(row).join('') : empty(msg));
  const onCalendar = (i) =>
    i.date && ['ready', 'active', 'paused', 'event', 'waiting', 'agenda', 'tickler'].includes(i.list);
  const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
  function timeRange(i) {
    if (!i.time) return '<span class="all-day">All day</span>';
    const start = new Date(i.date + 'T' + i.time);
    const end = new Date(+start + i.minutes * 60000);
    const timed = ['event', 'ready', 'active', 'paused'].includes(i.list);
    return (
      '<time datetime="' +
      esc(i.date + 'T' + i.time) +
      '">' +
      esc(i.time) +
      '</time>' +
      (timed
        ? '<span class="ends"><span class="visually-hidden"> to </span>' +
          end.toTimeString().slice(0, 5) +
          (D.day(end) !== i.date ? ' +1' : '') +
          '</span>'
        : '')
    );
  }
  function agenda(items) {
    const now = Date.now();
    let next = false;
    return (
      items
        .map((i) => {
          const start = i.time ? +new Date(i.date + 'T' + i.time) : 0;
          const appointment = ['event', 'ready', 'active', 'paused'].includes(i.list);
          const finish = start + i.minutes * 60000;
          const inProgress = appointment && start && start <= now && now < finish;
          const upcoming = appointment && start > now && i.date === today() && !next;
          if (upcoming) next = true;
          const marker = inProgress ? 'Now' : upcoming ? 'Up next' : '';
          const space = itemSpace(i);
          const location = [
            otherLists ? esc(i[origin] ? shortName(i[origin].tenant) : 'Personal') : '',
            space ? esc(space.name) : '',
            i.list !== 'event' ? stateNames[i.list] : '',
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            '<div class="slot' +
            (marker ? ' marked' : '') +
            '"><div class="when">' +
            timeRange(i) +
            '</div><span class="stripe" style="background:' +
            (space?.color || '#87a79e') +
            '"></span><div class="grow">' +
            titleButton(i) +
            '<small>' +
            (marker ? '<strong>' + marker + '</strong>' + (location ? ' · ' : '') : '') +
            location +
            '</small></div></div>'
          );
        })
        .join('') || empty('No fixed commitments.', 'calendar')
    );
  }
  const audioNotes = window.LoopsAudio({
    act,
    modal,
    esc,
    error,
    flash,
    close,
    get store() {
      return store;
    },
  });
  const sources = window.LoopsSources({
    get current() {
      return {
        store,
        data,
        lists: store && data ? writableLists() : [],
        idle: !!store && !!data && !sheet.open && !saving,
      };
    },
    act,
    esc,
    card,
    field,
    pick,
    modal,
    close,
    commit,
    flash,
    error,
  });
  const workspace = window.LoopsWorkspace({
    get current() {
      return { store, data, auth, tenants, scope };
    },
    act,
    esc,
    card,
    field,
    pick,
    modal,
    close,
    flash,
    error,
    edit,
    detail,
    commit,
    destination,
    destinationId,
    stamp,
    today,
    go,
    availability: () => availability(),
  });
  let prompted = '';
  let claiming = false;
  async function remind() {
    if (!store || !data || saving || claiming || sheet.open) return;
    const active = store;
    const due = D.reminders(data);
    const notify =
      document.hidden && window.Notification?.permission === 'granted' && navigator.serviceWorker;
    if (!due.length || (document.hidden && !notify)) return;
    const next = structuredClone(data);
    for (const i of D.reminders(next)) i.alerted = i.date + 'T' + i.time;
    next.revision++;
    claiming = true;
    saving = true;
    try {
      // Only a confirmed compare-and-set winner may deliver this occurrence.
      await active.save(next);
      if (active !== store) return;
      data = next;
      if (notify) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (active === store && registration)
          await registration.showNotification('Takkie', {
            body: 'A scheduled item is coming up. Open your calendar.',
            tag: 'loops-calendar',
          });
      } else if (!sheet.open)
        modal(
          'reminder',
          'Coming up',
          '<p>' +
            due.length +
            ' scheduled item' +
            (due.length === 1 ? '' : 's') +
            ' coming up in this list.</p>' +
            act('checkIn', 'Open calendar', 'calendar', 'primary', 'calendar'),
          '',
        );
    } catch (e) {
      if (active === store && e.stale) flash('Newer list available. Refresh to receive reminders.');
    } finally {
      claiming = false;
      if (active === store) saving = false;
    }
  }
  async function backgroundNotice(tag, body, active) {
    if (!document.hidden || window.Notification?.permission !== 'granted' || !navigator.serviceWorker)
      return false;
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration || store !== active || !document.hidden) return false;
      await registration.showNotification('Takkie', { tag, body });
      return true;
    } catch {
      return false;
    }
  }
  let lastTeamUpdate = '';
  async function teamNotice() {
    if (!store || store.tenant === 'personal' || !data?.settings.teamAlerts || saving || sheet.open) return;
    const active = store;
    try {
      const snapshot = await active.team();
      if (active !== store || !data.settings.teamAlerts) return;
      const waiting = snapshot.items.filter(
        (i) =>
          i.to === snapshot.me && (i.kind === 'request' || (i.kind === 'delegate' && i.state === 'Pending')),
      );
      const signature = waiting
        .map((i) => i.id)
        .sort()
        .join(',');
      if (!signature) {
        lastTeamUpdate = '';
        return;
      }
      if (signature === lastTeamUpdate) return;
      if (document.hidden) {
        if (!(await backgroundNotice('loops-team', 'Open your team Inbox to review incoming work.', active)))
          return;
      } else flash('There is new work to review in your team Inbox.');
      if (active === store) lastTeamUpdate = signature;
    } catch {
      /* The next authenticated refresh handles a lost session. */
    }
  }
  async function dailyReminder() {
    if (!store || !data || saving || sheet.open || !data.settings.daily) return;
    const key = store.tenant + ':' + today();
    if (prompted === key || new Date().toTimeString().slice(0, 5) < data.settings.daily) return;
    const last = data.review.finished.at(-1);
    const reviewDue = last ? D.shift(last, 7) <= today() : data.items.length >= 5;
    if (document.hidden) {
      const active = store;
      if (
        (await backgroundNotice(
          'loops-review',
          reviewDue ? 'Your weekly review is due.' : 'Time for your daily check-in.',
          active,
        )) &&
        active === store
      )
        prompted = key;
      return;
    }
    prompted = key;
    modal(
      'daily',
      'Daily check-in',
      '<p>Check your calendar, process the Inbox and choose an action that fits.</p><div class="inline">' +
        act('checkIn', 'Review today', 'today', 'primary', 'today') +
        act('checkIn', 'Open Inbox', 'inbox', '', 'inbox') +
        (reviewDue ? act('checkIn', 'Weekly review', 'review', '', 'review') : '') +
        '</div>',
      '',
    );
  }
  const availability = () =>
    otherLists
      ? {
          ...data,
          items: [
            ...data.items,
            ...otherSchedule()
              .filter((i) => !['waiting', 'tickler'].includes(i.list))
              .map((i) => ({ ...i, list: 'event' })),
          ],
        }
      : data;
  function dashboard() {
    const all = scoped(),
      schedule = otherLists ? { ...data, items: all } : data,
      now = new Date(),
      matches = D.matches(schedule, scope, now),
      next = matches[0],
      gap = D.gap(schedule, now);
    const active = all.filter((i) => ['active', 'paused'].includes(i.list));
    const due = all.filter(
      (i) =>
        onCalendar(i) &&
        i.list !== 'event' &&
        (i.date < today() || (['waiting', 'tickler'].includes(i.list) && i.date === today())),
    );
    const inbox = all.filter((i) => i.list === 'inbox');
    const agendaItems = all.filter((i) => onCalendar(i) && i.date === today()).sort(byTime);
    const isNew = !(otherLists ? all : data.items).length;
    const lastReview = data.review.finished.at(-1);
    const needsReview = lastReview ? D.shift(lastReview, 7) <= today() : data.items.length >= 5;
    const feature = next
      ? `<div class="eyebrow">Next action</div><h2>${titleButton(next)}</h2><p>${meta(next)}</p>
 <details><summary>Why this action?</summary>${next.minutes} minutes fits the ${gap} minutes available. This matches your context and energy. Priority breaks ties, then shorter tasks come first.</details>
 <div class="controls">${controls(next)}${otherLists ? '' : act('ws-rank', 'Ask AI', '', 'link')}</div>`
      : `<div class="eyebrow">${isNew ? 'Welcome to Takkie' : 'Next action'}</div>
 <h2>${isNew ? 'What’s on your mind?' : inbox.length ? 'Clarify your next note' : 'No ready action fits right now.'}</h2>
 <p>${isNew ? 'Start with a single thought. Decide what to do with it when you’re ready.' : inbox.length ? 'Decide what to do with “' + esc(inbox[0].title) + '”.' : 'Check your context, review your projects or capture something new.'}</p>
 <div class="controls">${inbox.length ? act(inbox[0][origin] ? 'otherItem' : 'edit', 'Clarify next', 'arrow', 'primary', inbox[0][origin] ? 'edit:' + sourceKey(inbox[0]) : inbox[0].id) : act('capture', isNew ? 'Capture a thought' : 'Quick capture', 'plus', 'primary')}</div>`;
    return (
      '<div class="today-heading">' +
      title(
        data.settings.name ? 'Hello, ' + data.settings.name : 'Today',
        now.toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long' }),
        act('context', gap + ' min available', 'waiting', 'pill'),
      ) +
      '</div>' +
      `<div class="dashboard"><div class="stack"><section class="feature"><div class="focus-copy">${feature}</div>${walk}</section>
 ${matches.length > 1 ? '<section class="card alternatives"><details><summary>Other actions that fit <span class="count">' + Math.min(matches.length - 1, 5) + '</span></summary>' + rows(matches.slice(1, 6)) + '</details></section>' : ''}
 ${active.length ? card('In progress', rows(active)) : ''}
 ${workspace.teamCard()}
 ${!otherLists && data.sweep !== 4 ? card('Gather loose ends', '<small>' + (data.sweep || 0) + ' / 4 passes · Capture first, organise later.</small>' + act('sweep', data.sweep ? 'Resume sweep' : 'Start guided sweep', 'inbox', 'link bottom-action')) : ''}
 ${!otherLists && needsReview ? card('Time for a Weekly Review', link('review', 'Review my lists')) : ''}
 ${card('Private Inbox', inbox.length ? rows(inbox.slice(0, otherLists ? 5 : 1)) : empty('Inbox clear.', 'done'), link('inbox', inbox.length + ' to clarify'))}
 ${due.length ? card('Needs a check', rows(due.sort(byTime))) : ''}</div>
 <div class="stack">${card('Today’s agenda', agenda(agendaItems) + act('event', 'Add appointment', 'plus', 'link bottom-action'), link('calendar', 'Calendar'))}
 ${card(
   'Check in',
   [
     ['waiting', all.filter((i) => i.list === 'waiting').length + ' open'],
     [
       'done',
       all.filter((i) => i.list === 'done' && D.day(new Date(i.completed)) === today()).length + ' today',
     ],
     ...(otherLists
       ? [['actions', all.filter((i) => ['ready', 'active', 'paused'].includes(i.list)).length + ' actions']]
       : [['review', data.review.step + ' / 11']]),
   ]
     .map(([k, n]) => '<div class="between stat">' + link(k) + '<small>' + n + '</small></div>')
     .join(''),
 )}</div></div>`
    );
  }
  // Fetch each private list using its own membership and version. Limit simultaneous reads.
  async function loadOtherLists(session, memberships, instance) {
    const parts = memberships
      .filter((t) => t.id !== 'personal')
      .map((tenant) => ({ tenant, store: session.list(tenant.id) }));
    let index = 0;
    async function loadNext() {
      while (instance === generation && index < parts.length) {
        const part = parts[index++];
        try {
          part.data = await part.store.load();
        } catch {
          part.data = null;
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, parts.length) }, loadNext));
    return parts;
  }
  function overviewNotice() {
    if (!otherLists) return '';
    const missing = otherLists.filter((p) => !p.data);
    const localPage = ['review', 'spaces'].includes(page);
    if (!missing.length && !localPage) return '';
    return (
      '<div class="overview-info">' +
      '<div class="between"><span>' +
      (localPage
        ? 'Managing Personal · Choose a specific organisation above to manage its list.'
        : 'All organisations · Private to you') +
      '</span>' +
      act('reloadCloud', 'Refresh lists', 'review', 'link') +
      '</div>' +
      (missing.length
        ? '<p role="alert">Some lists could not load. Results and free time may be incomplete. Missing lists include ' +
          missing.map((p) => esc(tenantName(p.tenant))).join(', ') +
          '.</p>'
        : '') +
      '</div>'
    );
  }
  const monday = (date) => D.shift(date, -((new Date(date + 'T12:00').getDay() + 6) % 7));
  function calendarBounds() {
    const from =
      calendarView === 'month'
        ? calendarDay.slice(0, 8) + '01'
        : calendarView === 'week'
          ? monday(calendarDay)
          : calendarDay;
    const until =
      calendarView === 'agenda'
        ? ''
        : calendarView === 'month'
          ? D.shift(from, 1, true)
          : D.shift(from, calendarView === 'week' ? 7 : 1);
    return { from, until };
  }
  function calendar() {
    const { from, until } = calendarBounds();
    const first = calendarView === 'month' ? monday(from) : from;
    const last = calendarView === 'month' ? D.shift(monday(D.shift(until, -1)), 7) : until;
    const grouped = new Map([[from, []]]);
    for (const i of scoped().filter(onCalendar).sort(byTime)) {
      if (i.date < first || (last && i.date >= last)) continue;
      if (!grouped.has(i.date)) grouped.set(i.date, []);
      grouped.get(i.date).push(i);
    }
    const current = today();
    const dayName = (d) => (d === current ? 'Today · ' + dateLabel(d) : dateLabel(d));
    const month = calendarView === 'month',
      week = calendarView === 'week';
    const shortDate = (d) =>
      new Date(d + 'T12:00').toLocaleDateString('en-NZ', { month: 'short', day: 'numeric' });
    const label = month
      ? new Date(from + 'T12:00').toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })
      : week
        ? shortDate(from) + ' – ' + shortDate(D.shift(from, 6))
        : dateLabel(from);
    const dayButton = (d, content, cls) =>
      act(
        'selectDay',
        content,
        '',
        cls + (d === current ? ' is-today' : ''),
        d,
        dayName(d) + ' · ' + (grouped.get(d) || []).length + ' entries',
      );
    let body;
    if (month) {
      const cells = [];
      for (let d = first; d < last; d = D.shift(d, 1)) {
        const items = grouped.get(d) || [];
        const names = items
          .slice(0, 3)
          .map(
            (i) =>
              '<span class="diary-chip">' +
              (dot(itemSpace(i)) || '<i class="dot"></i>') +
              '<span>' +
              esc([i.time, i.title].filter(Boolean).join(' ')) +
              '</span></span>',
          )
          .join('');
        cells.push(
          dayButton(
            d,
            '<span class="day-number">' +
              Number(d.slice(-2)) +
              '</span><span class="day-items">' +
              names +
              (items.length > 3 ? '<small>+' + (items.length - 3) + ' more</small>' : '') +
              '</span>',
            d < from || d >= until ? 'other-month' : '',
          ),
        );
      }
      body =
        '<div class="month-grid">' +
        ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((s) => '<small>' + s + '</small>').join('') +
        cells.join('') +
        '</div>';
    } else if (week) {
      // Align matching hours without reserving a full day of empty rows. Group
      // simultaneous starts so the later item can never cover another button.
      const hour = (i) => (i.time ? i.time.slice(0, 2) : '');
      const hours = [...new Set([...grouped.values()].flat().map(hour))].sort();
      const columns = Array.from({ length: 7 }, (_, n) => {
        const date = D.shift(from, n),
          items = grouped.get(date) || [];
        const head = dayButton(
          date,
          dateLabel(date).slice(0, 3) + ' <span class="day-number">' + Number(date.slice(-2)) + '</span>',
          'week-day',
        );
        const cells = hours
          .map((h) => {
            const matches = items.filter((i) => hour(i) === h);
            return (
              '<div class="hour-cell">' +
              matches
                .map((i) => {
                  const space = itemSpace(i);
                  const source = otherLists
                    ? esc(i[origin] ? shortName(i[origin].tenant) : 'Personal')
                    : esc(space?.name || '');
                  return (
                    '<div class="slot" style="--space:' +
                    (space?.color || '#33826b') +
                    '"><div class="range">' +
                    timeRange(i) +
                    '</div>' +
                    titleButton(i) +
                    (source ? '<small>' + source + '</small>' : '') +
                    '</div>'
                  );
                })
                .join('') +
              '</div>'
            );
          })
          .join('');
        return (
          '<section>' +
          head +
          cells +
          (!items.length ? '<span class="open-day">No entries</span>' : '') +
          '</section>'
        );
      }).join('');
      const times =
        '<div class="hours" aria-hidden="true"><span></span>' +
        hours.map((h) => '<span>' + (h ? h + ':00' : 'All day') + '</span>').join('') +
        '</div>';
      body =
        '<div class="week-grid" style="--hours:' +
        Math.max(1, hours.length) +
        '">' +
        times +
        columns +
        '</div>';
    } else {
      body =
        '<div class="day-book">' +
        [...grouped]
          .map(([d, items]) => '<section><h2>' + esc(dayName(d)) + '</h2>' + agenda(items) + '</section>')
          .join('') +
        '</div>';
    }
    const views = ['day', 'week', 'month', 'agenda']
      .map(
        (mode) =>
          '<button type="button" data-action="calendarMode" data-id="' +
          mode +
          '" aria-pressed="' +
          (calendarView === mode) +
          '">' +
          mode[0].toUpperCase() +
          mode.slice(1) +
          '</button>',
      )
      .join('');
    const scopeText = otherLists
      ? 'Combined calendar · ' + (loadedLists().length + 1) + ' lists'
      : shortName(tenants.find((t) => t.id === store.tenant)) + (scope ? ' · ' + space(scope).name : '');
    const single = otherLists
      ? shortName(tenants.find((t) => t.id === returnList) || tenants.find((t) => t.id === 'personal'))
      : '';
    const compact = (full, brief) =>
      '<span class="wide-label">' + full + '</span><span class="compact-label">' + brief + '</span>';
    return (
      '<div class="calendar-heading">' +
      title(
        'Calendar',
        scopeText,
        act('event', compact('Add appointment', 'Add'), 'plus', 'primary', '', 'Add appointment'),
      ) +
      '</div>' +
      '<div class="calendar-sources"><div class="inline">' +
      (tenants.length > 1
        ? act(
            'combine',
            otherLists
              ? compact(esc(single) + ' only', 'One list')
              : compact('Combine my calendars', 'Combine'),
            'teams',
            'soft',
            '',
            otherLists ? 'Current list only' : 'Combine my calendars',
          )
        : '') +
      act(
        'source-addCalendar',
        compact('Connect calendar', 'Connect'),
        'plus',
        'link',
        '',
        'Connect calendar',
      ) +
      act(
        'source-manage',
        compact('Manage accounts', 'Accounts'),
        'connections',
        'link',
        '',
        'Manage accounts',
      ) +
      '</div><div class="inline">' +
      sources.syncState() +
      act('source-syncCalendars', 'Sync now', 'review', 'link') +
      '</div></div>' +
      '<section class="diary"><div class="datebar"><div class="inline">' +
      act('prevDay', '', 'back', 'icon', '', 'Previous') +
      '<label class="jump-date">' +
      esc(label) +
      icon('down') +
      '<input type="date" name="calendarDate" aria-label="Jump to date" value="' +
      calendarDay +
      '"></label>' +
      act('nextDay', '', 'forward', 'icon', '', 'Next') +
      act('now', 'Today', '', 'link') +
      '</div>' +
      '<div class="modes" role="group" aria-label="Calendar view">' +
      views +
      '</div></div>' +
      body +
      '</section>'
    );
  }
  function projects() {
    const list = projected('projects')
      .slice()
      .sort((a, b) => Number(a.closed) - Number(b.closed));
    const items = projected('items');
    return (
      title(
        'Projects',
        'Define an outcome and keep its next moves together.',
        act('project', 'New project', 'plus', 'primary'),
      ) +
      '<div class="stack">' +
      (list
        .map((p) => {
          const connected = items.filter(
            (i) => i[origin] === p[origin] && i.project === p.id && i.list !== 'trash',
          );
          const open = connected.filter((i) =>
            ['ready', 'active', 'paused', 'event', 'waiting', 'agenda', 'tickler'].includes(i.list),
          );
          if (p[origin])
            return card(
              esc(p.name),
              '<small>' +
                filing(p) +
                ' · ' +
                (p.closed ? 'Closed' : open.length ? 'Open' : 'Needs a next step') +
                '</small>' +
                open.map(row).join('') +
                act('otherProject', 'Open project', 'projects', 'link bottom-action', sourceKey(p)),
            );
          return card(
            esc(p.name),
            `<small>${filing(p)} · ${p.closed ? 'Closed' : open.length ? 'Open' : 'Needs a next step'}</small>${open.map(row).join('')}${checklist(p)}<div class="inline bottom-action">${act('plan', 'Plan & checklist', 'review', '', p.id)}${p.closed ? '' : act('projectAction', 'Add next action', 'plus', 'link', p.id)}${act('toggleProject', p.closed ? 'Reopen project' : 'Close project', '', '', p.id)}</div>`,
          );
        })
        .join('') || empty('Add your first multi-step outcome.', 'projects')) +
      '</div>'
    );
  }
  const sweepSteps = [
    ['Physical surroundings', 'Check your desk, bag, home and things waiting to be repaired or returned.'],
    ['Digital inboxes', 'Review mailboxes, meeting notes, chats, calendars, ticket queues and older lists.'],
    ['Promises and ideas', 'Who is waiting for you? Consider family, money, travel, health and work.'],
    ['Collection points', 'Which other places need checking? Record a follow-up for each one you will keep.'],
  ];
  function sweep() {
    const n = (data.sweep || 0) % 4,
      [heading, prompt] = sweepSteps[n];
    modal(
      'sweep',
      heading,
      '<small>Pass ' +
        (n + 1) +
        ' of 4 · Private Inbox</small><p>' +
        prompt +
        '</p><label>One thought per line<textarea name="thoughts" maxlength="6000" autofocus></textarea></label>' +
        destination(scope) +
        '<small>Leave empty to skip. Use up to 300 characters per thought.</small>',
      n === 3 ? 'Finish sweep' : 'Save and continue',
      String(n),
    );
  }
  const longField = (label, key, value) =>
    '<label>' +
    esc(label) +
    '<textarea name="' +
    key +
    '" maxlength="3000">' +
    esc(value || '') +
    '</textarea></label>';
  function projectPlan(p) {
    const labels = [
      'Why does this matter? What constraints apply?',
      'What would success look like?',
      'Brainstorm without sorting',
      'Milestones, order and people',
      'Checklist · one line per step',
    ];
    modal(
      'plan',
      'Project plan',
      '<h3>' +
        esc(p.name) +
        '</h3>' +
        D.planFields.map((key, i) => longField(labels[i], key, p[key])).join('') +
        field('Next physical action · optional', 'next', '', 'maxlength="300"'),
      'Save plan',
      p.id,
    );
  }
  function checklist(p) {
    if (!p.checklist) return '';
    return (
      '<div class="plan-checks">' +
      p.checklist
        .split('\n')
        .map((line, n) =>
          line.trim()
            ? '<label class="check"><input type="checkbox" data-project="' +
              p.id +
              '" data-step="' +
              n +
              '" ' +
              (line.startsWith('[x] ') ? 'checked' : '') +
              '>' +
              esc(line.replace(/^\[x\] /, '')) +
              '</label>'
            : '',
        )
        .join('') +
      '</div>'
    );
  }
  function review() {
    const n = data.review.step,
      [heading, text, k] = steps[n];
    return (
      title('Weekly Review', 'All spaces · Your progress is saved at each step.') +
      `<div class="inline datebar">${nav('agenda', 'Agendas')}${act('horizons', 'Review horizons')}${act('sweep', 'Guided sweep')}</div><section class="card narrow"><div class="between"><b>${n < 3 ? 'Get clear' : n < 9 ? 'Get current' : 'Get creative'}</b><small>Step ${n + 1} of 11</small></div><progress value="${n}" max="11"></progress><h2>${heading}</h2><p>${text}</p><div class="inline bottom-action">${nav(k, 'Open ' + labels[k])}${act('capture', 'Capture', 'plus')}</div>
 <div class="inline bottom-action">${n ? act('previous', 'Previous') : ''}${act('advance', n === 10 ? 'Finish review' : 'Checked · Next', 'tick', 'primary')}</div></section>
 <p class="hint">${data.review.finished.length ? 'Last completed ' + dateLabel(data.review.finished.at(-1)) : 'No completed reviews yet.'}</p>`
    );
  }
  function renderList() {
    let list = scoped().filter((i) => i.list === page);
    if (page === 'actions')
      list = scoped().filter(
        (i) => ['ready', 'active', 'paused'].includes(i.list) && (!filter || i.minutes <= 2),
      );
    if (page === 'done') list.sort((a, b) => b.completed.localeCompare(a.completed));
    if (page === 'tickler' || page === 'waiting') list.sort(byTime);
    let extra =
      page === 'actions'
        ? act('short', filter ? 'Show all' : 'Two minutes or less', 'waiting', filter ? 'primary' : '')
        : '';
    if (page === 'inbox')
      extra =
        '<div class="inline">' +
        (otherLists ? '' : act('sweep', 'Guided sweep')) +
        act('capture', 'Add a thought', 'plus', 'primary') +
        '</div>';
    if (page === 'agenda') {
      const people = [...new Set(list.map((i) => i.who))].sort();
      return (
        title(
          'Agendas',
          'Private talking points by person or meeting.',
          act('agenda', 'Add topic', 'plus', 'primary'),
        ) +
        '<div class="stack">' +
        (people.map((name) => card(esc(name), rows(list.filter((i) => i.who === name)))).join('') ||
          empty('Add a topic for your next conversation.')) +
        '</div>'
      );
    }
    if (page === 'search')
      return (
        title('Search', 'Titles, original notes, projects and people in this view.') +
        field('Search your list', 'search', query, 'type="search" autofocus') +
        '<section class="card" id="results">' +
        results() +
        '</section>'
      );
    return (
      title(
        labels[page],
        list.length + ' ' + (list.length === 1 ? 'item' : 'items') + (scope ? ' · ' + space(scope).name : ''),
        extra,
      ) +
      '<section class="card">' +
      rows(
        list,
        page === 'inbox'
          ? 'You’re all caught up. Capture something when it comes to mind.'
          : 'No items in this list.',
      ) +
      '</section>'
    );
  }
  function results() {
    const needle = query.toLowerCase().trim();
    return rows(
      scoped().filter(
        (i) =>
          i.list !== 'trash' &&
          [i.title, i.input, i.who, i.category, outcome(i)?.name, ...i.history.map((h) => h.action)].some(
            (s) => s?.toLowerCase().includes(needle),
          ),
      ),
      'No matching items.',
    );
  }
  function settings() {
    const list = shortName(tenants.find((t) => t.id === store.tenant));
    const shortcut = (name, action, desc, glyph) => {
      const button =
        action === 'ws-ai' || action === 'context'
          ? act(action, esc(name), glyph, 'pref-action')
          : nav(action, esc(name), 'pref-action');
      return (
        '<div class="pref-row">' + button + '<small>' + esc(desc) + '</small>' + icon('forward') + '</div>'
      );
    };
    return (
      title('Settings', store.label) +
      '<div class="dashboard preferences"><div class="stack">' +
      card(
        'My settings',
        shortcut('Edit preferences', 'context', 'Name, time, energy and reminders', 'settings') +
          shortcut('AI settings', 'ws-ai', 'Providers and models for ' + list, 'spark') +
          shortcut('Connections', 'connections', 'Email, calendars, Jira and Go', 'connections') +
          shortcut('Spaces', 'spaces', 'Categories and sharing for ' + list, 'spaces'),
      ) +
      card(
        'Account',
        '<div class="inline bottom-action">' +
          accountButton(true) +
          (LoopsAuth.local ? '' : act('deleteAccount', 'Delete account', '', 'danger link')) +
          '</div>',
      ) +
      '</div><div class="stack">' +
      orgPanel() +
      workspace.teamCard() +
      (hosted || location.origin === 'http://127.0.0.1:4173'
        ? card(
            'Assistant access',
            '<p>Review short-lived MCP authorisations for this list.</p>' +
              act('mcpSessions', 'Connected assistants', 'lock'),
          )
        : '') +
      (store.tenant === 'personal'
        ? card(
            'Import a Markdown checklist',
            '<p>Preview unchecked tasks. Select which to add to your private Inbox. Completed tasks, headings and other notes stay in the original file.</p><label class="upload">Choose checklist<input type="file" name="checklistFile" accept=".md,.markdown,text/markdown"></label>',
          )
        : '') +
      card(
        'Backup and restore',
        `<p>Export a plaintext JSON file before clearing app data. Restoring replaces the current list after confirmation.</p><div class="inline bottom-action">${act('export', 'Export backup', 'export')}<label class="upload">Choose backup<input type="file" name="restore" accept=".json,application/json"></label></div>`,
      ) +
      '</div></div>'
    );
  }
  function connections() {
    return (
      title(
        'Connections',
        otherLists
          ? 'Choose a private list when connecting an account.'
          : 'Private to you in ' + shortName(tenants.find((t) => t.id === store.tenant)),
      ) +
      sources.overview() +
      '<div class="dashboard">' +
      card(
        'Email',
        `<p>Export a message as .eml. Check the subject and edit your private note before saving. Attachments and message bodies stay out of your list.</p><label class="upload">Choose email<input type="file" name="emailFile" accept=".eml,message/rfc822"></label>`,
      ) +
      card(
        'Calendars',
        `<p>Import a calendar export with one-off events. Review the dates and destination before saving.</p><label class="upload">Choose calendar<input type="file" name="calendarFile" accept=".ics,text/calendar"></label>`,
      ) +
      card(
        'Go · Tasks assigned to me',
        '<p>Open a private task file from the Go importer. Review each workspace separately and bring selected items into your Inbox.</p><label class="upload">Choose Go tasks<input type="file" name="goFile" accept=".json,application/json"></label>',
      ) +
      '</div>'
    );
  }
  function view() {
    switch (page) {
      case 'today':
        return dashboard();
      case 'calendar':
        return calendar();
      case 'projects':
        return projects();
      case 'review':
        return review();
      case 'settings':
        return settings();
      case 'connections':
        return connections();
      case 'spaces':
        return (
          title(
            'Spaces',
            'Choose the groupings that work for you.',
            act('space', 'New space', 'plus', 'primary'),
          ) +
          '<section class="card">' +
          (data.spaces
            .map(
              (s) =>
                `<div class="between stat">${act('scope', dot(s) + esc(s.name), '', 'link', s.id)}<div class="inline"><small>${data.items.filter((i) => i.space === s.id && i.list !== 'trash').length} items</small>${auth ? '<small>MCP ID · ' + esc(s.id) + '</small>' : ''}${act('space', 'Edit', 'edit', '', s.id)}</div></div>`,
            )
            .join('') || empty('No spaces yet. You can create one as you capture.', 'spaces')) +
          '</section>'
        );
      case 'lists':
        return (
          title('All lists', 'Choose a destination.') +
          '<section class="card">' +
          [...primary, ...secondary, 'search']
            .map((k) => '<div class="between stat">' + link(k) + icon('arrow') + '</div>')
            .join('') +
          '</section>'
        );
      default:
        return renderList();
    }
  }
  function accountButton(expanded = false) {
    if (!expanded) return act('reloadCloud', 'Refresh', 'review') + act('logout', 'Sign out', 'lock');
    return (
      act('reloadCloud', 'Refresh', 'review') +
      act('resetAccount', 'Send password reset', 'lock') +
      act('logout', 'Sign out', 'lock') +
      act('endSessions', 'Sign out everywhere', '', 'danger link')
    );
  }
  function spaceChoices() {
    return writableLists().flatMap((part) =>
      part.data.spaces.map((s) => [
        otherLists ? part.tenant.id + ':' + s.id : s.id,
        (otherLists ? shortName(part.tenant) + ' · ' : '') + s.name,
        s,
      ]),
    );
  }
  function chooseSpace(key) {
    const where = [
      'today',
      'calendar',
      'inbox',
      'actions',
      'done',
      'waiting',
      'projects',
      'agenda',
      'tickler',
      'someday',
      'reference',
      'trash',
    ].includes(page)
      ? page
      : 'today';
    if (otherLists && key) {
      const [id, spaceID] = key.split(':');
      return openTenant(id, where, { spaceID, calendarDay, calendarView });
    }
    scope = key;
    go(where, calendarDay);
  }
  function refreshBoards() {
    const targets = [...main.querySelectorAll('[data-commitments]')];
    if (!targets.length) return;
    if (!otherLists) return workspace.commitments();
    const parts = loadedLists();
    targets.forEach((target, n) => workspace.commitments(null, parts[n], target));
  }
  function render() {
    const spaceOptions = spaceChoices();
    const linkButton = (k) =>
      nav(
        k,
        labels[k] +
          (k === 'inbox'
            ? '<span class="count" aria-hidden="true">' +
              scoped().filter((i) => i.list === 'inbox').length +
              '</span>'
            : ''),
        page === k ? 'selected' : '',
      );
    const showBoard =
      !scope &&
      !filter &&
      (otherLists || store.tenant !== 'personal') &&
      ['today', 'inbox', 'actions', 'waiting', 'done', 'calendar'].includes(page);
    const { from, until } = calendarBounds();
    const boardSections = showBoard
      ? (
          '<div data-commitments="' +
          page +
          '" data-from="' +
          esc(from) +
          '" data-until="' +
          esc(until) +
          '" aria-live="polite"></div>'
        ).repeat(otherLists ? loadedLists().length : 1)
      : '';
    main.innerHTML = `<aside><div class="brand">${icon('logo')}Takkie</div>
 <nav aria-label="Main">${primary.map(linkButton).join('')}${linkButton('lists')}</nav>
 <div class="space-nav"><div class="eyebrow">Spaces${spaceOptions.length ? act('page', '', 'settings', 'icon', 'spaces', 'Manage spaces') : ''}</div><div class="space-options">${spaceOptions
   .map(([key, label, s]) =>
     act(
       'scope',
       dot(s) + '<span>' + esc(label) + '</span>',
       '',
       key === scope ? 'selected' : '',
       key,
       label,
     ),
   )
   .join('')}
 ${spaceOptions.length ? '' : nav('spaces', 'Manage spaces')}</div></div><div class="rail-end">${linkButton('connections')}${linkButton('settings')}${accountButton()}<small>${icon('lock')}${esc(store.label)}</small></div></aside>
 <main><header><div class="organisation">${icon('teams')}<select name="tenant" aria-label="Organisation">${tenantOptions()}</select>${act('manageMemberships', 'Manage', '', 'link', 'settings')}${act('logout', 'Sign out', 'lock', 'link')}</div><select name="scope" aria-label="View work in" ${page === 'review' ? 'disabled' : ''}>${opts([['', otherLists ? 'All spaces' : 'All my work'], ...spaceOptions], scope)}</select>
 <div class="inline">${act('page', '', 'search', 'icon', 'search', 'Search')}${act('capture', 'Capture', 'plus', 'primary')}${act('page', '', 'settings', 'icon', 'settings', 'Settings')}</div></header>
 <section class="content" data-page="${page}">${overviewNotice()}${view()}${boardSections}</section></main>
 <nav class="bottom" aria-label="Mobile">${['today', 'inbox', 'actions', 'calendar', 'lists'].map((k) => (k === 'actions' || k === 'lists' ? act('page', k === 'actions' ? 'Actions' : 'Lists', k, k === page ? 'selected' : '', k, labels[k]) : linkButton(k))).join('')}</nav>`;
    if (showBoard) refreshBoards();
    document.title = labels[page] + ' · Takkie';
    if (page === 'search') $('input[name=search]').focus();
  }
  function go(k, fromDate) {
    if (k === 'review') scope = '';
    if (k === 'calendar') calendarDay = fromDate || today();
    filter = '';
    page = k;
    render();
    if (k === 'calendar' && !saving) void sources.refreshIfDue();
    if (k !== 'search') $('h1').focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }
  function close() {
    supportSequence++;
    if (sheet.querySelector('[data-mode=consent]')) pendingConsent = null;
    if (voice) {
      voice.abort();
      voice = null;
    }
    audioNotes.clear();
    sources.clear();
    workspace.clear();
    sheet.close();
    sheet.innerHTML = '';
    pendingImport = null;
  }
  function modal(name, heading, body, submit, key = '') {
    sheet.innerHTML = `<form id="editor" data-mode="${name}" data-id="${esc(key)}"><div class="between"><h2 id="sheetTitle">${esc(heading)}</h2>${act('close', '', 'close', 'icon', '', 'Close')}</div>
 ${body}<p id="error" role="alert"></p>${submit ? `<footer>${act('close', 'Cancel')}<button type="submit" class="primary">${submit}</button></footer>` : ''}</form>`;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    sheet.querySelector('[autofocus]')?.focus();
  }
  const newSpaceInputs = (s = {}) =>
    field('Space name', 'spaceName', s.name, 'maxlength="60"') +
    field('Colour', 'color', s.color || '#21846e', 'type="color"');
  function chooseDestination() {
    return otherLists
      ? pick(
          'Save in',
          'captureTenant',
          writableLists().map((p) => [p.tenant.id, shortName(p.tenant)]),
          'personal',
        )
      : '';
  }
  function changeDestination(id) {
    const d = targetList(id).data;
    const form = $('#editor');
    form.elements.space.innerHTML = opts(
      [['', 'Unfiled · Private'], ...d.spaces.map((s) => [s.id, s.name]), ['new', '+ New space']],
      '',
    );
    const options = (key, list) => {
      const el = form.querySelector('#' + key);
      if (el) el.innerHTML = list.map((v) => '<option value="' + esc(v) + '"></option>').join('');
    };
    options(
      'outcomes',
      d.projects.filter((p) => !p.closed).map((p) => p.name),
    );
    options('categories', [...new Set(d.items.map((i) => i.category).filter(Boolean))]);
    for (const key of ['spaceName', 'category']) if (form.elements[key]) form.elements[key].value = '';
    fields();
  }
  function writePart(id) {
    if (!id || id === store.tenant) return null;
    return targetList(id);
  }
  function destination(k) {
    return (
      pick('Space', 'space', [...spaceList(), ['new', '+ New space']], k) +
      '<fieldset id="newSpace" hidden disabled><legend>New space</legend>' +
      newSpaceInputs() +
      '</fieldset>'
    );
  }
  function visibilityFields(s) {
    const choices = [
      ['private', 'Keep private'],
      ['review', 'Prompt for a visibility review'],
    ];
    return (
      (store.tenant === 'personal'
        ? ''
        : pick('Manual captures', 'manual', choices, s?.manual) +
          pick('Imported captures', 'imported', choices, s?.imported) +
          '<small>Both start private. A review offers a separate title and recipient preview before anything is published.</small>') +
      '<label class="check"><input type="checkbox" name="timesheets" ' +
      (s?.timesheets ? 'checked' : '') +
      '> Offer Tally drafts on completion</label>'
    );
  }
  function capture(text = '', source = '') {
    modal(
      'capture',
      'Quick capture',
      `<label>What’s on your mind?<textarea autofocus name="title" required maxlength="300" placeholder="A thought, task or question…">${esc(text)}</textarea></label>
 ${window.SpeechRecognition || window.webkitSpeechRecognition ? '<div class="inline">' + act('dictate', 'Dictate', 'mic', 'link') + act('command', 'Voice command', 'mic', 'link') + '</div>' : ''}
 <div class="capture-places">${chooseDestination()}${destination(scope)}</div>
 ${store.tenant !== 'personal' ? act('ws-request', 'Capture for a teammate', 'teams', 'link') : ''}
 <small>${icon('lock')}Private to you. Clarify it later.</small>`,
      'Save to Inbox',
      source,
    );
  }
  let supportSequence = 0;
  async function support(i) {
    const current = store,
      seq = ++supportSequence;
    const saved = await current.memo({ attachment: true, action: 'load', id: i.id });
    if (current !== store || seq !== supportSequence) return;
    modal(
      'support',
      'Private support file',
      '<p>One PDF, plain text, Markdown, PNG or JPEG up to 192 KiB. Saved separately from the list. Excluded from sharing, AI, MCP and JSON exports.</p>' +
        (saved.content
          ? '<div class="stat"><strong>' +
            esc(saved.filename) +
            '</strong>' +
            act('saveFileAs', 'Download') +
            act('removeFile', 'Remove file', '', 'danger link', i.id) +
            '</div>'
          : '') +
        '<label>Choose a file<input type="file" accept=".txt,.md,.pdf,.png,.jpg,.jpeg" name="supportFile" required></label>',
      saved.content ? 'Replace file' : 'Save file',
      i.id,
    );
    const form = $('#editor');
    form.dataset.version = saved.version || '';
    form.querySelector('[data-action=saveFileAs]')?.addEventListener('click', () => {
      const bytes = Uint8Array.from(atob(saved.content), (c) => c.charCodeAt(0));
      const a = document.createElement('a');
      a.download = saved.filename;
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    });
  }
  async function persistFile(form, id, erase) {
    const current = store;
    const payload = {
      attachment: true,
      action: erase ? 'erase' : 'record',
      id,
      version: form.dataset.version,
    };
    if (!erase) {
      const file = form.elements.supportFile.files[0];
      if (!file || file.size === 0 || file.size > 192 * 1024)
        throw Error('Choose a non-empty file of 192 KiB or less.');
      const ext = file.name.toLowerCase().split('.').pop();
      payload.format = new Map([
        ['pdf', 'application/pdf'],
        ['jpg', 'image/jpeg'],
        ['jpeg', 'image/jpeg'],
        ['txt', 'text/plain'],
        ['md', 'text/plain'],
        ['png', 'image/png'],
      ]).get(ext);
      if (!payload.format) throw Error('Choose a supported file type.');
      payload.filename = file.name;
      const bytes = new Uint8Array(await file.arrayBuffer());
      let raw = '';
      for (let n = 0; n < bytes.length; n += 4096) raw += String.fromCharCode(...bytes.subarray(n, n + 4096));
      payload.content = btoa(raw);
    }
    if (current !== store || !form.isConnected) return;
    await current.memo(payload);
    if (current === store && form.isConnected) {
      close();
      flash(erase ? 'Support file removed.' : 'Support file saved privately.');
    }
  }
  function detail(i) {
    const history = i.history
      .slice()
      .reverse()
      .map(
        (h) =>
          '<div class="between stat"><b>' + esc(h.action) + '</b><small>' + stamp(h.at) + '</small></div>',
      )
      .join('');
    modal(
      'detail',
      stateNames[i.list],
      `<h3>${esc(i.title)}</h3><small>${meta(i)}</small><div class="inline bottom-action">${controls(i)}
 ${!['done', 'inbox', 'trash', 'event'].includes(i.list) ? act('edit', 'Edit', 'edit', '', i.id) : ''}</div>
 ${i.input !== i.title ? '<p>Original capture</p><blockquote>' + esc(i.input) + '</blockquote>' : ''}
 ${i.reviewVisibility ? '<p>Only you can see this task. Review whether to share a separate update.</p>' + act('keepPrivate', 'Keep private', 'lock', 'soft', i.id) : ''}
 ${
   i.origins?.length
     ? '<details><summary>Original notes</summary>' +
       i.origins
         .map(item)
         .filter((x) => x && x.list !== 'trash' && D.sameFiling(i, x))
         .map((x) => '<blockquote>' + esc(x.input) + '</blockquote>')
         .join('') +
       '</details>'
     : ''
 }
 ${i.list === 'done' ? act('correct', 'Correct finish time', '', 'link', i.id) : ''}
 ${workspace.options(i)}
 ${i.list === 'event' && !i.detached ? act('source-publish', 'Send to Google Calendar', 'calendar', 'link', i.id) : ''}
 ${i.list === 'done' && space(i.space)?.timesheets === true ? act('tally', 'Prepare Tally draft', 'waiting', 'link', i.id) : ''}
 ${act('memo', 'Private voice note', 'mic', 'link', i.id)}${act('support', 'Support file', '', 'link', i.id)}
 ${i.source || i.external ? act('provenance', 'Source and space links', '', 'link', i.id) : ''}
 ${i.series && i.list === 'event' ? act('series', 'Edit series', '', 'link', i.id) : ''}
 <details><summary>History · ${i.history.length}</summary>${history}</details>
 ${i.list !== 'trash' ? act('discard', 'Move to Trash', 'trash', 'danger link bottom-action', i.id) : ''}`,
      '',
    );
  }
  function edit(i = {}, mode = 'edit', p = null) {
    const event = mode === 'event' || i.list === 'event',
      inbox = i.list === 'inbox';
    const options = [
      ['ready', 'Next Actions'],
      ['done', 'Done · including two-minute actions'],
      ['waiting', 'Waiting For'],
      ['agenda', 'Discuss with someone'],
      ['tickler', 'Tickler · reconsider on a date'],
      ['someday', 'Someday / Maybe'],
      ['reference', 'Reference'],
    ];
    if (['active', 'paused'].includes(i.list)) options.unshift([i.list, stateNames[i.list]]);
    const form = `${inbox ? '<blockquote>' + esc(i.input) + '</blockquote>' + act('ws-clarify', 'Suggest a next action', '', 'link', i.id) + '<p>Is there an action? If you can finish in two minutes, do it now and choose Done.</p>' : ''}
 ${event ? '<input type="hidden" name="list" value="event">' : pick('Decision', 'list', options, i.list)}
 ${field(event ? 'Appointment' : 'Next action or title', 'title', i.title, 'required autofocus maxlength="300"')}
 ${!i.id && !p ? chooseDestination() : ''}${destination(p?.space || i.space || (i.id ? '' : scope))}
 <div data-for="ready done waiting agenda active paused event">
 ${field('Project outcome · optional', 'outcome', p?.name || outcome(i)?.name, 'maxlength="160" list="outcomes"')}
 <datalist id="outcomes">${data.projects
   .filter((x) => !x.closed)
   .map((x) => '<option value="' + esc(x.name) + '"></option>')
   .join('')}</datalist></div>
 ${field('Category · optional', 'category', i.category, 'maxlength="60" list="categories"')}
 <datalist id="categories">${[...new Set(data.items.map((i) => i.category).filter(Boolean))].map((c) => '<option value="' + esc(c) + '"></option>').join('')}</datalist>
 <div data-for="ready active paused">${pick(
   'Repeat after completion',
   'repeat',
   [
     ['', 'Never'],
     ['daily', 'Daily'],
     ['weekdays', 'Weekdays'],
     ['weekly', 'Weekly'],
     ['monthly', 'Monthly'],
   ],
   i.repeat,
 )}</div>
 <div data-for="waiting agenda">${field('Person or meeting', 'who', i.who, 'maxlength="120"')}</div>
 <div class="fields" data-for="ready waiting agenda tickler active paused event">${field(event ? 'Date' : 'Date or follow-up', 'date', i.date || (event ? calendarDay : ''), 'type="date"')}
 <div data-for="ready active paused event">${field('Start time', 'time', i.time, 'type="time"')}</div></div>
 <div class="fields" data-for="ready active paused event">${field('Minutes', 'minutes', i.minutes || (event ? 30 : 15), 'type="number" min="1" max="1440" required')}
 <div data-for="ready active paused">${pick('Context', 'context', D.contexts, i.context)}</div></div>
 <div class="fields" data-for="ready active paused">${pick('Energy needed', 'energy', D.energy, i.energy || 'Medium')}${pick(
   'Priority',
   'priority',
   [
     [3, 'High'],
     [2, 'Normal'],
     [1, 'Low'],
   ],
   i.priority || 2,
 )}</div>
 ${
   event && !i.id
     ? '<div class="fields">' +
       pick(
         'Repeat appointment',
         'pattern',
         [
           ['', 'Once'],
           ['daily', 'Daily'],
           ['weekdays', 'Weekdays'],
           ['weekly', 'Weekly'],
           ['monthly', 'Monthly'],
         ],
         '',
       ) +
       field('Total appointments', 'count', 4, 'type="number" min="2" max="52"') +
       '</div><small>Repeated appointments are saved individually. Edit or remove each occurrence separately.</small>'
     : ''
 }
 ${inbox ? '<div class="inline">' + act('suspend', 'Save for later', '', 'soft', i.id) + act('split', 'Split note', '', 'link', i.id) + (data.items.some((x) => x.id !== i.id && x.list === 'inbox' && D.sameFiling(x, i)) ? act('merge', 'Merge notes', '', 'link', i.id) : '') + act('discard', 'Discard', 'trash', 'link danger', i.id) + '</div>' : ''}`;
    modal(
      mode,
      event
        ? 'Appointment'
        : inbox
          ? 'Clarify this thought'
          : i.list === 'agenda'
            ? 'Agenda topic'
            : 'Next action',
      form,
      inbox ? 'Save decision' : 'Save',
      i.id,
    );
    if (inbox && i.draft) {
      const f = $('#editor');
      for (const key of D.draftFields) {
        if (f.elements[key] && Object.hasOwn(i.draft, key)) f.elements[key].value = i.draft[key];
      }
    }
    fields();
  }
  function fields() {
    const f = $('#editor');
    if (!f) return;
    if (f.elements.space && $('#newSpace')) {
      const show = f.elements.space.value === 'new';
      $('#newSpace').hidden = $('#newSpace').disabled = !show;
      f.elements.spaceName.required = show;
    }
    if (f.elements.list) {
      const list = f.elements.list.value;
      for (const group of f.querySelectorAll('[data-for]')) {
        group.hidden = !group.dataset.for.split(' ').includes(list);
        for (const el of group.querySelectorAll('input,select')) el.disabled = group.hidden;
      }
      f.elements.who.required = ['waiting', 'agenda'].includes(list);
      f.elements.date.required = ['event', 'tickler'].includes(list);
      f.elements.time.required = list === 'event';
    }
  }
  function context() {
    const s = data.settings;
    modal(
      'context',
      'Preferences',
      field('Your name', 'name', s.name, 'maxlength="60"') +
        '<div class="fields">' +
        pick('Current context', 'context', D.contexts, s.context) +
        pick('Energy available', 'energy', D.energy, s.energy) +
        '</div>' +
        field('Minutes available now', 'minutes', s.minutes, 'type="number" min="1" max="1440" required') +
        field('Minutes before appointments', 'buffer', s.buffer, 'type="number" min="0" max="120" required') +
        '<label class="check"><input type="checkbox" name="alerts" ' +
        (s.alerts ? 'checked' : '') +
        '>Remind me 10 minutes before scheduled items while signed in</label>' +
        (window.Notification && navigator.serviceWorker
          ? act('permission', 'Allow background tab notifications', '', 'link')
          : '') +
        (store.tenant !== 'personal'
          ? '<label class="check"><input name="teamAlerts" type="checkbox" ' +
            (s.teamAlerts ? 'checked' : '') +
            '>Notify me about incoming work while this team is open</label>'
          : '') +
        field('Daily check-in · while the app is open', 'daily', s.daily || '', 'type="time"') +
        '<small>Leave blank to turn off the daily prompt. No task details appear outside the app.</small>' +
        '<small>All scheduled commitments count, even when the current space hides them.</small>',
      'Save preferences',
    );
  }
  function destinationId(d, v) {
    return v.space === 'new' ? D.space(d, v.spaceName, v.color) : v.space || '';
  }
  async function commit(mutator, message, target, part = null) {
    if (saving) return;
    const sessionStore = store,
      active = part?.store || store,
      base = part?.data || data;
    if (part && !loadedLists().includes(part)) throw Error('Choose an available list.');
    saving = true;
    try {
      const copy = structuredClone(base);
      let next = mutator(copy) || copy;
      if (active.tenant !== 'personal' && next === copy) {
        const prior = new Set(base.items.map((i) => i.id));
        for (const i of next.items) {
          if (!prior.has(i.id)) {
            const target = next.spaces.find((s) => s.id === i.space);
            if (target?.[i.external || i.source ? 'imported' : 'manual'] === 'review')
              i.reviewVisibility = true;
          }
        }
      }
      next.revision = base.revision + 1;
      D.validate(next);
      try {
        await active.save(next);
      } catch (e) {
        if (!e.stale || store !== sessionStore || next !== copy) throw e;
        const proposal = await active.resolve(base, next, ({ title, field, saved, mine }) => {
          if (store !== sessionStore) return;
          const pick = prompt(
            'Both sessions edited ' +
              field +
              ' for “' +
              title +
              '”. Enter 1 or 2, or cancel to leave your draft open.\n\n1 · Saved — ' +
              (saved ?? '') +
              '\n2 · My draft — ' +
              (mine ?? ''),
          );
          return pick === '1' ? 'saved' : pick === '2' ? 'mine' : undefined;
        });
        if (store !== sessionStore) return;
        if (
          !proposal.changes.length ||
          !confirm(
            'The list changed in another session. Save the reconciled edits with the latest list?\n\n' +
              proposal.changes.slice(0, 6).join('\n') +
              (proposal.changes.length > 6 ? '\nAnd ' + (proposal.changes.length - 6) + ' more.' : ''),
          )
        )
          throw e;
        next = proposal.merged;
        await active.save(next, proposal.version);
      }
      if (sessionStore !== store) return;
      if (part) part.data = next;
      else data = next;
      if (sheet.open) close();
      if (
        scope &&
        (!space(scope) || (target === 'inbox' && data.items[0]?.space !== scope) || target === 'calendar')
      )
        scope = '';
      if (target) go(target);
      else render();
      if (message) flash(message);
      return true;
    } catch (e) {
      if (store === sessionStore) error(e);
    } finally {
      if (store === sessionStore) saving = false;
    }
  }
  function submit(f, button) {
    const v = Object.fromEntries(new FormData(f)),
      k = f.dataset.id,
      mode = f.dataset.mode;
    if (mode === 'support') return persistFile(f, k, false);
    if (mode === 'provenance')
      return commit((d) => {
        const i = d.items.find((x) => x.id === k);
        i.also = new FormData(f).getAll('additional').filter((x) => x !== i.space);
        i.hideSource = !!v.hideSource;
        i.detached = !!v.detached;
        i.history.push({
          action: i.detached ? 'Detached from source updates' : 'Updated source preferences',
          at: new Date().toISOString(),
        });
      }, 'Source preferences saved.');
    if (mode === 'series')
      return commit((d) => {
        D.changeSeries(d, k, v, otherSchedule());
      }, 'Series updated.');
    if (mode === 'consent') return authorise('allow', v.consentSpace);
    if (mode === 'split' || mode === 'merge') {
      const ids = mode === 'split' ? [k] : [k, ...new FormData(f).getAll('original')];
      const names =
        mode === 'split'
          ? v.titles
              .split(/\r?\n/)
              .map((x) => x.trim())
              .filter(Boolean)
          : [v.title];
      if (mode === 'merge' && ids.length < 2) throw Error('Choose another note first.');
      return commit(
        (d) => {
          D.regroup(d, ids, names);
        },
        'Originals saved in Reference.',
        'inbox',
      );
    }
    if (mode === 'correct')
      return commit((d) => {
        D.correctCompletion(d, k, v.date, v.time, v.reason);
      }, 'Finish time corrected.');
    if (mode === 'tally') {
      const draft = D.tally(data, item(k), v);
      return modal(
        'draft',
        'Review non-billable Tally draft',
        '<p>Send only after checking the Tally workspace and details. This draft has not been submitted.</p><label>Tool and arguments<textarea name="draft" rows="10" readonly>' +
          esc(JSON.stringify(draft, null, 2)) +
          '</textarea></label>' +
          act('copyDraft', 'Copy draft', '', 'soft'),
        '',
      );
    }
    if (mode === 'command')
      return commit((d) => {
        D.change(d, k, f.querySelector('[type=submit]').dataset.command);
      }, 'Action confirmed.');
    if (mode.startsWith('source-')) return sources.submit(mode.slice(7), v, f);
    if (mode.startsWith('ws-')) return workspace.submit(mode, v, k, f);
    switch (mode) {
      case 'deleteAccount': {
        if (v.confirmDelete !== 'DELETE') throw Error('Type DELETE to confirm.');
        const session = auth;
        if (saving) return;
        saving = true;
        return session
          .manage({ action: 'deleteAccount', email: store.label.toLowerCase(), code: v.confirmDelete })
          .then((reply) => {
            if (session === auth && reply.deleted)
              signOut('Your account and private lists have been deleted.');
          })
          .finally(() => {
            if (session === auth) saving = false;
          });
      }
      case 'sweep': {
        const count = Number(k),
          current = store;
        return commit(
          (d) => {
            const lines = v.thoughts
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (lines.length) {
              const space = destinationId(d, v);
              for (const text of lines.reverse()) D.capture(d, text, space);
            }
            d.sweep = count + 1;
          },
          count === 3 ? 'Sweep complete. Review your Inbox.' : 'Pass saved.',
          count === 3 ? 'inbox' : '',
        ).then(() => {
          if (count < 3 && current === store && data.sweep === count + 1 && !sheet.open) sweep();
        });
      }
      case 'horizons':
        return commit((d) => {
          d.horizons = D.horizons.map((_, n) => v['h' + n].trim());
        }, 'Horizons saved.');
      case 'plan':
        return commit((d) => {
          const p = d.projects.find((p) => p.id === k);
          for (const key of D.planFields) p[key] = v[key].trim();
          if (v.next.trim()) {
            if (p.closed) throw Error('Reopen the project to add a next action.');
            const i = D.capture(d, v.next, p.space);
            D.decide(d, i.id, { list: 'ready', title: i.title, space: p.space, outcome: p.name });
          }
        }, 'Project plan saved.');
      case 'create':
      case 'rename':
      case 'invite':
      case 'join':
        return manage(mode, v);
      case 'capture':
        return commit(
          (d) => {
            const note = D.capture(d, v.title, destinationId(d, v));
            if (k === 'Email') note.source = k;
          },
          'Saved to your private Inbox.',
          'inbox',
          writePart(v.captureTenant),
        );
      case 'space':
        return commit((d) => {
          const id = D.space(d, v.spaceName, v.color, k || undefined);
          Object.assign(
            d.spaces.find((s) => s.id === id),
            { manual: v.manual || 'private', imported: v.imported || 'private', timesheets: !!v.timesheets },
          );
        }, 'Space saved.');
      case 'project':
        return commit(
          (d) => {
            D.project(d, v.outcome, destinationId(d, v));
          },
          'Project saved.',
          null,
          writePart(v.captureTenant),
        );
      case 'context':
        return commit((d) => {
          d.settings = { ...v, name: v.name.trim(), minutes: Number(v.minutes), buffer: Number(v.buffer) };
        }, 'Preferences saved.');
      case 'edit':
      case 'event':
      case 'projectAction':
        return commit(
          (d) => {
            v.space = destinationId(d, v);
            const key = k || D.capture(d, v.title, v.space).id;
            const changed = D.decide(d, key, v);
            const appointments = D.appointments(d, changed, v.pattern, Number(v.count));
            const schedule = {
              ...d,
              items: [...d.items, ...otherSchedule(k ? store.tenant : v.captureTenant)],
            };
            const conflicts = appointments.flatMap((i) => D.overlaps(schedule, i));
            if (conflicts.length)
              throw Error('Time overlaps with ' + conflicts[0].title + '. Choose another time.');
          },
          'Saved.',
          '',
          k ? null : writePart(v.captureTenant),
        );
      case 'checklistImport': {
        if (store.tenant !== 'personal') throw Error('Switch to Personal to import a checklist.');
        const selection = new FormData(f).getAll('selected').map(Number);
        if (!selection.length) throw Error('Select the items to import first.');
        return commit(
          (d) => {
            const space = destinationId(d, v);
            for (const index of selection.reverse()) {
              const title = pendingImport.tasks[index];
              if (title) D.capture(d, title, space).source = 'Markdown';
            }
          },
          'Selected tasks saved privately. The file is unchanged.',
          'inbox',
        );
      }
      case 'restore':
        return commit(() => pendingImport, 'Backup restored.', 'today');
      case 'goImport': {
        const selection = new FormData(f).getAll('goSelection').map(Number);
        if (!selection.length) return error(Error('Choose at least one item.'));
        return commit(
          (d) => {
            const target = destinationId(d, v);
            for (const index of selection) {
              const task = pendingImport.items[index];
              if (!task || d.items.some((i) => i.external === 'go:' + task.key)) continue;
              const i = D.capture(d, task.title, target);
              i.external = 'go:' + task.key;
              i.source = 'Go · ' + pendingImport.workspace;
            }
          },
          'Selected tasks saved privately. Go is unchanged.',
          'inbox',
        );
      }
      case 'calendarImport':
        return commit(
          (d) => {
            const target = destinationId(d, v);
            for (const a of pendingImport) {
              if (d.items.some((i) => i.external === a.external)) continue;
              const i = D.capture(d, a.title, target);
              D.decide(d, i.id, { ...a, list: 'event', space: target });
              i.external = a.external;
            }
          },
          'Calendar imported. Existing events were skipped.',
          'calendar',
        );
    }
  }
  function wipe() {
    lastTeamUpdate = '';
    supportSequence++;
    audioNotes.clear();
    sources.clear();
    sources.resetSync();
    workspace.clear();
    data = null;
    store = null;
    tenants = [];
    scope = query = filter = '';
    calendarDay = today();
    otherLists = null;
    returnList = 'personal';
    calendarView = 'agenda';
    clearTimeout(timer);
    notice.textContent = '';
    if (sheet.open) close();
    sheet.replaceChildren();
    pendingImport = null;
    document.title = 'Takkie';
    main.className = 'signed-out';
    main.replaceChildren();
  }
  function signOut(hint = '') {
    pendingConsent = null;
    prompted = '';
    generation++;
    auth?.stop();
    auth = null;
    saving = false;
    queuedText = '';
    wipe();
    showLogin('email', hint);
  }
  function googleOption(area) {
    // Do not await network or SDK startup inside the button's click handler.
    LoopsAuth.prepareSocial()
      .then((ready) => {
        if (!area.isConnected) return;
        if (!ready) {
          area.remove();
          return;
        }
        area.innerHTML =
          act(
            'social',
            `<svg aria-hidden="true" viewBox="0 0 18 18">
        <path fill="#4285F4" d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.909c1.702-1.567 2.683-3.875 2.683-6.615Z"/>
        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.957-2.18l-2.909-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A9 9 0 0 0 9 18Z"/>
        <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A9 9 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"/>
        <path fill="#EA4335" d="M9 3.58c1.321 0 2.507.454 3.44 1.345l2.581-2.582C13.463.892 11.426 0 9 0A9 9 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"/>
      </svg>Continue with Google`,
            '',
            'google',
            'google.com',
          ) + '<span>or use email</span>';
        area.querySelector('button').disabled = saving;
      })
      .catch(() => {
        if (area.isConnected)
          area.textContent = 'Google sign-in couldn’t load. Reload to retry or use email.';
      });
  }
  function showLogin(mode = 'email', hint = '') {
    const title = {
      email: 'Sign in',
      signup: 'Create account',
      reset: 'Reset password',
      verify: 'Resend verification',
    }[mode];
    const creating = mode === 'signup';
    const description = {
      email: 'Sign in to open your private lists and organisations.',
      signup: 'Use at least 15 characters. We’ll email a verification link.',
      reset: 'Enter your account email to request a password reset link.',
      verify: 'Enter your email and password to request a new verification link.',
    }[mode];
    main.className = 'signed-out';
    main.innerHTML = `<main class="gate">
    <div class="welcome"><div class="brand">${icon('logo')}Takkie</div><div class="welcome-copy">Clear your head.<br>Make room for<br>the good stuff.</div>${walk}</div>
    <form id="signin" data-mode="${mode}">
     <h1>${title}</h1><p>${description}</p>
     <p role="status" id="authNotice">${esc(hint)}</p>
     ${!LoopsAuth.native && (creating || mode === 'email') ? '<div id="social" aria-live="polite"></div>' : ''}
     ${field('Email', 'email', '', 'type="email" autocomplete="username" required maxlength="254"')}
     ${mode === 'reset' ? '' : field('Password', 'password', '', creating ? 'required type="password" minlength="15" maxlength="128" autocomplete="new-password"' : 'required type="password" autocomplete="current-password"')}
     ${creating ? field('Confirm password', 'confirm', '', 'required type="password" autocomplete="new-password"') : ''}
     ${creating ? '<label class="check"><input type="checkbox" name="acceptTerms" required>I agree to the pilot terms and have read the privacy notice.</label>' : ''}
     <button type="submit" class="primary">${title}${icon('arrow')}</button>
     <div class="login-links">${mode === 'email' ? act('authMode', 'Create account', '', 'link', 'signup') + act('authMode', 'Reset password', '', 'link', 'reset') + act('authMode', 'Resend verification', '', 'link', 'verify') : act('authMode', 'Back to sign in', '', 'link', 'email')}</div>
     <small>Free for a limited time. Signing up means accepting the <a href="./terms.html" ${LoopsAuth.native ? '' : 'target="_blank" rel="noopener"'} >terms</a>. See <a href="./privacy.html" ${LoopsAuth.native ? '' : 'target="_blank" rel="noopener"'} >privacy</a> and <a href="./delete-account.html" ${LoopsAuth.native ? '' : 'target="_blank" rel="noopener"'} >account deletion</a>.</small>
     ${hosted ? '<a class="link" href="/about.html">About and help</a>' : ''}
     <small>${icon('lock')}${LoopsAuth.local ? 'Local server · Firebase test accounts' : 'Your email must be verified to open your lists.'}</small>
    </form></main>`;
    const area = $('#social');
    if (area) googleOption(area);
  }
  function switchList(id, where = page) {
    return openTenant(id, where, {
      calendarDay,
      calendarView,
      previous: otherLists ? returnList : store.tenant,
    });
  }
  async function openTenant(id, where = 'today', restore = {}) {
    const instance = ++generation;
    saving = true;
    wipe();
    main.innerHTML = '<p role="status">Opening your private list…</p>';
    try {
      const current = await auth.memberships();
      if (instance !== generation) return;
      const aggregate = id === 'all' && current.tenants.length > 1;
      const base = id === 'all' ? 'personal' : id;
      if (!current.tenants.some((t) => t.id === base))
        throw Error('This organisation is no longer available.');
      const next = auth.list(base);
      const [loaded, others] = await Promise.all([
        next.load(),
        aggregate ? loadOtherLists(auth, current.tenants, instance) : null,
      ]);
      if (instance !== generation) return;
      store = next;
      tenants = current.tenants;
      data = loaded;
      otherLists = others;
      if (aggregate && tenants.some((t) => t.id === restore.previous)) returnList = restore.previous;
      if (restore.spaceID && space(restore.spaceID)) scope = restore.spaceID;
      if (restore.calendarView) calendarView = restore.calendarView;
      main.className = '';
      go(where, restore.calendarDay);
      if (pendingConsent) {
        await consentPanel();
        return;
      }
      if (queuedText) {
        capture(queuedText);
        queuedText = '';
      }
    } catch (e) {
      if (instance === generation)
        signOut('Could not open this list. Check your connection and sign in again.');
    } finally {
      if (instance === generation) {
        saving = false;
        if (store && !sheet.open) void sources.sync(true);
      }
    }
  }
  async function signIn(form, provider) {
    if (saving || auth) return;
    const instance = ++generation;
    const method = form.dataset.mode;
    const v = Object.fromEntries(new FormData(form));
    saving = true;
    const status = $('#authNotice');
    status.textContent = 'Connecting…';
    form.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      if (method === 'signup' && !v.acceptTerms) throw Error('Read and accept the pilot terms to register.');
      if (!provider && method === 'signup' && v.password !== v.confirm)
        throw Error('The passwords do not match.');
      const user = provider
        ? await LoopsAuth.social(provider)
        : await LoopsAuth.login(method, v.email.trim(), v.password);
      if (instance !== generation) return;
      if (user.message) return showLogin('email', user.message);
      lastActive = Date.now();
      deadline = lastActive + 55 * 60000;
      auth = ListStore.session(user, () => signOut('Your access changed. Sign in again.'));
      await openTenant(
        pendingConsent || location.hash === '#delete-account' ? 'personal' : 'all',
        location.hash === '#delete-account' ? 'settings' : 'today',
      );
    } catch (e) {
      if (instance !== generation) return;
      status.textContent = e.message;
      form.querySelectorAll('button').forEach((b) => (b.disabled = false));
      form.querySelectorAll('[type=password]').forEach((p) => (p.value = ''));
    } finally {
      if (instance === generation) saving = false;
    }
  }
  let pendingConsent = null;
  if ((hosted || location.origin === 'http://127.0.0.1:4173') && location.hash.startsWith('#authorize=')) {
    const encoded = location.hash.slice(11);
    history.replaceState(null, '', location.pathname);
    try {
      if (encoded.length < 8192) {
        const raw = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
        pendingConsent = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (x) => x.charCodeAt(0))));
      }
    } catch {
      pendingConsent = null;
    }
  }
  async function consentPanel() {
    const current = store;
    const out = await current.consent(
      pendingConsent ? { action: 'preview', request: pendingConsent } : undefined,
    );
    if (current !== store) return;
    if (!pendingConsent) {
      const rows = out.permissions
        .map(
          (p) =>
            '<section class="provider"><strong>' +
            esc(p.client) +
            '</strong><small>' +
            esc(p.space === 'unfiled' ? 'Unfiled' : space(p.space)?.name || 'Space unavailable') +
            ' · ' +
            esc(p.scope) +
            ' · until ' +
            stamp(p.until * 1000) +
            '</small>' +
            act('revokeMcp', 'Revoke access', '', 'danger link', p.id) +
            '</section>',
        )
        .join('');
      return modal(
        'sessions',
        'Connected assistants',
        '<p>Use this address with a registered MCP client.</p><code>' +
          esc(out.endpoint) +
          '</code>' +
          (rows || '<p>No active authorisations in this list.</p>'),
        '',
      );
    }
    const name = tenants.find((t) => t.id === current.tenant).name;
    const write = out.scope === 'tasks.read tasks.write';
    modal(
      'consent',
      'Connect an assistant?',
      '<p><strong>' +
        esc(out.client) +
        '</strong> requests ' +
        (write ? 'permission to read, capture, clarify and update progress' : 'read-only access') +
        ' in one private space for up to 15 minutes.</p>' +
        '<p>This includes task titles, dates, projects and progress. The client may retain information it reads. You can revoke access in Settings.</p>' +
        pick(
          'List',
          'consentTenant',
          tenants.map((t) => [t.id, t.name]),
          current.tenant,
        ) +
        pick(
          'Space in ' + esc(name),
          'consentSpace',
          [['', 'Choose a space'], ['unfiled', 'Unfiled only'], ...data.spaces.map((s) => [s.id, s.name])],
          '',
        ) +
        '<small>Return address · ' +
        esc(out.redirect) +
        '</small><div class="inline">' +
        act('denyMcp', 'Deny access', '', 'danger link') +
        '</div>',
      write ? 'Allow reading and changes' : 'Allow read only',
    );
    $('#editor [name=consentSpace]').required = true;
  }
  async function authorise(action, spaceID = '') {
    if (saving || !pendingConsent) return;
    const current = store,
      request = pendingConsent;
    saving = true;
    try {
      const out = await current.consent({ action, space: spaceID, request });
      if (current !== store || request !== pendingConsent) return;
      const url = new URL(out.redirect);
      const expected = new URL(request.Redirect);
      if (
        url.origin !== expected.origin ||
        url.pathname !== expected.pathname ||
        url.searchParams.get('state') !== request.State
      )
        throw Error('Unexpected authorisation response.');
      pendingConsent = null;
      close();
      location.replace(url.href);
    } finally {
      if (current === store) saving = false;
    }
  }
  function orgPanel() {
    const t = tenants.find((t) => t.id === store.tenant);
    const memberRows = tenants
      .map((m) => {
        const current = m.id === selection();
        const name = tenantName(m);
        return (
          '<li' +
          (current ? ' aria-current="true"' : '') +
          '><div class="grow"><strong>' +
          esc(m.name) +
          '</strong><small>' +
          esc(m.role) +
          (m.id === 'personal' ? '' : ' · ' + esc(m.id.slice(0, 6))) +
          (m.offer ? ' · Ownership offered' : '') +
          '</small></div>' +
          (current
            ? '<span class="badge">Current</span>'
            : act('switchList', 'Switch', '', '', m.id, 'Switch to ' + name)) +
          '</li>'
        );
      })
      .join('');
    const owner =
      t.role === 'owner'
        ? act('invite', 'Invite member', 'plus') +
          act('members', 'Manage members', 'teams') +
          act('rename', 'Rename organisation')
        : t.role === 'coordinator'
          ? act('invite', 'Invite member', 'plus') +
            act('members', 'Manage invitations', 'teams') +
            act('leave', 'Leave organisation', '', 'danger link')
          : t.role === 'member'
            ? act('leave', 'Leave organisation', '', 'danger link')
            : '';
    return card(
      'Organisations',
      `<p>Your list in each organisation is private to you.</p><ul class="membership-list" aria-label="Your organisations">${memberRows}</ul>
      ${tenants.length > 1 && !otherLists ? act('switchList', 'View all organisations', 'today', 'link', 'all') : ''}
      ${otherLists ? '<p>Viewing all organisations. Switch to one to manage its members and settings.</p>' : t.id === 'personal' ? '' : '<p><b>' + esc(t.name) + ' · ' + esc(t.role) + '</b></p>'}${t.offer ? '<p>You have been offered ownership. This includes managing memberships, shared spaces and AI settings. Existing invitation codes will expire if you accept.</p><div class="inline">' + act('acceptOwner', 'Accept ownership') + act('declineOwner', 'Decline offer') + '</div>' : ''}${t.id === 'personal' ? '' : '<small>Organisation ID · ' + esc(t.id) + '</small>'}<div class="inline bottom-action">${owner}${act('create', 'Create organisation', 'teams')}${act('join', 'Join with code')}</div>`,
    );
  }
  async function manage(action, values = {}) {
    if (saving) return;
    const current = store;
    saving = true;
    try {
      const result = await auth.manage({ action, tenant: current.tenant, ...values });
      if (current !== store) return;
      if (action === 'invite')
        return modal(
          'code',
          'Invitation created',
          '<p>Share this one-time code privately with ' +
            esc(values.email) +
            '. It expires in 24 hours.</p>' +
            field('Invitation code', 'inviteCode', result.code, 'readonly autofocus'),
          '',
        );
      if (action === 'members')
        return modal(
          'roster',
          'Organisation members',
          result.members
            .map(
              (m) =>
                '<div class="between stat"><span>' +
                esc(m.email) +
                '</span>' +
                (!result.owner
                  ? esc(m.role)
                  : m.role === 'owner'
                    ? 'Owner'
                    : '<div class="inline">' +
                      (result.successor === m.id
                        ? act('cancelOwner', 'Withdraw offer')
                        : result.successor
                          ? ''
                          : act('offerOwner', 'Offer ownership', '', '', m.id)) +
                      (m.role === 'coordinator'
                        ? act('demote', 'Remove coordinator role', '', '', m.id)
                        : act('promote', 'Make coordinator', '', '', m.id)) +
                      act('remove', 'Remove', '', '', m.id) +
                      '</div>') +
                '</div>',
            )
            .join('') +
            (result.invitations?.length
              ? '<h3>Pending invitations</h3>' +
                result.invitations
                  .map(
                    (invite) =>
                      '<div class="between stat"><span>' +
                      esc(invite.email) +
                      '<small>Until ' +
                      esc(stamp(invite.until * 1000)) +
                      '</small></span>' +
                      act('cancelInvite', 'Withdraw invitation', '', '', invite.id) +
                      '</div>',
                  )
                  .join('')
              : ''),
          '',
        );
      await openTenant(result.id, 'settings');
    } catch (e) {
      if (current === store) error(e);
    } finally {
      if (current === store) saving = false;
    }
  }
  function checkExpiry() {
    if (auth && (Date.now() > deadline || Date.now() - lastActive >= 15 * 60000))
      signOut('Your session expired. Sign in again.');
  }
  let checking = false;
  async function recheck() {
    checkExpiry();
    if (!store || checking || document.hidden) return;
    checking = true;
    const current = store;
    try {
      const currentUser = await auth.memberships();
      if (current !== store) return;
      const incoming = currentUser.tenants;
      if (!incoming.some((t) => t.id === current.tenant))
        return signOut('Your access changed. Sign in again.');
      const changed =
        tenants.length !== incoming.length ||
        tenants.some(
          (t) =>
            !incoming.some(
              (n) => n.id === t.id && n.name === t.name && n.role === t.role && n.offer === t.offer,
            ),
        );
      if (changed) {
        if (otherLists) {
          // Drop the old projections before reloading, including open editors on revoked lists.
          return switchList('all');
        }
        const previous = tenants.find((t) => t.id === current.tenant);
        const fresh = incoming.find((t) => t.id === current.tenant);
        if ((previous.role !== fresh.role || previous.offer !== fresh.offer) && sheet.open) close();
        tenants = incoming;
        if (page === 'settings' || page === 'calendar') render();
        else $('select[name=tenant]').innerHTML = tenantOptions();
      }
      if (!sheet.open) refreshBoards();
    } catch {
      if (current === store) signOut('Unable to verify your access. Please sign in again.');
    } finally {
      checking = false;
    }
  }
  function dictate() {
    if (voice) {
      voice.stop();
      return;
    }
    modalVoiceConsent();
  }
  function modalVoiceConsent(commandMode = false) {
    if (!confirm('Your browser may send speech to its recognition provider. Start dictation?')) return;
    const field = $('textarea[name=title]');
    const recorder = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    recorder.lang = navigator.language;
    voice = recorder;
    recorder.onresult = (e) => {
      if (voice !== recorder || !field.isConnected || !data) return;
      const text = e.results[0][0].transcript.trim().slice(0, 300);
      if (!commandMode) {
        field.value = (field.value + ' ' + text).trim().slice(0, 300);
        return;
      }
      if (!text) return;
      const suggestion = D.command(data, scope, text);
      if (suggestion.capture || field.value.trim()) {
        field.value = (field.value + ' ' + (field.value.trim() ? text : suggestion.capture))
          .trim()
          .slice(0, 300);
        flash('Review this private draft before saving.');
        return;
      }
      const chosen = item(suggestion.id);
      modal(
        'command',
        'Confirm voice command',
        '<blockquote>' +
          esc(text) +
          '</blockquote><h3>' +
          esc(chosen.title) +
          '</h3><small>' +
          spaceTag(chosen.space) +
          ' · ' +
          stateNames[chosen.list] +
          '</small>',
        suggestion.action,
        chosen.id,
      );
      sheet.querySelector('[type=submit]').dataset.command = suggestion.action;
    };
    recorder.onerror = () => {
      if (voice === recorder && sheet.open) error(Error('Dictation stopped. You can still type your note.'));
    };
    recorder.onend = () => {
      if (voice === recorder) voice = null;
    };
    recorder.start();
  }
  async function click(b) {
    if (b.dataset.action === 'logout') return signOut();
    if (!saving && !data && b.dataset.action === 'social') return signIn($('#signin'), b.dataset.id);
    if (!saving && !data && b.dataset.action === 'authMode') return showLogin(b.dataset.id);
    if (saving || !data) return;
    const action = b.dataset.action,
      k = b.dataset.id,
      i = item(k);
    if (action.startsWith('source-')) return sources.click(action.slice(7), k);
    if (action.startsWith('ws-')) return workspace.click(action, k, b);
    switch (action) {
      case 'deleteAccount': {
        const teams = tenants.filter((t) => t.role === 'owner');
        return modal(
          'deleteAccount',
          'Permanently delete your account?',
          '<p>This deletes your sign-in, private lists, attachments, recordings, connections, personal AI keys, assistant access and team memberships. Export any lists you need first.</p>' +
            (teams.length
              ? '<p>You own ' +
                esc(teams.map((t) => t.name).join(', ')) +
                '. Teams with only you are deleted. Transfer ownership of any team with other members before continuing.</p>'
              : '') +
            '<p>Other people’s saved copies and records at external providers are separate. Sign in again first if you signed in more than five minutes ago.</p>' +
            field(
              'Type DELETE to confirm',
              'confirmDelete',
              '',
              'required autocomplete="off" pattern="DELETE"',
            ),
          'Permanently delete account',
        );
      }
      case 'endSessions': {
        const session = auth;
        if (
          !confirm(
            'End all your sessions on this service, including paired assistants? Unsaved changes on other devices may be lost.',
          )
        )
          return;
        await session.manage({ action: 'endSessions' });
        if (session === auth) signOut('Signed out on all devices. Sign in again to continue.');
        return;
      }
      case 'resetAccount': {
        const session = auth;
        if (!confirm('Request a reset link for ' + store.label + '?')) return;
        const result = await LoopsAuth.login('reset', store.label);
        if (session === auth) flash(result.message);
        return;
      }
      case 'manageMemberships': {
        go('settings');
        const heading = $('.membership-list')?.closest('.card')?.querySelector('h2');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
          if (heading.getBoundingClientRect().top > innerHeight / 2)
            heading.scrollIntoView?.({ block: 'start' });
        }
        return;
      }
      case 'page':
        return go(k);
      case 'scope':
        return chooseSpace(k);
      case 'switchList':
        return switchList(k, 'settings');
      case 'otherTeam': {
        const expected = generation + 1;
        await switchList(k);
        if (expected === generation && store?.tenant === k) return workspace.click('ws-team', '');
        return;
      }
      case 'otherProject': {
        const [org, id] = k.split(':');
        const expected = generation + 1;
        await switchList(org, 'projects');
        if (expected !== generation || store?.tenant !== org) return;
        const current = data.projects.find((p) => p.id === id);
        if (current) return projectPlan(current);
        return flash('This project is no longer available.');
      }
      case 'otherDetail':
      case 'otherItem': {
        const [operation, org, id] = (action === 'otherDetail' ? 'detail:' + k : k).split(':');
        const part = loadedLists().find((p) => p.tenant.id === org);
        if (!part?.data.items.some((x) => x.id === id)) return;
        if (operation === 'detail' || operation === 'edit') {
          const expected = generation + 1;
          await switchList(org);
          if (expected !== generation || store?.tenant !== org) return;
          const current = item(id);
          if (!current) return flash('This item is no longer in the list.');
          return operation === 'detail' ? detail(current) : edit(current);
        }
        if (['Start', 'Pause', 'Resume', 'Complete', 'Restore', 'Reopen', 'Revisit'].includes(operation))
          return commit(
            (d) => {
              D.change(d, id, operation);
            },
            'List updated.',
            null,
            part,
          );
        return;
      }
      case 'capture':
        return capture();
      case 'close':
        return close();
      case 'context':
        return context();
      case 'create':
        return modal(
          'create',
          'Create organisation',
          field('Organisation name', 'name', '', 'required maxlength="100" autofocus'),
          'Create',
        );
      case 'invite':
        return modal(
          'invite',
          'Invite a member',
          field('Member email', 'email', '', 'type="email" required maxlength="254" autofocus'),
          'Create invitation',
        );
      case 'join':
        return modal(
          'join',
          'Join organisation',
          field('Invitation code', 'code', '', 'required autocomplete="off" autofocus'),
          'Join',
        );
      case 'members':
        return manage('members');
      case 'rename':
        return modal(
          'rename',
          'Rename organisation',
          field(
            'Organisation name',
            'name',
            tenants.find((t) => t.id === store.tenant).name,
            'required maxlength="100" autofocus',
          ),
          'Save name',
        );
      case 'promote':
      case 'demote':
        if (
          confirm(
            action === 'promote'
              ? 'Allow this person to manage invitations and view the roster? They cannot change roles, manage AI or see private work.'
              : 'Withdraw coordinator access? Existing invitations will remain valid.',
          )
        )
          return manage(action, { member: k });
        return;
      case 'cancelInvite':
        if (confirm('Invalidate this invitation code?')) return manage(action, { code: k });
        return;
      case 'offerOwner':
        if (
          confirm(
            'Offer ownership to ' +
              b.closest('.stat').querySelector('span').textContent +
              '? Once accepted you become a member and lose administrator permissions.',
          )
        )
          return manage(action, { member: k });
        return;
      case 'cancelOwner':
      case 'declineOwner':
        return manage(action);
      case 'acceptOwner':
        if (confirm('Take over management of this organisation and invalidate pending invitations?'))
          return manage(action);
        return;
      case 'leave':
        if (
          confirm(
            'Leave this organisation? Export your private list first. Your private list, files, connection grants and posts in this team will be deleted, even if you rejoin.',
          )
        )
          return manage(action);
        return;
      case 'remove':
        if (
          confirm(
            'Remove this member and permanently delete their private list, files, connection grants and posts in this organisation?',
          )
        )
          return manage('remove', { member: k });
        return;
      case 'suspend': {
        const form = $('#editor');
        const values = Object.fromEntries(
          D.draftFields.filter((key) => form.elements[key]).map((key) => [key, form.elements[key].value]),
        );
        return commit((d) => {
          D.suspend(d, k, values);
        }, 'Draft saved. Clarify to continue.');
      }
      case 'split':
        return modal(
          'split',
          'Split note',
          '<blockquote>' +
            esc(i.input) +
            '</blockquote><label>One new Inbox title per line<textarea name="titles" required autofocus rows="5" maxlength="3612"></textarea></label><small>Use 2 to 12 titles. Keep the original in Reference.</small>',
          'Split into notes',
          k,
        );
      case 'merge': {
        const choices = data.items.filter((x) => x.id !== k && x.list === 'inbox' && D.sameFiling(i, x));
        return modal(
          'merge',
          'Merge notes',
          '<blockquote>' +
            esc(i.input) +
            '</blockquote><p>Choose up to 11 others from the same space. Originals stay in Reference.</p>' +
            choices
              .map(
                (x) =>
                  '<label class="check"><input type="checkbox" name="original" value="' +
                  esc(x.id) +
                  '">' +
                  esc(x.title) +
                  '</label>',
              )
              .join('') +
            field('Combined title', 'title', '', 'required maxlength="300"'),
          'Merge into one',
          k,
        );
      }
      case 'correct': {
        const done = new Date(i.completed);
        return modal(
          'correct',
          'Correct finish time',
          '<p>The previous timestamp and your reason will stay in History. Repeating actions and Tally entries stay unchanged.</p>' +
            field('Date', 'date', D.day(done), 'type="date" required') +
            field('Time', 'time', done.toTimeString().slice(0, 5), 'type="time" required') +
            field('Reason', 'reason', '', 'required maxlength="160"'),
          'Correct time',
          k,
        );
      }
      case 'edit':
        return edit(i);
      case 'detail':
        return detail(i);
      case 'mcpSessions':
        return consentPanel();
      case 'denyMcp':
        return authorise('deny');
      case 'revokeMcp': {
        const current = store;
        await current.consent({ action: 'revoke', id: k });
        if (store === current) return consentPanel();
        return;
      }
      case 'tally':
        return modal(
          'tally',
          'Prepare a Tally draft',
          field('Description', 'description', i.title, 'required maxlength="300"') +
            field('Work date', 'date', D.day(new Date(i.completed)), 'type="date" required') +
            field('Actual minutes', 'duration', '', 'type="number" required min="1" max="1440"') +
            field('Currency', 'currency', 'NZD', 'required pattern="[A-Z]{3}"') +
            field('Tally project ID · optional', 'projectId', '', 'maxlength="36"') +
            '<small>Non-billable draft only. No timer or estimate is used.</small>',
          'Preview draft',
          k,
        );
      case 'copyDraft':
        await navigator.clipboard.writeText($('#editor [name=draft]').value);
        return flash('Draft copied. Nothing has been submitted.');
      case 'keepPrivate':
        return commit((d) => {
          delete d.items.find((i) => i.id === k).reviewVisibility;
        }, 'Kept private.');
      case 'permission': {
        const access = await Notification.requestPermission();
        return flash(
          access === 'granted'
            ? 'Background tab alerts allowed. Save your preferences.'
            : 'Background tab alerts unavailable.',
        );
      }
      case 'saveFileAs':
        return;
      case 'support':
        return support(i);
      case 'removeFile':
        if (confirm('Remove this private support file?')) return persistFile($('#editor'), k, true);
        return;
      case 'provenance':
        return modal(
          'provenance',
          'Source and space links',
          '<p>' +
            esc(i.source || 'Imported record') +
            '</p><p>Primary space · ' +
            esc(space(i.space)?.name || 'Unfiled') +
            '</p><label class="check"><input type="checkbox" name="hideSource" ' +
            (i.hideSource ? 'checked' : '') +
            '>Hide source label on my lists</label>' +
            '<label class="check"><input type="checkbox" name="detached" ' +
            (i.detached ? 'checked' : '') +
            '>Ignore future changes to this record</label><small>A private identifier stays on this item to prevent repeat imports. These choices do not change the external record.</small>' +
            '<h3>Additional private spaces</h3>' +
            data.spaces
              .filter((s) => s.id !== i.space)
              .map(
                (s) =>
                  '<label class="check"><input type="checkbox" name="additional" value="' +
                  esc(s.id) +
                  '" ' +
                  (i.also?.includes(s.id) ? 'checked' : '') +
                  '>' +
                  esc(s.name) +
                  '</label>',
              )
              .join(''),
          'Save preferences',
          i.id,
        );
      case 'series':
        return modal(
          'series',
          'Edit appointment series',
          pick(
            'Apply to',
            'range',
            [
              ['future', 'This and later appointments'],
              ['all', 'All appointments'],
            ],
            'future',
          ) +
            pick(
              'Change',
              'change',
              [
                ['update', 'Update time and length'],
                ['cancel', 'Move to Trash'],
              ],
              'update',
            ) +
            field('Start time', 'time', i.time, 'required type="time"') +
            field('Minutes', 'minutes', i.minutes, 'required type="number" min="1" max="1440"') +
            '<p>Any conflict stops the entire update. Individual titles and dates are preserved.</p>',
          'Apply to series',
          k,
        );
      case 'memo':
        return audioNotes.open(i);
      case 'recordNote':
        return audioNotes.start();
      case 'stopNote':
        return audioNotes.stop();
      case 'saveNote':
        return audioNotes.save(false);
      case 'eraseNote':
        return audioNotes.save(true);
      case 'command':
        if (voice) return voice.stop();
        return modalVoiceConsent(true);
      case 'dictate':
        return dictate();
      case 'event':
        if (page !== 'calendar') calendarDay = today();
        return edit({}, 'event');
      case 'short':
        filter = !filter;
        return render();
      case 'agenda':
        edit({ list: 'agenda' }, 'edit');
        return;
      case 'sweep':
        return sweep();
      case 'horizons':
        return modal(
          'horizons',
          'Horizons of focus',
          D.horizons.map((label, n) => longField(label, 'h' + n, data.horizons?.[n])).join(''),
          'Save horizons',
        );
      case 'plan':
        return projectPlan(data.projects.find((p) => p.id === k));
      case 'combine':
        return switchList(otherLists ? returnList : 'all');
      case 'checkIn':
        close();
        return go(k);
      case 'calendarMode':
        calendarView = k;
        render();
        $('.modes [aria-pressed=true]').focus({ preventScroll: true });
        return;
      case 'selectDay':
        calendarDay = k;
        calendarView = 'day';
        return render();
      case 'now':
        calendarDay = today();
        return render();
      case 'prevDay':
      case 'nextDay': {
        calendarDay = D.shift(
          calendarDay,
          (action === 'prevDay' ? -1 : 1) * (calendarView === 'week' ? 7 : 1),
          calendarView === 'month',
        );
        return render();
      }
      case 'space':
        return modal(
          'space',
          k ? 'Edit space' : 'New space',
          newSpaceInputs(space(k)) + visibilityFields(space(k)),
          'Save space',
          k,
        );
      case 'project':
        return modal(
          'project',
          'New project',
          chooseDestination() +
            field('What would done look like?', 'outcome', '', 'required autofocus maxlength="160"') +
            destination(scope),
          'Save project',
        );
      case 'projectAction':
        return edit(
          {},
          action,
          data.projects.find((p) => p.id === k),
        );
      case 'toggleProject':
        return commit((d) => {
          const p = d.projects.find((p) => p.id === k);
          if (
            !p.closed &&
            d.items.some(
              (i) =>
                i.project === k &&
                ['waiting', 'agenda', 'active', 'paused', 'ready', 'event', 'tickler'].includes(i.list),
            )
          )
            throw Error('Resolve this project’s outstanding work first.');
          p.closed = !p.closed;
        }, 'Project updated.');
      case 'discard':
        return commit((d) => {
          D.change(d, k, 'Discard');
        }, 'Moved to Trash. Restore from All lists.');
      case 'previous':
        return commit((d) => {
          d.review.step--;
        }, 'Review progress saved.');
      case 'advance':
        return commit(
          (d) => {
            D.advanceReview(d);
          },
          data.review.step === 10 ? 'Weekly Review completed.' : 'Review progress saved.',
        );
      case 'export': {
        if (!confirm('Export an unencrypted copy of your private data?')) return;
        if (window.LoopsNative) return window.LoopsNative.save(JSON.stringify(data, null, 2));
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'takkie-' + today() + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 15000);
        return;
      }
      case 'reloadCloud':
        return switchList(selection());

      default:
        return commit((d) => {
          D.change(d, k, action);
        }, 'List updated.');
    }
  }
  async function fileInput(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 4000000) throw Error('Choose a file smaller than 4 MB.');
    const active = store;
    const text = await file.text();
    if (store !== active) return;
    if (input.name === 'checklistFile' && active.tenant === 'personal') {
      const preview = Imports.markdown(text, data);
      if (!preview.tasks.length) return flash('No new unchecked tasks of 300 characters or less.');
      pendingImport = preview;
      return modal(
        'checklistImport',
        'Review checklist',
        '<p>Select tasks for your private Inbox. Skipped ' +
          preview.skipped +
          ' duplicates or long titles. Each title must fit in 300 characters.</p>' +
          destination(scope) +
          preview.tasks
            .map(
              (title, n) =>
                '<label class="check"><input type="checkbox" name="selected" value="' +
                n +
                '">' +
                esc(title) +
                '</label>',
            )
            .join(''),
        'Import selected',
      );
    }
    if (input.name === 'emailFile') {
      const subject = text
        .split(/\r?\n\r?\n/)[0]
        .replace(/\r?\n[ \t]+/g, ' ')
        .match(/^Subject:[ \t]*(.*)$/im)?.[1];
      if (!subject) throw Error('No subject found. Capture the message manually.');
      return capture(subject.slice(0, 300), 'Email');
    }
    if (input.name === 'goFile') {
      const batch = JSON.parse(text);
      if (
        batch?.kind !== 'loops-go-v1' ||
        typeof batch.workspace !== 'string' ||
        batch.workspace.length > 128 ||
        !Array.isArray(batch.items) ||
        batch.items.length > 5000 ||
        !batch.items.every(
          (i) =>
            typeof i.key === 'string' &&
            /^[a-f0-9]{64}$/.test(i.key) &&
            typeof i.title === 'string' &&
            i.title.trim() &&
            i.title.length <= 300,
        )
      )
        throw Error('Choose a task file from the Go importer.');
      const seen = new Set(data.items.map((i) => i.external));
      const items = batch.items.filter((i) => !seen.has('go:' + i.key));
      if (!items.length) return flash('No new tasks from this workspace.');
      pendingImport = { ...batch, items };
      return modal(
        'goImport',
        'Review Go tasks',
        `<small>${esc(batch.workspace)} · Choose items for private capture</small>${destination(scope)}
     ${items.map((i, n) => '<label class="check"><input type="checkbox" name="goSelection" value="' + n + '">' + esc(i.title) + '</label>').join('')}`,
        'Capture selected',
      );
    }
    if (input.name === 'calendarFile') {
      pendingImport = Imports.events(text);
      return modal(
        'calendarImport',
        'Import calendar',
        `<p>Review ${pendingImport.length} appointments. Existing imports with the same source ID are skipped.</p>${destination(scope)}${pendingImport.map((i) => '<div class="stat">' + esc(i.title) + '<small>' + esc(i.date) + ' · ' + esc(i.time) + '</small></div>').join('')}`,
        'Import events',
      );
    }
    try {
      pendingImport = D.validate(JSON.parse(text));
    } catch {
      throw Error('Choose a valid Takkie backup.');
    }
    modal(
      'restore',
      'Replace current list?',
      `<p>This replaces all spaces, tasks and history in the current list with ${pendingImport.items.length} items from this backup. Export a copy of your current list first.</p>`,
      'Replace list',
    );
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (b) click(b).catch(error);
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'signin') return signIn(e.target);
    if (!data) return;
    Promise.resolve()
      .then(() => submit(e.target, e.submitter))
      .catch(error);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!data) return;
    if (el.dataset.project) {
      if (saving) {
        el.checked = !el.checked;
        return;
      }
      const index = Number(el.dataset.step);
      return commit((d) => {
        const p = d.projects.find((p) => p.id === el.dataset.project);
        const steps = p.checklist.split('\n');
        steps[index] = (el.checked ? '[x] ' : '') + steps[index].replace(/^\[x\] /, '');
        p.checklist = steps.join('\n');
      }, 'Checklist saved.').then(() => {
        if (el.isConnected) el.checked = !el.checked;
      });
    }
    if (el.name === 'captureTenant') return changeDestination(el.value);
    if (el.name === 'collection') sources.routeFields(el);
    if (el.name === 'consentTenant' && pendingConsent && !saving) {
      $('#editor').dataset.mode = 'switching';
      return openTenant(el.value);
    }
    if (el.name === 'tenant') {
      if (saving) {
        el.value = selection();
        return;
      }
      return switchList(el.value);
    }
    if (el.type === 'file' && el.name !== 'supportFile') return fileInput(el).catch(error);
    if (el.name === 'scope') return chooseSpace(el.value);
    if (el.name === 'calendarDate' && /^\d{4}-\d{2}-\d{2}$/.test(el.value)) {
      calendarDay = el.value;
      render();
    }
    if (el.name === 'daily') prompted = '';
    if (el.name === 'list' || el.name === 'space') fields();
  });
  document.addEventListener('input', (e) => {
    if (data && e.target.name === 'search') {
      query = e.target.value;
      $('#results').innerHTML = results();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (
      sheet.open &&
      !saving &&
      data &&
      e.key === 'Enter' &&
      (e.ctrlKey || e.metaKey) &&
      !e.isComposing &&
      e.target.matches('form[data-mode=capture] textarea[name=title]')
    ) {
      e.preventDefault();
      e.target.form.requestSubmit();
      return;
    }
    if (sheet.open || saving || !data) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      go('search');
    }
    if (
      e.key.toLowerCase() === 'c' &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      !e.target.closest('input,select,textarea')
    ) {
      e.preventDefault();
      capture();
    }
  });
  sheet.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (!saving && data) close();
  });
  window.receiveText = (text) => {
    if (typeof text !== 'string') return;
    if (!auth) queuedText = text.slice(0, 300);
    else if (data && !sheet.open) capture(text.slice(0, 300));
  };
  for (const event of ['pointerdown', 'keydown', 'input'])
    document.addEventListener(
      event,
      () => {
        checkExpiry();
        lastActive = Date.now();
      },
      true,
    );
  window.addEventListener('pagehide', () => signOut());
  const resume = async () => {
    await recheck();
    if (store && !document.hidden) void sources.refreshIfDue();
  };
  window.addEventListener('focus', resume);
  document.addEventListener('visibilitychange', resume);
  setInterval(checkExpiry, 10000);
  setInterval(dailyReminder, 30000);
  setInterval(() => sources.sync(true), 600000);
  setInterval(teamNotice, 60000);
  setInterval(remind, 30000);
  setInterval(() => {
    if (data && page === 'today' && !sheet.open && !saving && !main.contains(document.activeElement))
      render();
  }, 60000);
  setInterval(() => {
    if (store) recheck();
  }, 60000);
  showLogin();
  if (
    'serviceWorker' in navigator &&
    (hosted || location.hostname === '127.0.0.1' || location.hostname === 'localhost')
  ) {
    navigator.serviceWorker
      .register('./worker.js')
      .catch(() => flash('Offline startup is unavailable on this browser.'));
  }
})();
