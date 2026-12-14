// Explicit, versioned previews. The main list and exports never contain provider secrets.
window.LoopsWorkspace = function (ui) {
  'use strict';
  const {
    act,
    esc,
    card,
    field,
    pick,
    modal,
    flash,
    close,
    edit,
    detail,
    commit,
    destination,
    destinationId,
    stamp,
  } = ui;
  const providers = {
    openai: 'OpenAI',
    claude: 'Claude',
    grok: 'Grok',
    gemini: 'Google Gemini',
    llama: 'llama.cpp · this computer',
    local: 'Ollama · this computer',
  };
  const hints = {
    openai: 'gpt-5-mini',
    claude: 'claude-haiku-4-5',
    grok: 'Grok model ID',
    local: 'llama3.2',
    llama: 'Local model ID',
    gemini: 'Gemini model ID',
  };
  const btn = (action, label, key = '', css = '') => act('ws-' + action, label, '', css, key);
  const inline = (value) => '<div class="inline bottom-action">' + value + '</div>';
  const hint = (value) => '<p class="hint">' + value + '</p>';
  const D = window.Loops;
  const sheet = document.querySelector('#sheet');
  let epoch = 0,
    busy = false,
    board,
    ai,
    plan,
    draft;
  function clear() {
    epoch++;
    busy = false;
    board = ai = plan = draft = null;
  }
  async function run(work) {
    if (busy) return;
    const id = epoch,
      origin = ui.current.store;
    const valid = () => id === epoch && origin === ui.current.store;
    busy = true;
    try {
      await work(origin, valid);
    } catch (e) {
      if (valid()) ui.error(e);
    } finally {
      if (valid()) busy = false;
    }
  }
  // Render live commitments alongside private tasks without duplicating board records in exports.
  const boardRequests = new WeakMap();
  async function commitments(fresh, source, target = document.querySelector('[data-commitments]')) {
    if (!target) return;
    const { store } = ui.current;
    const token = {};
    boardRequests.set(target, token);
    const current = () =>
      boardRequests.get(target) === token && store === ui.current.store && target.isConnected;
    const review = source
      ? act(
          'otherTeam',
          'Review on team board',
          'teams',
          '',
          source.store.tenant,
          'Review ' + source.tenant.name + ' on team board',
        )
      : btn('team', 'Review on team board');
    try {
      const snapshot = fresh || (await (source?.store || store).team());
      if (!current()) return;
      const today = ui.today();
      const which = target.dataset.commitments;
      const list = snapshot.items.filter((p) => {
        const received = p.to === snapshot.me;
        if (which === 'inbox')
          return received && (p.kind === 'request' || (p.kind === 'delegate' && p.state === 'Pending'));
        if (p.kind !== 'delegate') return false;
        if (which === 'calendar')
          return (
            p.state !== 'Done' &&
            p.date &&
            p.date >= target.dataset.from &&
            (!target.dataset.until || p.date < target.dataset.until)
          );
        if (which === 'done') return p.state === 'Done';
        if (which === 'actions') return received && ['Accepted', 'In progress'].includes(p.state);
        if (which === 'waiting') return !received && p.state !== 'Done';
        return (
          p.state !== 'Done' &&
          ((p.date && p.date <= today) || (!received && ['Declined', 'New date proposed'].includes(p.state)))
        );
      });
      list.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
      const headings = {
        inbox: 'Team requests',
        actions: 'Accepted delegations',
        waiting: 'Delegated by you',
        done: 'Completed delegations',
        today: 'Team follow-ups',
        calendar: 'Dated delegations',
      };
      target.innerHTML = list.length
        ? card(
            headings[which] + (source ? ' · ' + esc(source.tenant.name) : ''),
            list
              .map((p) => {
                const other = snapshot.members.find((m) => m.id === (p.from === snapshot.me ? p.to : p.from));
                return (
                  '<div class="stat"><b>' +
                  esc(p.title) +
                  '</b><small>' +
                  [other?.email, p.state, p.date].filter(Boolean).map(esc).join(' · ') +
                  '</small></div>'
                );
              })
              .join('') + inline(review),
          )
        : '';
    } catch {
      if (current())
        target.innerHTML =
          hint('Team updates unavailable' + (source ? ' · ' + esc(source.tenant.name) : '') + '.') + review;
    }
  }
  function teamCard() {
    if (ui.current.store.tenant === 'personal') return '';
    return card(
      'Team board',
      hint('Shared updates, delegated actions and requests from teammates.') +
        inline(
          btn('team', 'Open team board', '', 'primary') +
            btn('request', 'Send a capture') +
            btn('category', 'Share category'),
        ),
    );
  }
  function options(i) {
    return inline(
      (i.list === 'inbox' ? btn('clarify', 'Suggest a next action', i.id) : '') +
        (ui.current.store.tenant !== 'personal' && i.list !== 'trash'
          ? btn('share', 'Share an update', i.id) +
            (!['done', 'event'].includes(i.list) ? btn('delegate', 'Delegate', i.id) : '')
          : ''),
    );
  }
  function aiPanel(info) {
    ai = info;
    const rows = Object.keys(providers)
      .filter((p) => !['local', 'llama'].includes(p) || info.local)
      .sort(
        (a, b) =>
          Number(b === info.active) - Number(a === info.active) ||
          Number(!!info.models[b]) - Number(!!info.models[a]),
      )
      .map((p) => {
        const model = info.models[p],
          active = p === info.active;
        const mark = { openai: 'O', claude: 'C', grok: 'x', gemini: 'G', local: 'Ol', llama: 'L' }[p];
        const controls = info.admin
          ? '<div class="controls">' +
            (model && !active ? btn('activate', 'Use model', p, 'soft') : '') +
            act(
              'ws-config',
              model ? 'Manage' : 'Connect',
              '',
              '',
              p,
              (model ? 'Manage ' : 'Connect ') + providers[p],
            ) +
            '</div>'
          : '';
        return (
          '<div class="model-row"><span class="provider-icon ' +
          p +
          '" aria-hidden="true">' +
          mark +
          '</span><div class="grow"><b>' +
          providers[p] +
          '</b>' +
          (active ? '<span class="live-model">Active</span>' : '') +
          '<small>' +
          esc(
            model || (info.admin ? (isLocal(p) ? 'On this computer' : 'API key required') : 'Not connected'),
          ) +
          '</small></div>' +
          controls +
          '</div>'
        );
      })
      .join('');
    const meters = Object.entries(info.usage || {});
    const missing = info.used - meters.reduce((n, [, v]) => n + v.calls, 0);
    const cost = info.admin
      ? meters
          .map(
            ([name, v]) =>
              '<div class="stat"><b>' +
              esc(name) +
              '</b><small>' +
              v.input +
              ' input · ' +
              v.output +
              ' output tokens · ' +
              v.calls +
              ' responses</small><small>' +
              (v.priced
                ? 'Estimated US$' + Number(v.estimate).toFixed(6) + ' for ' + v.priced + ' priced responses'
                : 'No rates supplied') +
              '</small></div>',
          )
          .join('') +
        (missing
          ? hint(
              missing + ' attempts without recorded token counts. Check provider invoices for actual costs.',
            )
          : '')
      : '';
    const log = (info.log || [])
      .map(
        (v) =>
          '<div class="stat"><b>' +
          esc(v.action) +
          ' · ' +
          esc(providers[v.provider]) +
          '</b><small>' +
          esc(stamp(v.at)) +
          ' · ' +
          esc(v.actor) +
          '</small></div>',
      )
      .join('');
    const personal = ui.current.store.tenant === 'personal';
    const account = ui.current.tenants.find((t) => t.id === ui.current.store.tenant)?.name;
    modal(
      'ws-panel',
      'AI settings',
      hint(
        personal
          ? 'Personal settings. Choose a provider for your private list.'
          : esc(account) +
              ' · ' +
              (info.admin
                ? 'Changes apply to everyone in this organisation.'
                : 'Only the organisation owner can change providers.'),
      ) +
        '<div class="model-list">' +
        rows +
        '</div>' +
        '<div class="usage"><span>Requests today</span><b>' +
        info.used +
        ' of ' +
        info.limit +
        '</b></div>' +
        '<small>' +
        (info.limit === 0 ? 'Requests are paused.' : info.used >= info.limit ? 'Daily limit reached. ' : '') +
        'Resets at midnight UTC.</small>' +
        (cost || log ? '<details><summary>Usage and activity</summary>' + cost + log + '</details>' : '') +
        hint(
          'Takkie shows you what will be sent before each suggestion. Your provider may charge for requests.',
        ),
      '',
    );
  }
  const isLocal = (p) => ['local', 'llama'].includes(p);
  function aiConfig(p) {
    if (!ai.admin || !Object.hasOwn(providers, p)) return;
    const existing = ai.models[p],
      local = isLocal(p);
    const name = ui.current.tenants.find((t) => t.id === ui.current.store.tenant)?.name;
    modal(
      'ws-config',
      providers[p],
      btn('providers', 'All providers', '', 'link back') +
        '<p class="ai-destination">For ' +
        esc(name || 'Personal') +
        '</p>' +
        (local
          ? hint('Lists models installed on this computer. Start ' + providers[p] + ' before connecting.')
          : field(
              existing ? 'API key saved' : 'API key',
              'apiKey',
              '',
              'type="password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="2048" minlength="12" placeholder="' +
                (existing ? 'Leave blank to use the saved key' : 'Paste your ' + providers[p] + ' key') +
                '" ' +
                (existing ? '' : 'required autofocus'),
            ) +
            '<small>Sent to ' +
            providers[p] +
            ' to list models. Saved keys are encrypted.</small>') +
        '<div class="find-models">' +
        btn('discover', existing || local ? 'Refresh models' : 'Find models', p, 'primary') +
        '<small role="status" id="modelStatus"></small></div>' +
        '<div id="modelChoice"></div>' +
        btn('manual', 'Enter a model ID manually', p, 'link manual-model') +
        '<details class="ai-options"><summary>Daily limit' +
        (local ? '' : ' and pricing') +
        '</summary>' +
        field(
          'Daily requests across all providers',
          'limit',
          ai.limit,
          'type="number" min="0" max="500" required',
        ) +
        '<small>Set to zero to pause requests.</small>' +
        (local
          ? ''
          : '<div class="fields">' +
            field(
              'Input USD per million tokens',
              'inputRate',
              ai.rates?.[p]?.input ?? '',
              'type="number" min="0" max="100000" step="any"',
            ) +
            field(
              'Output USD per million tokens',
              'outputRate',
              ai.rates?.[p]?.output ?? '',
              'type="number" min="0" max="100000" step="any"',
            ) +
            '</div><small>Optional. Add both rates to estimate costs.</small>') +
        '</details>' +
        (existing ? btn('forget', 'Remove ' + providers[p], p, 'danger link') : ''),
      'Save and activate',
      p,
    );
    const form = sheet.querySelector('form');
    const invalidate = () => {
      form.querySelector('#modelChoice').replaceChildren();
      form.querySelector('#modelStatus').textContent = '';
      form.querySelector('[type=submit]').disabled = true;
      form.querySelector('[data-action=ws-discover]').className = 'primary';
    };
    invalidate();
    form.elements.apiKey?.addEventListener('input', invalidate);
    form.elements.apiKey?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        discover(p);
      }
    });
    if (existing || local) return discover(p);
  }
  function modelChoice(p, items) {
    const form = sheet.querySelector('form');
    const current = ai.models[p] || '';
    const choice = form.querySelector('#modelChoice');
    const submit = form.querySelector('[type=submit]');
    if (!items) {
      choice.innerHTML = field(
        'Model ID',
        'model',
        current,
        'required maxlength="100" placeholder="' + esc(hints[p]) + '"',
      );
      submit.disabled = false;
      form.elements.model.focus();
    } else {
      const selected = items.includes(current) ? current : items.length === 1 ? items[0] : '';
      choice.innerHTML =
        (items.length > 8
          ? field(
              'Filter models',
              'filterModels',
              '',
              'type="search" autocomplete="off" placeholder="Search by name"',
            )
          : '') + pick('Model', 'model', [['', 'Choose a model'], ...items.map((id) => [id, id])], selected);
      const select = form.elements.model;
      select.required = true;
      const check = () => {
        submit.disabled = !select.value;
      };
      select.addEventListener('change', check);
      form.elements.filterModels?.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim(),
          prev = select.value;
        const candidates = items.filter((i) => i.toLowerCase().includes(query));
        select.replaceChildren(
          new Option(candidates.length ? 'Choose a model' : 'No matches', ''),
          ...candidates.map((id) => new Option(id, id)),
        );
        select.value = candidates.includes(prev) ? prev : '';
        check();
      });
      check();
      if (
        document.activeElement === form.querySelector('[data-action=ws-discover]') ||
        document.activeElement === form.elements.apiKey
      )
        select.focus();
    }
    form.querySelector('[data-action=ws-discover]').className = 'soft';
  }
  function discover(p) {
    const form = sheet.querySelector('form');
    if (!ai?.admin || form.dataset.mode !== 'ws-config' || form.dataset.id !== p || busy) return;
    const input = form.elements.apiKey;
    const key = input?.value.trim() || '';
    if (input && ((!key && !ai.models[p]) || (key && key.length < 12))) {
      ui.error(Error('Enter a complete ' + providers[p] + ' API key.'));
      input.focus();
      return;
    }
    const trigger = form.querySelector('[data-action=ws-discover]'),
      status = form.querySelector('#modelStatus');
    form.querySelector('#error').textContent = '';
    form.querySelector('#modelChoice').replaceChildren();
    form.querySelector('[type=submit]').disabled = true;
    trigger.disabled = true;
    if (input) input.readOnly = true;
    status.textContent = 'Looking for models…';
    return run(async (store, ok) => {
      try {
        const result = await store.ai({ action: 'models', provider: p, key, version: ai.version });
        if (!ok() || !form.isConnected) return;
        if (result.problem === 'credentials')
          throw Error('Check the API key and its permission to list models.');
        if (result.problem === 'busy') throw Error('The provider is busy. Try again shortly.');
        if (!result.items?.length)
          throw Error(
            isLocal(p)
              ? 'No models found. Start a local model, then refresh.'
              : 'No chat models found. Check your account or enter a model ID.',
          );
        modelChoice(p, result.items);
        status.textContent =
          result.items.length === 1 ? '1 model found' : result.items.length + ' models found';
      } catch (e) {
        if (!ok() || !form.isConnected) return;
        status.textContent = '';
        if (ai.models[p]) modelChoice(p);
        throw e;
      } finally {
        if (form.isConnected) {
          trigger.disabled = false;
          if (input) input.readOnly = false;
        }
      }
    });
  }
  async function applyAI(values) {
    return run(async (store, ok) => {
      const info = await store.ai({ ...values, version: ai.version });
      if (ok()) aiPanel(info);
    });
  }
  function previewAI(action, id) {
    const { data, scope } = ui.current;
    const items =
      action === 'rank'
        ? D.matches(ui.availability(), scope).slice(0, 8)
        : data.items.filter((i) => i.id === id && i.list === 'inbox');
    if (!items.length) throw Error('No matching actions. Check your current availability.');
    return run(async (store, ok) => {
      const out = await store.ai();
      if (!ok()) return;
      ai = out;
      if (!out.active || out.used >= out.limit) return aiPanel(out);
      const ids = items.map((i) => i.id);
      plan = {
        action,
        ids,
        scope: action === 'rank' ? scope : '',
        version: out.version,
        listVersion: store.version(),
      };
      const rows = items
        .map(
          (i, n) =>
            '<div class="stat"><b>' +
            (n + 1) +
            '. ' +
            esc(i.title) +
            '</b>' +
            (action === 'rank'
              ? '<small>' +
                i.minutes +
                ' min · ' +
                esc(i.context) +
                ' · ' +
                esc(i.energy) +
                ' energy · priority ' +
                i.priority +
                '</small>'
              : '') +
            '</div>',
        )
        .join('');
      modal(
        'ws-propose',
        'Review AI request',
        hint(
          'Send only the fields shown below to <b>' +
            esc(providers[out.active]) +
            ' · ' +
            esc(out.models[out.active]) +
            '</b>? ' +
            (action === 'rank'
              ? 'The model can select one eligible action.'
              : 'The model can propose a draft next action.'),
        ) +
          rows +
          hint(
            'One request · ' +
              (out.limit - out.used) +
              ' left today. Your list stays unchanged until you act.',
          ),
        'Send for suggestion',
      );
    });
  }
  function suggest() {
    return run(async (store, ok) => {
      const button = sheet.querySelector('[type="submit"]');
      if (button) {
        button.disabled = true;
        button.textContent = ['local', 'llama'].includes(ai.active)
          ? 'Waiting for the local model · up to 2 minutes…'
          : 'Waiting for suggestion…';
      }
      let result;
      try {
        result = await store.ai(plan);
      } finally {
        if (button?.isConnected) {
          button.disabled = false;
          button.textContent = 'Send for suggestion';
        }
      }
      if (!ok() || plan.listVersion !== store.version()) return;
      const { data, scope } = ui.current;
      if (plan.action === 'rank') {
        const i = D.matches(ui.availability(), scope).find(
          (i) => i.id === result.id && plan.ids.includes(i.id),
        );
        if (!i) throw Error('Availability changed. Review your next actions again.');
        return modal(
          'ws-result',
          'Suggested action',
          '<div class="provider"><small>' +
            esc(result.reason) +
            ' · ' +
            i.minutes +
            ' min</small><h3>' +
            esc(i.title) +
            '</h3></div>' +
            inline(btn('inspect', 'View action', i.id, 'primary') + act('close', 'Dismiss')),
          '',
        );
      }
      modal(
        'ws-use',
        'Proposed next action',
        '<blockquote>' +
          esc(data.items.find((i) => i.id === plan.ids[0]).input) +
          '</blockquote>' +
          field('Review or edit this wording', 'suggestion', result.suggestion, 'required maxlength="300"') +
          hint('The original capture stays in your Inbox until you save the decision.'),
        'Use in Clarify',
        plan.ids[0],
      );
    });
  }
  const memberName = (id) =>
    id === board.me
      ? 'You'
      : id === 'all'
        ? 'Team at sharing time'
        : id?.startsWith('space:')
          ? (board.rooms || []).find((r) => 'space:' + r.id === id)?.name || 'Shared space'
          : board.members.find((m) => m.id === id)?.email || 'Former member';
  const recipients = (kind) => [
    ...(kind === 'share' && board.members.length ? [['all', 'All current members']] : []),
    ...(kind === 'share'
      ? (board.rooms || [])
          .filter((r) => r.people.length > 1 && r.people.includes(board.me))
          .map((r) => ['space:' + r.id, 'Shared space · ' + r.name])
      : []),
    ...board.members.filter((m) => kind === 'share' || m.intake).map((m) => [m.id, m.email]),
  ];
  function teamPanel(data) {
    board = data;
    commitments(data);
    const posts = data.items
      .map((p) => {
        const own = p.from === board.me,
          open = p.state === 'Pending';
        let buttons = '';
        if (!own && p.kind === 'request')
          buttons = btn('file', 'Add to my Inbox', p.id, 'primary') + btn('dismiss', 'Dismiss', p.id);
        if (p.kind === 'delegate') {
          if (!own) {
            if (open)
              buttons =
                btn('accept', 'Accept', p.id, 'primary') +
                btn('counter', 'Suggest a date', p.id) +
                btn('decline', 'Decline', p.id);
            if (p.state === 'Accepted') buttons = btn('start', 'Start', p.id);
            if (['Accepted', 'In progress'].includes(p.state))
              buttons += btn('finish', 'Complete', p.id, 'primary');
            if (p.state === 'Done') buttons = btn('reopen', 'Reopen', p.id);
          } else {
            if (p.state === 'New date proposed') buttons = btn('agree', 'Accept date', p.id);
            if (p.state !== 'Done') buttons += btn('reassign', 'Reassign', p.id);
          }
        }
        if (own && p.kind === 'share' && p.grants) buttons += btn('audience', 'Manage access', p.id);
        if (own) buttons += btn('confirm-withdraw', 'Withdraw', p.id, 'link danger');
        const label =
          p.kind === 'share'
            ? 'Shared update'
            : p.kind === 'request'
              ? 'Capture request'
              : own
                ? 'Waiting For'
                : 'Delegation';
        return (
          '<article class="provider"><small>' +
          label +
          ' · ' +
          esc(memberName(p.from)) +
          ' → ' +
          esc(memberName(p.to)) +
          '</small><h3>' +
          esc(p.title) +
          '</h3><small>' +
          [p.state, p.label, p.status, p.date].filter(Boolean).map(esc).join(' · ') +
          '</small>' +
          inline(buttons) +
          '</article>'
        );
      })
      .join('');
    modal(
      'ws-board',
      'Team board',
      hint(
        'Your private list stays separate. Capture requests and delegation offers are ' +
          (data.enabled ? 'on.' : 'off.'),
      ) +
        inline(
          btn('toggle', data.enabled ? 'Turn off requests' : 'Allow requests') +
            btn('request', 'New request') +
            btn('team', 'Refresh') +
            (data.pushKey &&
            (window.LoopsNative?.pushToken || (navigator.serviceWorker && window.PushManager))
              ? btn('push', 'Device notifications')
              : ''),
        ) +
        (board.owner ? inline(btn('room', 'Create shared space')) : '') +
        (board.rooms || [])
          .map(
            (room) =>
              '<div class="stat between"><span>' +
              esc(room.name) +
              '<small> · ' +
              room.people.length +
              ' members</small></span>' +
              (room.template && room.people.includes(board.me) && room.people.length > 1
                ? btn('intake', 'Use template', room.id)
                : '') +
              (board.owner ? btn('room', 'Manage space', room.id) : '') +
              '</div>',
          )
          .join('') +
        (posts ||
          hint(
            'No team posts for you yet. Share a limited update from a task or ask a teammate to send a request.',
          )),
      '',
    );
  }
  function teamAction(action, id, extras = {}) {
    return run(async (store, ok) => {
      await store.team({ action, id, version: board.version, ...extras });
      if (!ok()) return;
      const out = await store.team();
      if (ok()) teamPanel(out);
    });
  }
  function compose(kind, id, text = '') {
    const choices = recipients(kind);
    if (!choices.length)
      return modal(
        'ws-empty',
        'No recipients',
        hint(
          kind === 'share'
            ? 'Invite someone to your organisation first.'
            : 'A teammate needs to allow requests on their team board first.',
        ) + btn('team', 'Team board'),
        '',
      );
    const source = ui.current.data.items.find((i) => i.id === id);
    const title =
      kind === 'request'
        ? 'Capture for a teammate'
        : kind === 'delegate'
          ? 'Delegate an action'
          : 'Share an update';
    modal(
      'ws-compose',
      title,
      pick('Who can see this?', 'to', [['', 'Choose a recipient'], ...choices], '') +
        field(
          kind === 'share' ? 'Separate shared title' : 'Message to your teammate',
          'title',
          text,
          'autofocus required maxlength="300"',
        ) +
        (kind === 'share'
          ? field('Shared category · optional', 'label', '', 'maxlength="60"') +
            pick('Show status', 'status', [['', 'Hide status'], 'Open', 'In progress', 'Done'], '')
          : '') +
        (kind !== 'request'
          ? field(
              kind === 'share' ? 'Shared date · optional' : 'Follow-up date · optional',
              'date',
              '',
              'type="date"',
            )
          : '') +
        hint(
          source
            ? 'Write only what the recipient should see. Your original title, notes, files and source stay private.'
            : 'They can review your message before adding it to their private Inbox.',
        ),
      'Review before sending',
      kind,
    );
  }
  function chooseCategory() {
    const { data } = ui.current;
    const rows = data.items.filter((i) => i.category && i.list !== 'trash');
    const keys = [...new Set(rows.map((i) => i.space + '|' + i.category))];
    if (!keys.length)
      return modal(
        'ws-empty',
        'Share category',
        hint('Set a category on an action in Clarify or Edit first.'),
        '',
      );
    const labels = keys.map((k) => {
      const i = rows.find((i) => i.space + '|' + i.category === k);
      return [k, (data.spaces.find((s) => s.id === i.space)?.name || 'Unfiled') + ' · ' + i.category];
    });
    modal(
      'ws-category',
      'Share category',
      hint('Choose one private space and category. You decide which items and titles to release.') +
        pick('Category', 'key', labels, keys[0]),
      'Choose items',
    );
  }
  function categoryInputs(v) {
    const rows = ui.current.data.items.filter(
      (i) => i.category && i.list !== 'trash' && i.space + '|' + i.category === v.key,
    );
    if (!rows.length) throw Error('No matching items.');
    const inputs = rows
      .map(
        (i) =>
          '<div class="provider"><small>Private · ' +
          esc(i.title) +
          '</small>' +
          field('Shared title · leave blank to skip', 'projection', '', 'maxlength="300"') +
          '</div>',
      )
      .join('');
    modal(
      'ws-project',
      'Select category updates',
      pick('Audience', 'to', [['', 'Choose a recipient'], ...recipients('share')], '') +
        field('Shared category', 'label', rows[0].category, 'required maxlength="60"') +
        hint('Up to 12 updates at once. New tasks will stay private.') +
        inputs,
      'Preview updates',
    );
  }
  function previewTeam(kind, v) {
    if (!recipients(kind).some(([id]) => id === v.to)) throw Error('Choose an eligible recipient first.');
    draft = { kind, id: crypto.randomUUID().replaceAll('-', ''), ...v };
    const room = (board.rooms || []).find((r) => 'space:' + r.id === v.to);
    const target = room
      ? room.name +
        ' · ' +
        room.people
          .filter((k) => k !== board.me)
          .map(memberName)
          .join(', ')
      : v.to === 'all'
        ? board.members.map((m) => m.email).join(', ')
        : memberName(v.to);
    modal(
      'ws-send',
      'Recipient preview',
      hint('To ' + esc(target)) +
        '<article class="provider"><small>From ' +
        esc(ui.current.store.label) +
        '</small><h3>' +
        esc(v.title) +
        '</h3>' +
        (v.extras || []).map((x) => '<h3>' + esc(x.title) + '</h3>').join('') +
        '<small>' +
        [v.label, v.date, v.status].filter(Boolean).map(esc).join(' · ') +
        '</small></article>' +
        hint(
          kind === 'share'
            ? 'This is a snapshot. Later edits to your task stay private.'
            : 'The recipient can decline. No private list access is granted.',
        ),
      'Confirm and send',
    );
  }
  function audience(id) {
    const post = board.items.find((p) => p.id === id && p.from === board.me);
    if (!post?.grants) return;
    const groups = post.grants;
    const audienceOf = (g) => [...new Set(g.flatMap((i) => i.people))].map(memberName).join(', ');
    const remaining = recipients('share').filter(([target]) => !groups.some((g) => g.target === target));
    modal(
      'ws-grant',
      'Manage access',
      '<blockquote>' +
        esc(post.title) +
        '</blockquote>' +
        hint('Can see this update · ' + esc(audienceOf(groups))) +
        groups
          .map(
            (g, i) =>
              '<section class="provider"><b>' +
              esc(memberName(g.target)) +
              '</b>' +
              hint(esc(g.people.map(memberName).join(', '))) +
              (groups.length > 1
                ? hint('After removing this grant · ' + esc(audienceOf(groups.filter((_, n) => n !== i)))) +
                  btn('revokeGrant', 'Remove this grant', id + '|' + g.target, 'danger link')
                : hint('Withdraw the update to remove the last grant.')) +
              '</section>',
          )
          .join('') +
        (remaining.length
          ? pick('Add access', 'to', [['', 'Choose a person or space'], ...remaining], '')
          : ''),
      remaining.length ? 'Preview access' : '',
      id,
    );
  }
  async function devicePush(enable) {
    if (window.LoopsNative?.pushToken)
      return run(async (store, ok) => {
        const token = await new Promise((resolve) => {
          const done = (value) => {
            clearTimeout(timer);
            delete window.receivePushToken;
            resolve(value);
          };
          const timer = setTimeout(() => done(''), 45000);
          window.receivePushToken = done;
          window.LoopsNative.pushToken(enable);
        });
        if (!ok()) return;
        if (!token)
          throw Error('Check notification permissions, connection and Google Play services and try again.');
        await store.team({
          action: 'push',
          endpoint: 'android:' + token,
          enabled: enable,
          version: board.version,
        });
        if (ok()) {
          close();
          flash(enable ? 'Android alerts enabled for this team.' : 'Android alerts disabled for this team.');
        }
      });
    if (enable && (await Notification.requestPermission()) !== 'granted')
      throw Error('Allow notifications in your browser before enabling delivery.');
    return run(async (store, ok) => {
      const registration = await navigator.serviceWorker.ready;
      if (!ok()) return;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription && enable) {
        const raw = board.pushKey.replaceAll('-', '+').replaceAll('_', '/');
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(atob(raw), (x) => x.charCodeAt(0)),
        });
      }
      if (!ok()) return;
      if (subscription)
        await store.team({
          action: 'push',
          endpoint: subscription.endpoint,
          enabled: enable,
          version: board.version,
        });
      if (ok()) {
        close();
        flash(
          enable
            ? 'Device notifications enabled for this team.'
            : 'Device notifications stopped for this team.',
        );
      }
    });
  }
  function click(name, id) {
    const action = name.slice(3);
    if (action === 'push')
      return modal(
        'ws-push',
        'Device notifications',
        hint(
          'Get a generic alert on this device for new requests and delegations, even when signed out. Alerts contain no task, sender or team names. Enable separately in each team. Disable before handing over this device.',
        ) + inline(btn('pushOn', 'Enable on this device') + btn('pushOff', 'Disable for this team')),
        '',
      );
    if (action === 'pushOn' || action === 'pushOff') return devicePush(action === 'pushOn');
    if (action === 'audience') return audience(id);
    if (action === 'revokeGrant') {
      const [post, to] = id.split('|');
      if (confirm('Remove this grant? People with another grant will still see the update.'))
        return teamAction('unshare', post, { to });
      return;
    }
    const { data } = ui.current;
    if (action === 'inspect') return detail(data.items.find((i) => i.id === id));
    if (action === 'ai')
      return run(async (store, ok) => {
        const out = await store.ai();
        if (ok()) aiPanel(out);
      });
    if (action === 'config') return aiConfig(id);
    if (action === 'discover') return discover(id);
    if (action === 'providers' && !busy) return aiPanel(ai);
    if (action === 'manual' && !busy) return modelChoice(id);
    if (action === 'activate') return applyAI({ action, provider: id });
    if (action === 'forget')
      return modal(
        'ws-remove',
        'Remove ' + providers[id] + '?',
        hint(
          'Remove this model and its stored credential for the entire current account or organisation. Revoke the key separately with the provider.',
        ),
        'Remove model',
        id,
      );
    if (['rank', 'clarify'].includes(action)) return previewAI(action, id);
    if (['team', 'request', 'share', 'delegate', 'category'].includes(action)) {
      const typed = sheet.querySelector('[name=title]')?.value || '';
      return run(async (store, ok) => {
        const out = await store.team();
        if (!ok()) return;
        board = out;
        if (action === 'team') return teamPanel(out);
        if (action === 'category') return chooseCategory();
        return compose(action, id, action === 'request' ? typed : '');
      });
    }
    if (action === 'intake') {
      const room = board.rooms.find((r) => r.id === id);
      return modal(
        'ws-intake',
        'Team intake · ' + room.name,
        hint('This posts a shared update to members of this space. Private imports never enter this rule.') +
          '<blockquote>' +
          esc(room.template) +
          ' · ' +
          esc(room.category) +
          '</blockquote>' +
          field('Public wording', 'title', '', 'required maxlength="240"'),
        'Review post',
        id,
      );
    }
    if (action === 'room') {
      const room = board.rooms.find((r) => r.id === id);
      const members = board.members
        .map(
          (m) =>
            '<label class="check"><input type="checkbox" name="recipient" value="' +
            esc(m.id) +
            '" ' +
            (room?.people.includes(m.id) ? 'checked' : '') +
            '>' +
            esc(m.email) +
            '</label>',
        )
        .join('');
      return modal(
        'ws-room',
        id ? 'Manage shared space' : 'Create shared space',
        field('Shared space name', 'title', room?.name || '', 'required maxlength="60"') +
          hint(
            'You remain a member. Only checked members can receive new updates here. Removing a member withdraws their earlier access and their posts here. Adding someone never exposes past posts.',
          ) +
          members +
          '<h3>Optional team intake rule</h3>' +
          hint(
            'Use {title} once. Example — Ticket {title}. On confirmed intake the team board applies the template, assigns the category and routes to this space. Leave blank to disable.',
          ) +
          field('Approved title template', 'template', room?.template || '', 'maxlength="60"') +
          field('Automatic category', 'category', room?.category || '', 'maxlength="60"') +
          (id ? inline(btn('close-room', 'Close this space', id, 'danger link')) : ''),
        'Save shared space',
        id,
      );
    }
    if (action === 'close-room')
      return modal(
        'ws-close-room',
        'Close shared space?',
        hint('All updates in this space will be withdrawn. Private originals remain in their owners’ lists.'),
        'Close shared space',
        id,
      );
    if (action === 'toggle')
      return board.enabled
        ? modal(
            'ws-disable',
            'Turn off requests?',
            hint('Pending capture requests will be removed. Existing delegations stay on the board.'),
            'Turn off requests',
          )
        : teamAction('intake', '', { enabled: true });
    if (action === 'confirm-withdraw')
      return modal(
        'ws-withdraw',
        'Withdraw this post?',
        hint('This removes the team copy. A note already accepted into someone’s private Inbox stays there.'),
        'Withdraw',
        id,
      );
    if (action === 'file')
      return modal(
        'ws-file',
        'Add to my Inbox',
        '<blockquote>' + esc(board.items.find((p) => p.id === id).title) + '</blockquote>' + destination(''),
        'Capture privately',
        id,
      );
    if (action === 'reassign' || action === 'counter') {
      const p = board.items.find((p) => p.id === id);
      const choices = recipients('delegate').filter(([k]) => k !== p.to);
      if (action === 'reassign' && !choices.length) throw Error('No other recipients have opted in.');
      return modal(
        'ws-' + action,
        action === 'counter' ? 'Suggest a follow-up date' : 'Reassign this offer',
        '<blockquote>' +
          esc(p.title) +
          '</blockquote>' +
          (action === 'reassign' ? pick('New recipient', 'to', choices, '') : '') +
          field('Date', 'date', p.date, 'type="date" required'),
        action === 'counter' ? 'Send proposal' : 'Confirm reassignment',
        id,
      );
    }
    if (['accept', 'decline', 'dismiss', 'agree', 'start', 'finish', 'reopen'].includes(action))
      return teamAction(action, id);
  }
  async function submit(mode, v, id, f) {
    if (mode === 'ws-grant') {
      const post = board.items.find((p) => p.id === id);
      if (!v.to) throw Error('Choose a recipient.');
      const added =
        v.to === 'all'
          ? board.members.map((x) => x.id)
          : v.to.startsWith('space:')
            ? board.rooms.find((x) => 'space:' + x.id === v.to).people.filter((k) => k !== board.me)
            : [v.to];
      const people = [...new Set([...added, ...post.grants.flatMap((x) => x.people)])].map(memberName);
      if (
        confirm(
          'Share “' +
            post.title +
            '” including its visible category, date and status? The full audience will be ' +
            people.join(', ') +
            '.',
        )
      )
        return teamAction('shareAlso', id, { to: v.to });
      return;
    }
    if (mode === 'ws-category') return categoryInputs(v);
    if (mode === 'ws-project') {
      const titles = new FormData(f)
        .getAll('projection')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!titles.length || titles.length > 12) throw Error('Enter between 1 and 12 shared titles.');
      const extras = titles.slice(1).map((title) => ({ id: crypto.randomUUID().replaceAll('-', ''), title }));
      return previewTeam('share', { to: v.to, label: v.label, title: titles[0], extras });
    }
    if (mode === 'ws-intake') {
      const room = board.rooms.find((r) => r.id === id);
      draft = { id: crypto.randomUUID().replaceAll('-', ''), to: 'space:' + id, title: v.title.trim() };
      return modal(
        'ws-route',
        'Recipient preview',
        hint(
          'To ' +
            esc(
              room.people
                .filter((k) => k !== board.me)
                .map(memberName)
                .join(', '),
            ),
        ) +
          '<blockquote>' +
          esc(room.template.replace('{title}', () => draft.title)) +
          '</blockquote><small>' +
          esc(room.category) +
          '</small>',
        'Post to shared space',
      );
    }
    if (mode === 'ws-route') return teamAction('intakePost', draft.id, draft);
    if (mode === 'ws-room')
      return teamAction('room', id, {
        title: v.title,
        template: v.template.trim(),
        category: v.category.trim(),
        people: new FormData(f).getAll('recipient'),
      });
    if (mode === 'ws-close-room') return teamAction('closeRoom', id);
    if (mode === 'ws-config') {
      if (busy || !v.model?.trim()) return;
      if (f.elements.apiKey) f.elements.apiKey.value = '';
      return applyAI({
        action: 'configure',
        provider: id,
        model: v.model.trim(),
        limit: Number(v.limit),
        inputRate: v.inputRate ? Number(v.inputRate) : null,
        outputRate: v.outputRate ? Number(v.outputRate) : null,
        key: v.apiKey?.trim() || '',
      });
    }
    if (mode === 'ws-remove') return applyAI({ action: 'remove', provider: id });
    if (mode === 'ws-propose') return suggest();
    if (mode === 'ws-use') {
      edit(ui.current.data.items.find((i) => i.id === id));
      sheet.querySelector('[name=title]').value = v.suggestion;
      return;
    }
    if (mode === 'ws-compose') return previewTeam(id, v);
    if (mode === 'ws-send') return teamAction('send', draft.id, draft);
    if (mode === 'ws-disable') return teamAction('intake', '', { enabled: false });
    if (mode === 'ws-withdraw') return teamAction('withdraw', id);
    if (mode === 'ws-counter' || mode === 'ws-reassign') return teamAction(mode.slice(3), id, v);
    if (mode === 'ws-file') {
      const p = board.items.find((i) => i.id === id);
      const store = ui.current.store,
        version = board.version,
        ref = 'team:' + id;
      await commit(
        (d) => {
          if (d.items.some((i) => i.external === ref)) return;
          const n = D.capture(d, p.title, destinationId(d, v));
          n.external = ref;
          n.source = 'Team request';
        },
        'Saved privately.',
        'inbox',
      );
      if (ui.current.store === store && ui.current.data.items.some((i) => i.external === ref)) {
        try {
          await store.team({ action: 'filed', id, version });
          if (ui.current.store === store) commitments();
        } catch {
          if (ui.current.store === store) flash('Saved privately. Refresh the board to dismiss the request.');
        }
      }
    }
  }
  return { clear, click, submit, options, teamCard, commitments };
};
