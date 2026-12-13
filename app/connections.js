window.LoopsSources = function (ui) {
  'use strict';
  const { act, card, esc, field, pick, modal, commit, flash } = ui;
  const D = window.Loops;
  const names = {
    gmail: 'Gmail',
    gcal: 'Google Calendar',
    outlook: 'Outlook mail',
    mscal: 'Microsoft calendar',
    go: 'LiveRem Go',
    jira: 'Jira Cloud',
  };
  const hosts = {
    gmail: 'accounts.google.com',
    gcal: 'accounts.google.com',
    outlook: 'login.microsoftonline.com',
    mscal: 'login.microsoftonline.com',
    go: 'app.letsgogtm.com',
    jira: 'auth.atlassian.com',
  };
  const btn = (action, label, id = '', style = '') => act('source-' + action, label, '', style, id);
  const inline = (body) => '<div class="inline bottom-action">' + body + '</div>';
  const hint = (text) => '<p class="hint">' + text + '</p>';
  let book,
    link,
    page,
    channel,
    timeout,
    busy = false,
    epoch = 0;
  function clear() {
    epoch++;
    busy = false;
    channel?.close();
    clearTimeout(timeout);
    book = link = page = channel = null;
  }
  function overview() {
    return (
      card(
        'Connected accounts',
        hint(
          'Add multiple Gmail, Outlook, calendar, Jira or LiveRem Go accounts. One source can appear in several private spaces.',
        ) + inline(btn('manage', 'Manage accounts', '', 'primary') + btn('add', 'Add account')),
      ) + '<h2>Import a file</h2>'
    );
  }
  async function run(job) {
    if (busy) return;
    busy = true;
    const start = epoch,
      origin = ui.current.store;
    const ok = () => start === epoch && origin === ui.current.store;
    try {
      await job(origin, ok);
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
          ' saved mappings</small>' +
          inline(
            btn('read', 'Choose source', a.id, 'primary') + btn('remove', 'Disconnect', a.id, 'link danger'),
          ) +
          '</section>',
      )
      .join('');
    modal(
      'source-panel',
      'My accounts',
      (rows || hint('No accounts connected in this list.')) +
        inline(btn('add', 'Add account')) +
        hint(
          'Use Choose source to refresh a private preview. Only selected records are imported. Disconnecting leaves saved tasks intact.',
        ),
      '',
    );
  }
  function add() {
    const enabled = Object.keys(names).filter((p) => book.available[p]);
    const missing = Object.keys(names).filter((p) => !book.available[p]);
    const ok = location.origin + '/return.html' === book.callback && window.BroadcastChannel;
    const info = missing.length
      ? hint('Awaiting administrator setup · ' + missing.map((p) => names[p]).join(', '))
      : '';
    modal(
      'source-begin',
      'Add account',
      hint('Read-only access. Connect email and calendar independently, even for the same address.') +
        (!ok
          ? hint(
              'Use the app in a web browser at ' +
                esc(new URL(book.callback).origin) +
                ' to authorise accounts.',
            )
          : enabled.length
            ? pick(
                'Service',
                'provider',
                enabled.map((p) => [p, names[p]]),
                enabled[0],
              ) + field('Private label', 'label', '', 'required maxlength="60" placeholder="e.g. Work inbox"')
            : '') +
        info +
        '<details><summary>Administrator setup</summary><p>Register a web application with this exact callback address. Configure its credentials on the API server.</p><code>' +
        esc(book.callback) +
        '</code></details>',
      ok && enabled.length ? 'Prepare sign-in' : '',
    );
  }
  function begin(v) {
    return run(async (store, ok) => {
      const res = await store.connections({
        ...v,
        label: v.label.trim(),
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
          if (valid()) manage(result);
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
    const spaces = ui.current.data.spaces
      .map(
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
      esc(link.label),
      pick('Folder, calendar, site or workspace', 'collection', choices, choices[0][0]) +
        '<fieldset><legend>Show in my private spaces</legend>' +
        (spaces || hint('No spaces yet. Imported items will be unfiled.')) +
        '</fieldset>' +
        hint(
          'Leave all spaces unchecked for Unfiled. Save to remember these choices for future imports. The first space owns the task.',
        ) +
        inline(btn('save', 'Save mapping')),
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
        id: link.id,
        version: book.version,
        collection,
        spaces,
      });
      if (!ok()) return;
      if (action === 'route') return manage(result);
      book.version = result.version;
      page = { ...result, spaces, collection };
      const rows = page.items
        .map((i, n) => {
          const already = ui.current.data.items.some((x) => x.external === 'feed:' + i.key);
          return (
            '<label class="check" data-preview><input type="checkbox" name="selected" value="' +
            n +
            '"><span>' +
            esc(i.title) +
            '<small>' +
            esc(i.start ? new Date(i.start).toLocaleString() : i.day || '') +
            (already ? ' · Already imported, add missing space links only' : '') +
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
  function click(action, id) {
    if (action === 'manage' || action === 'add')
      return run(async (store, ok) => {
        const res = await store.connections();
        if (!ok()) return;
        book = res;
        if (action === 'add') add();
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
    if (action === 'read')
      return run(async (store, ok) => {
        const result = await store.connections({ action: 'collections', id, version: book.version });
        if (!ok()) return;
        book.version = result.version;
        page = result;
        collections();
      });
  }
  function submit(action, v, f) {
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
      return commit((d) => {
        const [space = '', ...also] = page.spaces;
        for (const row of choices) {
          const key = 'feed:' + row.key;
          const old = d.items.find((i) => i.external === key);
          if (old) {
            if (old.detached) continue;
            old.also = [...new Set([...(old.also || []), ...page.spaces])].filter((k) => k !== old.space);
            continue;
          }
          const i = D.capture(d, row.title, space);
          if (row.start) {
            const start = new Date(row.start);
            D.decide(d, i.id, {
              title: i.title,
              list: 'event',
              date: D.day(start),
              time: start.toTimeString().slice(0, 5),
              minutes: row.minutes,
              space,
            });
          } else if (row.day) D.decide(d, i.id, { title: i.title, list: 'tickler', date: row.day, space });
          i.external = key;
          i.source = link.label;
          i.also = also;
        }
      }, 'Private import saved. No external changes made.');
    }
  }
  return { overview, clear, click, submit, routeFields };
};
