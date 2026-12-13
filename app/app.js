(function () {
  'use strict';
  const glyphs = {
    settings:
      'M9 3l1-2h4l1 2 2 1 2-.5 2 3.5-1.5 2v2l2 1-1 4-2.5.2-1.5 1.6.2 2.3L13 22l-1.5-2h-2L8 21l-3-2 1-2.5L4.5 15 2 14.5V10l2.5-.5L6 7.5 5 5l3-2zM15 11.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    teams:
      'M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m2 3a4 4 0 0 1 4 4v2',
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
  const secondary = ['tickler', 'someday', 'reference', 'trash', 'spaces', 'connections', 'settings'];
  const stateNames = {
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
    [
      'Review project outcomes',
      'Check every open project for an action, date or genuine wait.',
      'projects',
    ],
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
    pendingImport = null;
  const hosted =
    location.protocol === 'https:' &&
    !['appassets.androidplatform.net', 'loops.local'].includes(location.hostname);
  const item = (k) => data.items.find((i) => i.id === k);
  const space = (k) => data.spaces.find((s) => s.id === k);
  const outcome = (i) => data.projects.find((p) => p.id === i.project);
  const visible = (i) => !scope || i.space === scope;
  const scoped = () => data.items.filter(visible);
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
    const button = (action, label, glyph, css = '') => act(action, label, glyph, css, key);
    if (i.list === 'inbox') return button('edit', 'Clarify', 'arrow', 'soft');
    if (i.list === 'trash') return button('Restore', 'Restore', 'review');
    if (i.list === 'done') return button('Reopen', 'Reopen', 'review');
    if (['someday', 'reference', 'tickler'].includes(i.list)) return button('Revisit', 'To Inbox', 'inbox');
    if (i.list === 'event') return button('edit', 'Edit', 'edit');
    const start = { ready: 'Start', active: 'Pause', paused: 'Resume' }[i.list];
    return (
      (start ? button(start, start, start === 'Pause' ? 'pause' : 'start') : '') +
      button('Complete', 'Done', 'tick', 'soft')
    );
  }
  function meta(i) {
    const fields = [spaceTag(i.space)];
    if (i.source) fields.push(esc(i.source));
    if (i.project) fields.push(esc(outcome(i)?.name));
    if (i.list === 'done') fields.push('Finished ' + esc(stamp(i.completed)));
    else {
      if (i.date)
        fields.push((i.list === 'waiting' ? 'Check ' : '') + dateLabel(i.date) + ' ' + esc(i.time));
      if (i.list === 'waiting') fields.push(esc(i.who));
      if (['ready', 'active', 'paused'].includes(i.list))
        fields.push(esc(i.context), i.minutes + ' min', esc(i.energy) + ' energy');
      if (i.list === 'event') fields.push(i.minutes + ' min');
    }
    return fields.join(' · ');
  }
  function row(i) {
    return `<article class="task"><div class="grow"><button type="button" data-action="detail" data-id="${i.id}" class="task-title">${esc(i.title)}</button><small>${meta(i)}</small></div>
 ${['active', 'paused'].includes(i.list) ? '<span class="badge">' + stateNames[i.list] + '</span>' : ''}
 <div class="controls">${controls(i)}</div></article>`;
  }
  const rows = (items, msg = 'Nothing here yet.') => (items.length ? items.map(row).join('') : empty(msg));
  const onCalendar = (i) =>
    i.date && ['ready', 'active', 'paused', 'event', 'waiting', 'tickler'].includes(i.list);
  const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
  function agenda(items) {
    return (
      items
        .map(
          (i) =>
            `<div class="slot"><time>${i.time || 'Day'}</time><span class="stripe" style="background:${space(i.space)?.color || '#87a79e'}"></span><div class="grow">${act('detail', esc(i.title), '', 'task-title', i.id)}<small>${spaceTag(i.space)} · ${stateNames[i.list]}${i.time ? ' · ' + i.minutes + ' min' : ''}</small></div></div>`,
        )
        .join('') || empty('No fixed commitments.', 'calendar')
    );
  }
  const workspace = window.LoopsWorkspace({
    get current() { return { store, data, auth, tenants, scope }; },
    act, esc, card, field, pick, modal, close, flash, error, edit, detail, commit, destination, destinationId, stamp, today, go
  });
  function dashboard() {
    const all = scoped(),
      next = D.recommend(data, scope),
      now = new Date(),
      gap = D.gap(data, now);
    const active = all.filter((i) => ['active', 'paused'].includes(i.list));
    const due = all.filter(
      (i) =>
        onCalendar(i) &&
        i.list !== 'event' &&
        (i.date < today() || (['waiting', 'tickler'].includes(i.list) && i.date === today())),
    );
    const inbox = all.filter((i) => i.list === 'inbox');
    const agendaItems = all.filter((i) => onCalendar(i) && i.date === today()).sort(byTime);
    const isNew = !data.items.length;
    const feature = next
      ? `<div class="eyebrow">Suggested next action</div><h2>${esc(next.title)}</h2><p>${meta(next)}</p>
 <details><summary>Why this action?</summary>Your context allows this action. It takes ${next.minutes} of ${gap} available minutes and fits your energy. Priority breaks ties before duration.</details>
 <div class="controls">${controls(next)}${act('ws-rank', 'Ask AI', '', 'link')}</div>`
      : `<div class="eyebrow">${isNew ? 'Welcome to Closing the Loops' : 'Next action'}</div>
 <h2>${isNew ? 'What’s on your mind?' : inbox.length ? 'Make one decision.' : 'No ready action fits right now.'}</h2>
 <p>${isNew ? 'Start with a single thought. Decide what to do with it when you’re ready.' : inbox.length ? 'Choose the next step for your first unprocessed note.' : 'Check your context, review your projects or capture something new.'}</p>
 <div class="controls">${inbox.length ? act('edit', 'Clarify next', 'arrow', 'primary', inbox[0].id) : act('capture', isNew ? 'Capture a thought' : 'Quick capture', 'plus', 'primary')}</div>`;
    return (
      `<div class="eyebrow">${esc(now.toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>` +
      title(
        data.settings.name ? 'Hello, ' + data.settings.name : 'Today',
        scope ? space(scope).name : 'Across all your spaces',
        act('context', gap + ' min available', 'waiting', 'pill'),
      ) +
      `<div class="dashboard"><div class="stack"><section class="feature">${feature}</section>
 ${D.matches(data,scope,now).length>1 ? '<section class="card"><details><summary>Other actions that fit</summary>'+rows(D.matches(data,scope,now).slice(1,6))+'</details></section>' : ''}
 ${active.length ? card('In progress', rows(active)) : ''}
 ${workspace.teamCard()}
 ${card('Private Inbox', inbox.length ? row(inbox[0]) : empty('Inbox clear.', 'done'), link('inbox', inbox.length + ' to clarify'))}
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
     ['review', data.review.step + ' / 11'],
   ]
     .map(([k, n]) => '<div class="between stat">' + link(k) + '<small>' + n + '</small></div>')
     .join(''),
 )}</div></div>`
    );
  }
  function calendar() {
    const timed = scoped().filter(onCalendar).sort(byTime);
    const shown = timed.filter((i) => i.date >= calendarDay);
    const days = [...new Set([calendarDay, ...shown.map((i) => i.date)])];
    return (
      title(
        'Calendar',
        'Local time · Every space contributes to availability.',
        act('event', 'Add appointment', 'plus', 'primary'),
      ) +
      `<div class="inline datebar">${act('prevDay', 'Previous')}${field('From', 'calendarDate', calendarDay, 'type="date"')}${act('nextDay', 'Next')}${act('now', 'Today')}</div>
 <div class="stack">${days.map((d) => card(esc(dateLabel(d)), agenda(shown.filter((i) => i.date === d)))).join('')}</div>`
    );
  }
  function projects() {
    const list = data.projects
      .filter(visible)
      .slice()
      .sort((a, b) => Number(a.closed) - Number(b.closed));
    return (
      title(
        'Projects',
        'Define an outcome and keep its next moves together.',
        act('project', 'New project', 'plus', 'primary'),
      ) +
      '<div class="stack">' +
      (list
        .map((p) => {
          const connected = data.items.filter((i) => i.project === p.id && i.list !== 'trash');
          const open = connected.filter((i) =>
            ['ready', 'active', 'paused', 'event', 'waiting', 'tickler'].includes(i.list),
          );
          return card(
            esc(p.name),
            `<small>${spaceTag(p.space)} · ${p.closed ? 'Closed' : open.length ? 'Open' : 'Needs a next step'}</small>${open.map(row).join('')}<div class="inline bottom-action">${p.closed ? '' : act('projectAction', 'Add next action', 'plus', 'link', p.id)}${act('toggleProject', p.closed ? 'Reopen project' : 'Close project', '', '', p.id)}</div>`,
          );
        })
        .join('') || empty('Add your first multi-step outcome.', 'projects')) +
      '</div>'
    );
  }
  function review() {
    const n = data.review.step,
      [heading, text, k] = steps[n];
    return (
      title('Weekly Review', 'All spaces · Your progress is saved at each step.') +
      `<section class="card narrow"><div class="between"><b>${n < 3 ? 'Get clear' : n < 9 ? 'Get current' : 'Get creative'}</b><small>Step ${n + 1} of 11</small></div><progress value="${n}" max="11"></progress><h2>${heading}</h2><p>${text}</p><div class="inline bottom-action">${nav(k, 'Open ' + labels[k])}${act('capture', 'Capture', 'plus')}</div>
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
    if (page === 'inbox') extra = act('capture', 'Add a thought', 'plus', 'primary');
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
        list.length +
          ' ' +
          (list.length === 1 ? 'item' : 'items') +
          (scope ? ' · ' + space(scope).name : ''),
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
          [i.title, i.input, i.who, outcome(i)?.name].some((s) => s?.toLowerCase().includes(needle)),
      ),
      'No matching items.',
    );
  }
  function settings() {
    return (
      title('Settings', store.label) +
      '<div class="dashboard"><div class="stack">' +
      card(
        'Personal preferences',
        `<p>Adjust your name, time, context, energy and calendar buffer.</p><div class="inline bottom-action">${act('context', 'Edit preferences', 'settings')}${nav('spaces')}${nav('connections')}</div>`,
      ) +
      card(
        'Account',
        '<p>Your email is verified. Sign out before leaving this device.</p><div class="inline bottom-action">' +
          accountButton() +
          '</div>',
      ) +
      '</div><div class="stack">' +
      orgPanel() + workspace.teamCard() +
      card('AI assistance', '<p>Choose a model for this list. Preview each request before sending anything.</p>' + act('ws-ai', 'AI settings', 'settings')) +
      card(
        'Backup and restore',
        `<p>Export a plaintext JSON file before clearing app data. Restoring replaces the current list after confirmation.</p><div class="inline bottom-action">${act('export', 'Export backup', 'export')}<label class="upload">Choose backup<input type="file" name="restore" accept=".json,application/json"></label></div>`,
      ) +
      '</div></div>'
    );
  }
  function connections() {
    return (
      title('Connections', 'Private file imports · No background access to your accounts.') +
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
      '</div><p class="hint">Automatic Google, Microsoft, Go and Jira sync is still in development.</p>'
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
  function accountButton() {
    return act('reloadCloud', 'Refresh', 'review') + act('logout', 'Sign out', 'lock');
  }
  function render() {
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
    main.innerHTML = `<aside><div class="brand">${icon('logo')}Closing the Loops</div>
 <nav aria-label="Main">${primary.map(linkButton).join('')}${linkButton('lists')}</nav>
 <div class="eyebrow">Spaces</div>${data.spaces.map((s) => act('scope', dot(s) + esc(s.name), '', s.id === scope ? 'selected' : '', s.id)).join('')}
 ${nav('spaces', 'Manage spaces')}<div class="rail-end">${linkButton('connections')}${linkButton('settings')}${accountButton()}<small>${icon('lock')}${esc(store.label)}</small></div></aside>
 <main><div class="organisation">${icon('teams')}<select name="tenant" aria-label="Organisation">${opts(
   tenants.map((t) => [t.id, t.id === 'personal' ? 'Personal' : t.name + ' · ' + t.id.slice(0, 6)]),
   store.tenant,
 )}</select>${act('page', 'Manage', '', 'link', 'settings')}${act('logout', 'Sign out', 'lock', 'link')}</div><header><select name="scope" aria-label="View work in" ${page === 'review' ? 'disabled' : ''}>${opts([['', 'All my work'], ...data.spaces.map((s) => [s.id, s.name])], scope)}</select>
 <div class="inline">${act('page', '', 'search', 'icon', 'search', 'Search')}${act('capture', 'Capture', 'plus', 'primary')}${act('page', '', 'settings', 'icon', 'settings', 'Settings')}</div></header>
 <section class="content">${view()}</section></main>
 <nav class="bottom" aria-label="Mobile">${['today', 'inbox', 'actions', 'calendar', 'lists'].map(linkButton).join('')}</nav>`;
    document.title = labels[page] + ' · Closing the Loops';
    if (page === 'search') $('input[name=search]').focus();
  }
  function go(k) {
    if (k === 'review') scope = '';
    if (k === 'calendar') calendarDay = today();
    filter = '';
    page = k;
    render();
    if (k !== 'search') $('h1').focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }
  function close() {
    if (voice) {
      voice.abort();
      voice = null;
    }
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
  function destination(k) {
    return (
      pick('Space', 'space', [...spaceList(), ['new', '+ New space']], k) +
      '<fieldset id="newSpace" hidden disabled><legend>New space</legend>' +
      newSpaceInputs() +
      '</fieldset>'
    );
  }
  function capture(text = '') {
    modal(
      'capture',
      'Quick capture',
      `<label>What’s on your mind?<textarea autofocus name="title" required maxlength="300" placeholder="A thought, task or question…">${esc(text)}</textarea></label>
 ${window.SpeechRecognition || window.webkitSpeechRecognition ? act('dictate', 'Dictate', 'mic', 'link') : ''}
 ${destination(scope)}
 ${store.tenant !== 'personal' ? act('ws-request','Capture for a teammate','teams','link') : ''}
 <small>${icon('lock')}Only you · You can clarify this later.</small>`,
      'Save to Inbox',
    );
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
 ${workspace.options(i)}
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
      ['tickler', 'Tickler · reconsider on a date'],
      ['someday', 'Someday / Maybe'],
      ['reference', 'Reference'],
    ];
    if (['active', 'paused'].includes(i.list)) options.unshift([i.list, stateNames[i.list]]);
    const form = `${inbox ? '<blockquote>' + esc(i.input) + '</blockquote>' + act('ws-clarify','Suggest a next action','','link',i.id) + '<p>Is there an action? If you can finish in two minutes, do it now and choose Done.</p>' : ''}
 ${event ? '<input type="hidden" name="list" value="event">' : pick('Decision', 'list', options, i.list)}
 ${field(event ? 'Appointment' : 'Next action or title', 'title', i.title, 'required autofocus maxlength="300"')}
 ${destination(p?.space || i.space || (i.id ? '' : scope))}
 <div data-for="ready done waiting active paused event">
 ${field('Project outcome · optional', 'outcome', p?.name || outcome(i)?.name, 'maxlength="160" list="outcomes"')}
 <datalist id="outcomes">${data.projects
   .filter((x) => !x.closed)
   .map((x) => '<option value="' + esc(x.name) + '"></option>')
   .join('')}</datalist></div>
 <div data-for="waiting">${field('Waiting for whom?', 'who', i.who, 'maxlength="120"')}</div>
 <div class="fields" data-for="ready waiting tickler active paused event">${field(event ? 'Date' : 'Date or follow-up', 'date', i.date || (event ? calendarDay : ''), 'type="date"')}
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
 ${inbox ? act('discard', 'Discard', 'trash', 'link danger', i.id) : ''}`;
    modal(
      mode,
      event ? 'Appointment' : inbox ? 'Clarify this thought' : 'Next action',
      form,
      inbox ? 'Save decision' : 'Save',
      i.id,
    );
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
      f.elements.who.required = list === 'waiting';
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
        field(
          'Minutes before appointments',
          'buffer',
          s.buffer,
          'type="number" min="0" max="120" required',
        ) +
        '<small>All scheduled commitments count, even when the current space hides them.</small>',
      'Save preferences',
    );
  }
  function destinationId(d, v) {
    return v.space === 'new' ? D.space(d, v.spaceName, v.color) : v.space || '';
  }
  async function commit(mutator, message, target) {
    if (saving) return;
    const active = store;
    saving = true;
    try {
      const copy = structuredClone(data);
      const next = mutator(copy) || copy;
      next.revision = data.revision + 1;
      D.validate(next);
      await active.save(next);
      if (active !== store) return;
      data = next;
      if (sheet.open) close();
      if (
        scope &&
        (!space(scope) || (target === 'inbox' && data.items[0]?.space !== scope) || target === 'calendar')
      )
        scope = '';
      if (target) go(target);
      else render();
      flash(message);
    } catch (e) {
      if (store === active) error(e);
    } finally {
      if (store === active) saving = false;
    }
  }
  function submit(f, button) {
    const v = Object.fromEntries(new FormData(f)),
      k = f.dataset.id,
      mode = f.dataset.mode;
    if (mode.startsWith('ws-')) return workspace.submit(mode, v, k, f);
    switch (mode) {
      case 'create':
      case 'invite':
      case 'join':
        return manage(mode, v);
      case 'capture':
        return commit(
          (d) => {
            D.capture(d, v.title, destinationId(d, v));
          },
          'Saved to your private Inbox.',
          'inbox',
        );
      case 'space':
        return commit((d) => {
          D.space(d, v.spaceName, v.color, k || undefined);
        }, 'Space saved.');
      case 'project':
        return commit((d) => {
          D.project(d, v.outcome, destinationId(d, v));
        }, 'Project saved.');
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
            const conflicts = D.overlaps(d, changed);
            if (conflicts.length)
              throw Error('Time overlaps with ' + conflicts[0].title + '. Choose another time.');
          },
          'Saved.',
          '',
        );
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
    workspace.clear();
    data = null;
    store = null;
    tenants = [];
    scope = query = filter = '';
    calendarDay = today();
    clearTimeout(timer);
    notice.textContent = '';
    if (sheet.open) close();
    sheet.replaceChildren();
    pendingImport = null;
    document.title = 'Closing the Loops';
    main.className = 'signed-out';
    main.replaceChildren();
  }
  function signOut(hint = '') {
    generation++;
    auth?.stop();
    auth = null;
    saving = false;
    queuedText = '';
    wipe();
    showLogin('email', hint);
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
    <div class="brand">${icon('logo')}Closing the Loops</div>
    <form id="signin" data-mode="${mode}">
     <h1>${title}</h1><p>${description}</p>
     <p role="status" id="authNotice">${esc(hint)}</p>
     ${field('Email', 'email', '', 'type="email" autocomplete="username" required maxlength="254"')}
     ${mode === 'reset' ? '' : field('Password', 'password', '', creating ? 'required type="password" minlength="15" maxlength="128" autocomplete="new-password"' : 'required type="password" autocomplete="current-password"')}
     ${creating ? field('Confirm password', 'confirm', '', 'required type="password" autocomplete="new-password"') : ''}
     <button type="submit" class="primary">${title}${icon('arrow')}</button>
     <div class="login-links">${mode === 'email' ? act('authMode', 'Create account', '', 'link', 'signup') + act('authMode', 'Reset password', '', 'link', 'reset') + act('authMode', 'Resend verification', '', 'link', 'verify') : act('authMode', 'Back to sign in', '', 'link', 'email')}</div>
     <small>${icon('lock')}${LoopsAuth.local ? 'Local server · Firebase test accounts' : 'Your email must be verified to open your lists.'}</small>
    </form></main>`;
  }
  async function openTenant(id, where = 'today') {
    const instance = ++generation;
    saving = true;
    wipe();
    main.innerHTML = '<p role="status">Opening your private list…</p>';
    try {
      const current = await auth.memberships();
      if (instance !== generation) return;
      if (!current.tenants.some((t) => t.id === id))
        throw Error('This organisation is no longer available.');
      const next = auth.list(id);
      const loaded = await next.load();
      if (instance !== generation) return;
      store = next;
      tenants = current.tenants;
      data = loaded;
      main.className = '';
      go(where);
      if (queuedText) {
        capture(queuedText);
        queuedText = '';
      }
    } catch (e) {
      if (instance === generation)
        signOut('Could not open this list. Check your connection and sign in again.');
    } finally {
      if (instance === generation) saving = false;
    }
  }
  async function signIn(form) {
    if (saving || auth) return;
    const instance = ++generation;
    const method = form.dataset.mode;
    const v = Object.fromEntries(new FormData(form));
    saving = true;
    const status = $('#authNotice');
    status.textContent = 'Connecting…';
    form.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      if (method === 'signup' && v.password !== v.confirm) throw Error('The passwords do not match.');
      const user = await LoopsAuth.login(method, v.email.trim(), v.password);
      if (instance !== generation) return;
      if (user.message) return showLogin('email', user.message);
      lastActive = Date.now();
      deadline = lastActive + 55 * 60000;
      auth = ListStore.session(user, () => signOut('Your access changed. Sign in again.'));
      await openTenant('personal');
    } catch (e) {
      if (instance !== generation) return;
      status.textContent = e.message;
      form.querySelectorAll('button').forEach((b) => (b.disabled = false));
      form.querySelectorAll('[type=password]').forEach((p) => (p.value = ''));
    } finally {
      if (instance === generation) saving = false;
    }
  }
  function orgPanel() {
    const t = tenants.find((t) => t.id === store.tenant);
    const owner =
      t.role === 'owner'
        ? act('invite', 'Invite member', 'plus') + act('members', 'Manage members', 'teams')
        : '';
    return card(
      'Organisations',
      `<p>${esc(t.name)} · ${esc(t.role)}</p><p>Your list in each organisation is visible only to you.</p>${t.id === 'personal' ? '' : '<small>Organisation ID · ' + esc(t.id) + '</small>'}<div class="inline bottom-action">${owner}${act('create', 'Create organisation', 'teams')}${act('join', 'Join with code')}</div>`,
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
                (m.role === 'owner' ? 'Owner' : act('remove', 'Remove', '', '', m.id)) +
                '</div>',
            )
            .join(''),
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
      if (current === store && !currentUser.tenants.some((t) => t.id === current.tenant))
        signOut('Your access changed. Sign in again.');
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
  function modalVoiceConsent() {
    if (!confirm('Your browser may send speech to its recognition provider. Start dictation?')) return;
    const field = $('textarea[name=title]');
    const recorder = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    recorder.lang = navigator.language;
    voice = recorder;
    recorder.onresult = (e) => {
      field.value = (field.value + ' ' + e.results[0][0].transcript).trim();
    };
    recorder.onerror = () => {
      if (voice === recorder && sheet.open)
        error(Error('Dictation stopped. You can still type your note.'));
    };
    recorder.onend = () => {
      if (voice === recorder) voice = null;
    };
    recorder.start();
  }
  async function click(b) {
    if (b.dataset.action === 'logout') return signOut();
    if (!saving && !data && b.dataset.action === 'authMode') return showLogin(b.dataset.id);
    if (saving || !data) return;
    const action = b.dataset.action,
      k = b.dataset.id,
      i = item(k);
    if (action.startsWith('ws-')) return workspace.click(action, k, b);
    switch (action) {
      case 'page':
        return go(k);
      case 'scope':
        scope = k;
        return go('today');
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
      case 'remove':
        if (confirm('Remove this member and revoke access to this organisation?'))
          return manage('remove', { member: k });
        return;
      case 'edit':
        return edit(i);
      case 'detail':
        return detail(i);
      case 'dictate':
        return dictate();
      case 'event':
        if (page !== 'calendar') calendarDay = today();
        return edit({}, 'event');
      case 'short':
        filter = !filter;
        return render();
      case 'now':
        calendarDay = today();
        return render();
      case 'prevDay':
      case 'nextDay': {
        const date = new Date(calendarDay + 'T12:00');
        date.setDate(date.getDate() + (action === 'prevDay' ? -1 : 1));
        calendarDay = D.day(date);
        return render();
      }
      case 'space':
        return modal('space', k ? 'Edit space' : 'New space', newSpaceInputs(space(k)), 'Save space', k);
      case 'project':
        return modal(
          'project',
          'New project',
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
              (i) => i.project === k && ['waiting', 'active', 'paused', 'ready', 'event'].includes(i.list),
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
        a.download = 'closing-the-loops-' + today() + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 15000);
        return;
      }
      case 'reloadCloud':
        return openTenant(store.tenant);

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
    if (input.name === 'emailFile') {
      const subject = text
        .split(/\r?\n\r?\n/)[0]
        .replace(/\r?\n[ \t]+/g, ' ')
        .match(/^Subject:[ \t]*(.*)$/im)?.[1];
      if (!subject) throw Error('No subject found. Capture the message manually.');
      return capture(subject.slice(0, 300));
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
      throw Error('Choose a valid Closing the Loops backup.');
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
    Promise.resolve().then(() => submit(e.target, e.submitter)).catch(error);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!data) return;
    if (el.name === 'tenant') {
      if (saving) {
        el.value = store.tenant;
        return;
      }
      return openTenant(el.value);
    }
    if (el.type === 'file') return fileInput(el).catch(error);
    if (el.name === 'scope') {
      scope = el.value;
      go('today');
    }
    if (el.name === 'calendarDate' && el.value) {
      calendarDay = el.value;
      render();
    }
    if (el.name === 'list' || el.name === 'space') fields();
  });
  document.addEventListener('input', (e) => {
    if (data && e.target.name === 'search') {
      query = e.target.value;
      $('#results').innerHTML = results();
    }
  });
  document.addEventListener('keydown', (e) => {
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
  window.addEventListener('focus', recheck);
  document.addEventListener('visibilitychange', recheck);
  setInterval(checkExpiry, 10000);
  setInterval(() => {
    if (data && page === 'today' && !sheet.open && !saving && !main.contains(document.activeElement))
      render();
  }, 60000);
  setInterval(() => {
    if (store?.tenant !== 'personal') recheck();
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
