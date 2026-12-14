window.LoopsSources = function (ui) {
  'use strict';
  const { act, card, esc, field, pick, modal, commit, flash } = ui;
  const D = window.Loops;
  const names = {
    gmail: 'Gmail',
    gcal: 'Google Calendar',
    go: 'LiveRem Go',
    jira: 'Jira Cloud',
  };
  const hosts = {
    gmail: 'accounts.google.com',
    gcal: 'accounts.google.com',
    go: 'app.letsgogtm.com',
    jira: 'auth.atlassian.com',
  };
  const btn = (action, label, id = '', style = '') => act('source-' + action, label, '', style, id);
  const inline = (body) => '<div class="inline bottom-action">' + body + '</div>';
  const hint = (text) => '<p class="hint">' + text + '</p>';
  let accountList = null;
  const accountData = () => accountList?.data || ui.current.data;
  function listPicker(label) {
    const lists = ui.current.lists;
    if (lists.length === 1) return hint('Private to you in ' + esc(lists[0].tenant.name || 'Personal') + '.');
    return pick(
      label,
      'sourceList',
      lists.map(({ tenant: t }) => [
        t.id,
        t.id === 'personal'
          ? 'Personal'
          : lists.some((p) => p.tenant.name === t.name && p.tenant.id !== t.id)
            ? t.name + ' · ' + t.id.slice(0, 6)
            : t.name,
      ]),
      accountList?.tenant.id || ui.current.store.tenant,
    );
  }
  function watchList(panel) {
    const select = document.querySelector('#sheet [name=sourceList]');
    if (!select) return;
    select.addEventListener('change', () => {
      const chosen = ui.current.lists.find((p) => p.tenant.id === select.value);
      if (!chosen || busy) {
        select.value = accountList?.tenant.id || ui.current.store.tenant;
        return;
      }
      const preferred = document.querySelector('#sheet [name=provider]')?.value;
      // Remove the previous list's form before requesting a different account book.
      clear();
      accountList = chosen.store === ui.current.store ? null : chosen;
      modal('source-panel', 'My accounts', hint('Opening ' + esc(chosen.tenant.name) + '…'), '');
      run(async (store, ok) => {
        const res = await store.connections();
        if (!ok()) return;
        book = res;
        if (panel === 'manage') manage(book);
        else add(preferred);
      });
    });
  }
  let book,
    link,
    page,
    channel,
    timeout,
    busy = false,
    epoch = 0;
  function clear() {
    epoch++;
    accountList = null;
    busy = false;
    channel?.close();
    clearTimeout(timeout);
    book = link = page = channel = write = null;
  }
  function overview() {
    return (
      '<section class="card source-overview"><div class="between"><h2>Connected accounts</h2>' +
      btn('manage', 'Manage accounts', '', 'link') +
      '</div>' +
      '<p>Choose a service, then select the calendars or inboxes you want to sync.</p>' +
      '<div class="service-choices">' +
      act('source-addCalendar', 'Google Calendar', 'calendar') +
      act('source-addMail', 'Gmail', 'inbox') +
      act('source-add', 'Add account', 'plus', 'soft') +
      '</div>' +
      '<div class="between sync-summary">' +
      syncState() +
      act('source-sync', 'Sync now', 'review', 'link') +
      '</div>' +
      '<small>Enabled sources refresh on open and every 10 minutes while Takkie is in use.</small></section>' +
      '<h2 class="import-heading">Import a file</h2>'
    );
  }
  async function run(job) {
    if (busy) return;
    busy = true;
    const start = epoch,
      origin = ui.current.store;
    const ok = () => start === epoch && origin === ui.current.store;
    try {
      await job(accountList?.store || origin, ok);
    } catch (e) {
      if (ok()) ui.error(e);
    } finally {
      if (ok()) busy = false;
    }
  }
  function manage(data) {
    book = data;
    const rows = book.links
      .map(
        (a) =>
          '<section class="provider"><b>' +
          esc(a.label) +
          '</b><small>' +
          esc(names[a.provider]) +
          ' · ' +
          Object.keys(a.routes).length +
          ' saved · ' +
          Object.values(a.auto || {}).filter(Boolean).length +
          ' syncing</small>' +
          inline(
            btn('read', 'Choose source', a.id, 'primary') + btn('remove', 'Disconnect', a.id, 'link danger'),
          ) +
          '</section>',
      )
      .join('');
    modal(
      'source-panel',
      'My accounts',
      listPicker('Manage in') +
        (rows || hint('No accounts connected in this list.')) +
        inline(btn('add', 'Add account')) +
        hint('Choose a source to preview items or turn on sync. Disconnecting leaves saved tasks intact.'),
      '',
    );
    watchList('manage');
  }
  function add(preferred) {
    const enabled = Object.keys(names).filter((p) => book.available[p]);
    const missing = Object.keys(names).filter((p) => !book.available[p]);
    const ok = location.origin + '/return.html' === book.callback && window.BroadcastChannel;
    if (!enabled.length)
      return modal(
        'source-panel',
        'Add account',
        hint(
          'No services are available here yet. You can import an email or calendar file from Connections.',
        ),
        '',
      );
    if (!ok)
      return modal(
        'source-panel',
        'Add account',
        hint(
          'Open ' +
            esc(new URL(book.callback).origin) +
            ' in a browser that supports multiple tabs to connect an account.',
        ),
        '',
      );
    modal(
      'source-begin',
      'Add account',
      listPicker('Connect to my private list in') +
        pick(
          'Service',
          'provider',
          enabled.map((p) => [p, names[p]]),
          enabled.includes(preferred) ? preferred : enabled[0],
        ) +
        '<p id="sourceHelp" aria-live="polite"></p>' +
        field('Private label (optional)', 'label', '', 'maxlength="60" placeholder="e.g. Work inbox"') +
        '<label class="check" hidden><input name="writable" type="checkbox" disabled>Allow changes to calendars I own. Ask me before each change.</label>' +
        (missing.length
          ? '<small>Unavailable here · ' + missing.map((p) => names[p]).join(', ') + '</small>'
          : ''),
      'Next',
    );
    watchList('add');
    const provider = document.querySelector('#sheet [name=provider]');
    const writable = document.querySelector('#sheet [name=writable]');
    const help = {
      gmail:
        'Choose a Google account, then a Gmail label. Takkie reads subjects from message metadata. Message bodies and attachments stay in Gmail.',
      gcal: 'Choose a Google account, then a calendar to preview. Access is read-only by default. Add Gmail separately if needed.',
      go: 'Sign in to LiveRem Go and choose a workspace to preview your assigned tasks.',
      jira: 'Sign in to Jira and choose a site to preview your open issues.',
    };
    const update = () => {
      document.querySelector('#sourceHelp').textContent = help[provider.value];
      writable.checked = false;
      writable.disabled = writable.parentElement.hidden = provider.value !== 'gcal';
    };
    provider.addEventListener('change', update);
    update();
  }
  function begin(v) {
    return run(async (store, ok) => {
      const res = await store.connections({
        provider: v.provider,
        writable: v.provider === 'gcal' && !!v.writable,
        label: v.label.trim() || names[v.provider],
        action: 'begin',
        version: book.version,
      });
      if (!ok()) return;
      const url = new URL(res.url),
        state = url.searchParams.get('state');
      if (
        url.protocol !== 'https:' ||
        url.host !== hosts[v.provider] ||
        !state ||
        !/^[a-f0-9]{64}$/.test(state)
      )
        throw Error('Unexpected sign-in destination.');
      channel?.close();
      channel = new BroadcastChannel('loops-oauth-' + state);
      channel.onmessage = (e) => {
        if (!ok() || e.data?.state !== state) return;
        channel.postMessage('received');
        channel.close();
        clearTimeout(timeout);
        if (!e.data.code) return ui.error(Error('Access was declined. This account was not added.'));
        run(async (client, valid) => {
          const result = await client.connections({
            action: 'finish',
            version: res.version,
            state,
            code: e.data.code,
          });
          if (!valid()) return;
          manage(result);
          // Approval lets us list calendars or folders. Import only after an explicit choice.
          const linked = result.links.find((a) => a.id === result.linked);
          if (linked) await chooseSource(linked, client, valid);
        });
      };
      timeout = setTimeout(() => {
        if (ok()) {
          channel?.close();
          ui.error(Error('Sign-in expired. Add the account again.'));
        }
      }, 600000);
      modal(
        'source-panel',
        'Authorise ' + names[v.provider],
        hint(
          'Keep this tab open. Review permissions at ' + esc(url.host) + ' and return here after approval.',
        ) +
          '<a class="upload" target="_blank" rel="noopener noreferrer" href="' +
          esc(url.href) +
          '">Continue to ' +
          names[v.provider] +
          '</a>',
        '',
      );
    });
  }
  function routeFields(el) {
    const selected = link.routes[el.value] || [];
    document.querySelector('#sheet [name=auto]').checked = !!link.auto?.[el.value];
    for (const c of document.querySelectorAll('#sheet [name=routes]')) c.checked = selected.includes(c.value);
  }
  function collections() {
    if (!page.collections.length)
      return modal(
        'source-panel',
        'No sources available',
        hint('Check your permissions and try reconnecting.') + btn('manage', 'My accounts'),
        '',
      );
    const choices = page.collections.map((c) => [c.id, c.name]);
    const spaces = accountData()
      .spaces.map(
        (s) =>
          '<label class="check"><input type="checkbox" name="routes" value="' +
          esc(s.id) +
          '">' +
          esc(s.name) +
          '</label>',
      )
      .join('');
    modal(
      'source-read',
      link.label,
      pick(
        { gmail: 'Gmail label', gcal: 'Calendar', go: 'Workspace', jira: 'Site' }[link.provider],
        'collection',
        choices,
        choices[0][0],
      ) +
        '<fieldset><legend>Show in my private spaces</legend>' +
        (spaces || hint('No spaces yet. Imported items will be unfiled.')) +
        '</fieldset>' +
        hint(
          'Leave all spaces unchecked for Unfiled. Save to remember these choices for future imports. The first space owns the task.',
        ) +
        '<label class="check"><input type="checkbox" name="auto">Sync this source to my private list while open</label>' +
        hint(
          'Only enable this for sources you want imported, including titles of new emails. Automatic changes never publish or complete tasks.',
        ) +
        inline(
          (link.provider === 'gcal' ? btn('enableCalendar', 'Sync this calendar', '', 'primary') : '') +
            btn('save', 'Save mapping'),
        ),
      'Preview items',
    );
    routeFields(document.querySelector('#sheet [name=collection]'));
  }
  function selected() {
    return [...document.querySelectorAll('#sheet [name=routes]:checked')].map((c) => c.value);
  }
  function read(action) {
    const spaces = selected(),
      collection = document.querySelector('#sheet [name=collection]').value;
    return run(async (store, ok) => {
      const result = await store.connections({
        action,
        auto: !!document.querySelector('#sheet [name=auto]')?.checked,
        id: link.id,
        version: book.version,
        collection,
        spaces,
      });
      if (!ok()) return;
      if (action === 'route') {
        if (document.querySelector('#sheet [name=auto]')?.checked) {
          const gcal = link.provider === 'gcal';
          ui.close();
          job = null;
          return sync(false, gcal);
        }
        if (link.provider === 'gcal') status('Calendar selection saved. Sync is off for this calendar.');
        return manage(result);
      }
      book.version = result.version;
      page = { ...result, spaces, collection };
      const rows = page.items
        .map((i, n) => {
          const already = D.feedMatch(accountData(), i, link, collection);
          return (
            '<label class="check" data-preview><input type="checkbox" name="selected" value="' +
            n +
            '"><span>' +
            esc(i.title) +
            '<small>' +
            esc(i.start ? new Date(i.start).toLocaleString() : i.day || '') +
            (already ? ' · Already imported as ' + esc(already.title) + ' · review before updating' : '') +
            '</small></span></label>'
          );
        })
        .join('');
      modal(
        'source-import',
        'Review privately',
        hint(
          esc(link.label) +
            ' · ' +
            page.items.length +
            ' items' +
            (page.more ? ' · Limited preview, more items exist' : '') +
            '. Timed appointments use this device’s time zone. All-day items become dated reminders. Other items enter your private Inbox.',
        ) +
          (rows
            ? field('Filter titles in this preview', 'filterSource', '', 'type="search" maxlength="120"') +
              '<small role="status" id="matches">Filtering clears hidden selections.</small>' +
              rows
            : hint('No matching items.')),
        rows ? 'Import selected' : '',
      );
      const filter = document.querySelector('#sheet [name="filterSource"]');
      if (filter)
        filter.addEventListener('input', () => {
          const query = filter.value.trim().toLocaleLowerCase();
          let count = 0;
          for (const label of document.querySelectorAll('#sheet [data-preview]')) {
            const input = label.querySelector('input');
            const matches = page.items[Number(input.value)].title.toLocaleLowerCase().includes(query);
            label.hidden = input.disabled = !matches;
            if (!matches) input.checked = false;
            else count++;
          }
          document.querySelector('#matches').textContent =
            count + ' matching. Hidden selections are cleared.';
        });
    });
  }
  async function chooseSource(account, store, ok) {
    const result = await store.connections({ action: 'collections', id: account.id, version: book.version });
    if (!ok()) return;
    link = account;
    book.version = result.version;
    page = result;
    collections();
  }
  function click(action, id) {
    if (action === 'sync') return sync(false);
    if (action === 'syncCalendars') return sync(false, true);
    if (action === 'enableCalendar') {
      document.querySelector('#sheet [name=auto]').checked = true;
      return read('route');
    }
    if (action === 'publish') return beginPublish(id);
    if (action === 'manage' || action === 'add' || action === 'addCalendar' || action === 'addMail')
      return run(async (store, ok) => {
        const res = await store.connections();
        if (!ok()) return;
        book = res;
        if (action === 'addMail') {
          if (!book.available.gmail) return flash('Gmail is unavailable for this list.');
          add('gmail');
        } else if (action === 'addCalendar') {
          if (!book.available.gcal) return flash('Google Calendar is unavailable for this list.');
          add('gcal');
        } else if (action === 'add') add();
        else manage(book);
      });
    if (action === 'save') return read('route');
    link = book.links.find((a) => a.id === id);
    if (action === 'remove')
      return modal(
        'source-remove',
        'Disconnect ' + esc(link.label) + '?',
        hint(
          'Delete the saved connection and mappings. Existing private captures remain. Revoke provider access in the provider’s security settings too.',
        ),
        'Disconnect account',
      );
    if (action === 'read') return run((store, ok) => chooseSource(link, store, ok));
  }
  function submit(action, v, f) {
    if (action === 'destination') return pickDestination(v);
    if (action === 'sendEvent') return sendEvent(v);
    if (action === 'begin') return begin(v);
    if (action === 'remove')
      return run(async (store, ok) => {
        const out = await store.connections({ action: 'disconnect', id: link.id, version: book.version });
        if (ok()) {
          manage(out);
          if (out.revoked === false) flash('Disconnected locally. Revoke access in Go too.');
        }
      });
    if (action === 'read') return read('preview');
    if (action === 'import') {
      const choices = new FormData(f).getAll('selected').map((n) => page.items[Number(n)]);
      if (!choices.length) throw Error('Select at least one item.');
      const existing = choices.filter((i) => D.feedMatch(accountData(), i, link, page.collection));
      if (
        existing.length &&
        !confirm(
          'Refresh the selected private copies? This may replace edited inbox or appointment titles and times. Completed, detached and clarified tasks are protected.',
        )
      )
        return;
      return commit(
        (d) => {
          D.syncRows(d, link, page.collection, page.spaces, choices, true);
        },
        'Private import saved. No external changes made.',
        null,
        accountList,
      );
    }
  }
  // Track only this signed-in view. A list switch, sign-out or an open editor invalidates a pending save.
  let job,
    checkedAt = 0,
    syncText = 'Checking calendar connections…';
  function resetSync() {
    job = null;
    checkedAt = 0;
    syncText = 'Checking calendar connections…';
  }
  function syncState() {
    return '<span class="sync-text" role="status" data-sync>' + esc(syncText) + '</span>';
  }
  function status(text) {
    syncText = text;
    for (const el of document.querySelectorAll('[data-sync]')) el.textContent = text;
  }
  function refreshIfDue() {
    if (Date.now() - checkedAt > 600000) return sync(true);
  }
  async function sync(quiet = false, calendarsOnly = false) {
    if (job || (busy && !quiet)) return;
    if (navigator.onLine === false) {
      status('Offline. Reconnect to sync.');
      return;
    }
    if (!ui.current.idle || (quiet && document.hidden)) return;
    const session = ui.current.store;
    const token = (job = {});
    const active = () => job === token && ui.current.store === session;
    const ready = () => active() && ui.current.idle;
    let enabled = 0,
      calendars = 0,
      linked = 0,
      changed = 0,
      conflicts = 0,
      limited = 0,
      interrupted = false;
    const failed = new Set();
    status('Syncing…');
    try {
      for (const part of ui.current.lists) {
        if (!ready()) {
          interrupted = true;
          break;
        }
        const { store, tenant } = part,
          base = part.data;
        let info;
        try {
          info = await store.connections();
        } catch {
          failed.add(tenant.name);
          continue;
        }
        if (!ready()) {
          interrupted = true;
          break;
        }
        const sets = [];
        for (const source of info.links) {
          if (source.provider === 'gcal') linked++;
          else if (calendarsOnly) continue;
          for (const [folder, spaces] of Object.entries(source.routes || {})) {
            if (!source.auto?.[folder]) continue;
            enabled++;
            if (source.provider === 'gcal') calendars++;
            let cursor = '';
            const rows = [],
              seen = new Set();
            try {
              for (let i = 0; i < (source.provider === 'gmail' ? 2 : 6); i++) {
                if (!ready()) {
                  interrupted = true;
                  break;
                }
                const packet = await store.connections({
                  action: 'preview',
                  version: info.version,
                  id: source.id,
                  collection: folder,
                  cursor,
                });
                info.version = packet.version;
                rows.push(...(packet.items || []));
                cursor = packet.cursor || '';
                if (!packet.more) {
                  cursor = '';
                  break;
                }
                if (!cursor || seen.has(cursor)) {
                  limited++;
                  cursor = '';
                  break;
                }
                seen.add(cursor);
              }
              if (cursor) limited++;
              if (!interrupted) sets.push({ source, folder, spaces: spaces || [], rows });
            } catch {
              failed.add(tenant.name + ' / ' + source.label);
            }
          }
        }
        if (!ready()) {
          interrupted = true;
          break;
        }
        if (!sets.length) continue;
        const actual = store === session ? ui.current.data : part.data;
        if (actual !== base) {
          interrupted = true;
          continue;
        }
        const draft = structuredClone(base);
        let count = 0;
        for (const set of sets) {
          try {
            const stats = D.syncRows(draft, set.source, set.folder, set.spaces, set.rows);
            count += stats.added + stats.updated;
            conflicts += stats.conflicts;
          } catch {
            failed.add(tenant.name + ' / ' + set.source.label);
          }
        }
        if (count) {
          const saved = await commit(
            (d) => {
              d.items = draft.items;
            },
            '',
            null,
            store === session ? null : part,
          );
          if (saved) changed += count;
          else failed.add(tenant.name);
        }
      }
      if (!active()) return;
      if (interrupted) {
        status('Paused while editing. Select Sync now to retry.');
        return;
      }
      checkedAt = Date.now();
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const message = failed.size
        ? 'Could not sync ' + [...failed].join(', ') + '. Check Connections and retry.'
        : calendars
          ? calendars + ' calendar' + (calendars === 1 ? '' : 's') + ' synced at ' + time
          : linked
            ? 'Open Manage accounts to turn on sync.'
            : 'No Google calendars connected.';
      status(
        message +
          (conflicts ? ' ' + conflicts + ' conflicts to review.' : '') +
          (limited ? ' Some results were limited.' : ''),
      );
      if (!quiet || failed.size || conflicts)
        flash(
          failed.size
            ? message
            : enabled
              ? changed + ' changes saved' + (conflicts ? ' · ' + conflicts + ' conflicts to review' : '')
              : calendarsOnly
                ? message
                : 'Choose a source and enable sync first.',
        );
    } catch {
      if (active()) status('Sync failed. Check Connections and retry.');
    } finally {
      if (active()) job = null;
    }
  }
  let write;
  function beginPublish(id) {
    return run(async (store, ok) => {
      const result = await store.connections();
      if (!ok()) return;
      const item = ui.current.data.items.find((x) => x.id === id);
      if (!item || item.list !== 'event' || item.detached) throw Error('Choose a saved appointment.');
      const writable = result.links.filter(
        (a) =>
          a.provider === 'gcal' && a.writable && (!item.calendarLink || item.calendarLink.account === a.id),
      );
      if (!writable.length)
        throw Error('In Connections add your Google Calendar with confirmed changes enabled.');
      write = { result, writable, item, revision: store.version() };
      modal(
        'source-destination',
        'Choose calendar account',
        pick(
          'Account',
          'account',
          writable.map((a) => [a.id, a.label]),
          writable[0].id,
        ),
        'Check calendars',
      );
    });
  }
  function pickDestination(v) {
    return run(async (store, ok) => {
      const a = write.writable.find((x) => x.id === v.account);
      const packet = await store.connections({
        action: 'collections',
        id: a.id,
        version: write.result.version,
      });
      if (!ok()) return;
      const i = write.item;
      const choices = packet.collections.filter((c) => !i.calendarLink || c.id === i.calendarLink.collection);
      if (!choices.length) throw Error('The original calendar is unavailable.');
      const instant = new Date(i.date + 'T' + i.time);
      if (
        !Number.isFinite(+instant) ||
        D.day(instant) !== i.date ||
        instant.toTimeString().slice(0, 5) !== i.time
      )
        throw Error('Choose a valid time for this time zone.');
      const offset = -instant.getTimezoneOffset();
      const pair = (n) => String(n).padStart(2, '0');
      const start =
        i.date +
        'T' +
        i.time +
        ':00' +
        (offset < 0 ? '-' : '+') +
        pair(Math.floor(Math.abs(offset) / 60)) +
        ':' +
        pair(Math.abs(offset) % 60);
      Object.assign(write, { a, choices, start, version: packet.version });
      modal(
        'source-sendEvent',
        i.calendarLink ? 'Update the Google event?' : 'Create a private Google event?',
        hint(esc(a.label) + ' · ' + esc(Intl.DateTimeFormat().resolvedOptions().timeZone)) +
          pick(
            'Calendar',
            'collection',
            choices.map((c) => [c.id, c.name]),
            choices[0].id,
          ) +
          '<blockquote>' +
          esc(i.title) +
          '</blockquote>' +
          hint(
            esc(start) +
              ' · ' +
              i.minutes +
              ' minutes. Only title and timing are sent. Shared calendars may have other readers. Meetings with guests must be edited at Google.',
          ),
        i.calendarLink ? 'Confirm update' : 'Confirm creation',
      );
    });
  }
  function sendEvent(v) {
    return run(async (store, ok) => {
      const { a, item: i, start, revision, version } = write;
      const calendar = write.choices.find((c) => c.id === v.collection);
      if (!calendar || revision !== store.version()) throw Error('Refresh the saved appointment first.');
      if (!confirm('Send “' + i.title + '” to ' + a.label + ' / ' + calendar.name + ' for ' + start + '?'))
        return;
      const response = await store.connections({
        action: 'publishEvent',
        confirm: true,
        id: a.id,
        collection: calendar.id,
        revision,
        item: i.id,
        title: i.title,
        start,
        minutes: i.minutes,
        remoteId: i.calendarLink?.remoteId || '',
        etag: i.calendarLink?.etag || '',
        version,
      });
      if (!ok()) return;
      const remote = response.event;
      const msg = 'Google saved this event. If the local update fails, refresh the source before retrying.';
      if (store.version() !== revision) {
        flash(msg);
        return;
      }
      await commit((d) => {
        const item = d.items.find((x) => x.id === i.id);
        item.calendarLink = {
          account: a.id,
          collection: calendar.id,
          remoteId: remote.remoteId,
          etag: remote.etag,
          instant: remote.start,
        };
        item.feedAccount = a.id;
        item.feedCollection = calendar.id;
        item.feedSnapshot = { title: i.title, date: i.date, time: i.time, minutes: i.minutes };
        item.feedSeries = remote.seriesKey;
        if (remote.key) item.external = 'feed:' + remote.key;
        item.source = a.label;
      }, 'Saved to Google Calendar.');
    });
  }
  return { overview, clear, click, submit, routeFields, sync, syncState, resetSync, refreshIfDue };
};
