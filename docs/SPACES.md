# Configurable spaces

[Screen plan S27–S32](SCREENS.md) · [Access rules and test matrix](ARCHITECTURE.md) · [Workflow](WORKFLOWS.md)

A **space** is a named home for work owned by one person or one organisation. Either owner can start with zero spaces and create as many as they need. The app ships with no company names, required grouping, reserved colour or fixed list of spaces. A person with no spaces still has a private Inbox, calendar, actions, projects, review and history. **All my work** is a personal view across permitted records. Nobody can grant access to that view as a whole.

## How it feels

- **One person** can keep everything unfiled, create two spaces for Personal and Family, or keep Family as a category in a single space. They can share that category directly with their partner. The partner can pin it under their own label. Neither has to set up a company.
- **One organisation** can have several independently configured spaces, even for the same brand or source account. For example, Harbour Co could create Staff and Restricted. The creator begins with access. A manager can grant one team the Staff handovers and another team the supplier calls. The word “Public” in a name grants no permissions.
- **One person in several teams** can also own personal spaces, see a shared category in another organisation, and have an admin role in a third. Their saved “Calls before lunch” view can span all of these. Another person sees only their own choices and grants.

Use stable IDs. Two organisations can both have a space called Operations. Show the owner and an icon beside ambiguous labels. Within one owner, warn before creating a duplicate display name and let the user choose a distinguishing label. Renaming, recolouring, reordering, nesting a shortcut under a folder and changing a personal alias preserve identity and permissions.

### Choosing a space while capturing

In S05 select a space, leave a note unfiled or create a space inline. Offer only owners for which the actor can create spaces. Preserve the text on cancellation or failure. Start a new space without readers, connectors or publication rules. S28 handles detailed configuration later. Pass the selected space to S09 and check permission again on save.

A teammate may suggest a space by its shared ID only if both people can use it. A matching name in two companies is insufficient. The recipient alone chooses the filing destination. A request gives neither party access to the other’s private work. If access changes, drop the suggestion. A disabled team or removed member closes pending requests. Already filed personal notes remain private.

## What is configurable

| Setting | Owner or authorised manager | Each viewer |
| --- | --- | --- |
| Identity and navigation | Name, description, icon, colour, optional display group, order and archive status | Alias, colour, pins, personal folders, ordering, collapse or hide, home view, navigation shortcuts |
| Structure | Create, rename, order, retire or merge categories, task types and suggested contexts. Define optional fields such as client, text, date, yes/no or choice | Personal contexts and private tags, optional columns, grouping, sort, filters, density and saved views |
| Workflow presentation | Default view, visible sections, shared list labels, templates, review prompts and checklists | Customise labels, pin lists, quick filters, own agenda topics, review schedule and two-minute threshold |
| Capture and dates | Suggested destination, allowed item types, field defaults, normal working hours, zone and reminder suggestions | Choose default personal destination per device, active contexts, buffers, working hours, quiet times and personal reminders |
| Accounts | Approved connector kinds, permitted routing and write destinations | Connect owned accounts, select calendars, mail folders, Jira sites or Go workspaces. Choose display, busy and routing separately |
| Task visibility | Suggest separate manual and automatic defaults. Limit available recipients, publishable fields and eligible automations | Set my own defaults in this space, approve my source rules and decide what each task reveals |
| People | Appoint managers and stewards, define invitations, allowed grant scopes, rights, expiry, guest policy and protected exceptions | Inspect own rights and audience of authorised changes. Leave a share or a team |
| Assistance | Approved AI providers, credentials, feature defaults, ceilings, local model policy and Tally eligibility | Opt out, choose an allowed model, select device speech, adjust suggestions and confirm each timesheet |
| Governance | Permitted export, retention, offline caching, audit and external-sharing restrictions within owner scope | View applicable rules, choose stricter privacy and reset personal overrides |

A custom display label maps to a stable workflow meaning. Calling Waiting For “Replies” still includes it in the weekly check. Hiding a section removes its shortcut. Outstanding commitments remain discoverable in All my work, search and full review. Personal contexts and display groups never drive sharing rules. A space-specific field can be required before publication in that space. A missing field must never prevent a private capture.

### Precedence and scope

1. Start with minimal product defaults. Personal settings apply to the person’s own records. Organisation defaults apply only inside that organisation. Unrelated memberships never participate.
2. Apply space overrides to the appropriate owner’s defaults. Show **Inherited**, **Custom** or **Locked**, the source and the effective value. A policy ceiling, such as disabling external guests, limits all descendants. A local choice can be stricter. Competing restrictions resolve to the most restrictive applicable rule.
3. Apply personal preferences to presentation, routines and how the person publishes their own tasks. A device default can suggest a shared destination. Outside an explicitly selected shared action, quick capture still saves privately. Preview any audience expansion before publication.
4. **Use inherited value** removes just that override. **Reset my view** affects only the caller. Updating defaults changes inheriting settings. Defaults never retroactively publish work, change old deadlines, enable a paid provider, or reassign existing tasks. Show the impact before any migration.

A personal space remains outside employer administration even if its owner administers that employer. An organisation owns its records and appoints content stewards. Show those readers when creating a restricted organisation space. An admin role alone grants configuration rights within its remit and no implicit access to content. Maintain a last-steward safeguard and a separately audited succession process. Where sole personal ownership is required, choose **My own**.

## Task visibility in a public space

Here **public** means shared with the space’s authorised readers. A space can contain both team work and tasks that only their creator can see. Choosing where to file a task and deciding who can read it are separate decisions.

**Example** — a private email about a contract arrives in a mailbox linked to Operations. A rule creates “Check the revised contract with Jo” in your Operations view. Your colleagues see no task, count, activity or notification. You can keep it that way or share “Review supplier terms” with the team and tick **Status**. Colleagues then see just that title and the current status. The email, your own wording, Jo’s name and the deadline stay private.

### Two defaults per person per space

Under **My spaces → Edit → Task visibility**, show the effective value and who set it. Let the organisation or space manager suggest defaults and restrict sharing. Let each person choose a stricter setting or set their own default within those limits. An organisation cannot opt a person's private sources into automatic sharing. Apply changes to new tasks only.

| Origin | Recommended starting choice | Other choices |
| --- | --- | --- |
| **Manual** — a person writes a task in this shared space | **Review first**. Save privately and open the audience preview. Dismiss to keep private | **Only me** skips the prompt. **Share selected fields** preselects the permitted audience and field set. Show the exact result and a labelled confirmation before publication |
| **Automatic** — a rule, connector, recurring job or unattended assistant creates it | **Only me**. Create the task immediately in the owner’s view of the destination | **Review first** adds a private review flag. **Approved rules only** can publish a limited version automatically for explicitly authorised sources. Other inputs stay private |

Private spaces, unfiled work and quick captures start with **Only me**. Deliberately creating a task in a shared space can use that space’s manual default. Opening, editing or clarifying an imported item does not convert it to manual. A forwarded message, a proposed action derived from email or a voice instruction about that message retains the source restrictions. Unknown origin defaults to private.

### Decide what others see

1. In **Visibility** (S11 or S29), show **Only me**, **Selected people or teams** and **Space readers**. Identify the actual audience, including overlapping grants and anyone gaining access. Show a private **Review sharing** filter for pending decisions. A pending task remains usable and can be completed privately.
2. Start with a separate **Shared title**. For source-derived tasks, leave it blank until the user supplies safe wording. Offer individual controls for status, due date, assignee, a separate shared note and permitted custom fields. All optional fields start off unless deliberately included in a saved selection. Never substitute the private title for a missing shared one. Preview exactly what a recipient will see, including the fact that the task exists.
3. Keep the original subject, sender, addresses, message body, attachments, source URL, IDs, transcript, personal notes and private project relationships out of the shared task. A private edit or later email reply cannot overwrite the shared title or note. Label live fields such as status. Suppress completion history, activity, dates and actor details unless separately authorised. A title-only task cannot reveal completion through a move into Done.
4. Confirm the preview or **Keep private**. On an existing share, **Make private** previews lost access and resolves affected assignments before withdrawing the publication. Show any mandatory organisation readers or unresolved rights explicitly. Only show **Only me** when the caller is genuinely the sole reader. Withdrawing access cannot recall information already delivered.
5. A private or pending item stays outside category, type and space grants, including future matches. A selected audience caps those grants. A wider sharing rule cannot add fields or recipients beyond the task’s approved limits. For different spaces, review each destination independently. Changing the default, moving, retagging, retrying a sync or reconnecting an account never widens a saved choice.

### When automatic publication is appropriate

For a dedicated **team intake queue**, the connection owner can approve a rule in S32 for one source collection, filter, destination, audience and exact field template. Show a sample as a recipient, including what the mere appearance of a task reveals. A safe initial template could publish the fixed title “Review intake request” and status only. Require both **Approved rules only** and a current matching approval. Enabling a connector, naming a space Public or setting an organisation default alone is insufficient.

Personal mail and mixed-visibility inboxes always require a deliberate decision on the individual task before sharing. Private, ambiguous or unclassified inputs, stale approvals and changed permissions stay private. A sender, keyword, inferred category or AI confidence cannot establish that an email is safe. When a rule is disabled, stop future publication immediately, show earlier shares for separate review and honour every task-level withdrawal on later syncs.

## Editor and lifecycle

1. **S27 → New space.** Choose **My own** or an organisation where creation is permitted. Start blank or copy a permitted template. The only new required text is a name. Preview the owner, initial content steward and effective readers. Create with no implicit team grant.
2. **S28 → Configure.** Edit the sections above. Save a versioned change, compare effective settings, or discard. Templates copy permitted structure and visual defaults only. Generate fresh IDs. Exclude real values, records, grants, members, aliases, source bindings, automated rules, secret references, budgets and share-enabled defaults.
3. **S32 → Connect sources.** Select one or several destinations for each source. Keep private intake for ambiguous or disallowed routing. Mapping a source makes it available to its owner in those views. Publishing a task or calendar projection requires a separate decision.
4. **S29 → Share.** Pick a space, category, type or item and a person or team. Preview matched current items, future matches, completed history, excluded fields, exceptions, expiry and changes in effective access. Save only against the reviewed versions. Permit a separately scoped calendar grant, including Busy only.
5. **S28 → Retire or merge a classification.** Show affected open and closed records, filters, templates, rules and any newly exposed fields. Choose replacement or leave unclassified. Never turn a retired classification grant into access to every item. Pause conflicting routes and re-preview.
6. **S28 → Move or merge spaces.** Offer a same-owner batch move with a field map, conflicts, changed readers, links, open offers and calendar effects. Re-evaluate every grant. Use resumable version-checked batches and a receipt per item. Stop on changed policy. Preserve IDs and history. Across owners, require both owners’ authority and explicit transfer review. Otherwise offer a limited share if allowed. Private source objects and credentials never transfer with a task.
7. **S28 → Archive.** Preview remaining responsibilities. Resolve or move active commitments, requests, triggers and recurring rules first. Stop new intake, leave unrelated bindings intact and remove the space from active navigation. Preserve permitted history read-only. Restore with a fresh audience and connector review. Purge is a separate, confirmed retention-aware operation. Removing the last space leaves private capture usable.
8. **S30 → Leave or remove.** Resolve stewardship and assigned work. Revoke membership access, explain any surviving direct grants and invalidate saved results. Purge shared caches on reconnect. A personal view retains its own settings and loses unauthorised rows.

## One connection, several audiences

Start at **Connections** (S31) and select an account. In S32 choose one or more inboxes, folders, calendars, Jira projects or Go workspaces. Set common destination spaces, then override individual selections as needed. An empty mapping leaves the source in **All my work**. Busy time is independently selectable per calendar. One event in two spaces blocks time once. Disconnecting that account removes its source previews and overlays without removing other accounts or independently saved personal notes.

Consider one connected mailbox and calendar mapped to both Staff and Restricted. Fetch each selected collection once. Maintain one private source item and one occurrence per event. When the same task is visible in two spaces, use a scoped link to one canonical task. Each projection can expose fewer fields. Joining the other space gives no right to follow the link further. One appointment still uses one slot, and one completion shows once in Done.

| Configuration | What the owner sees | What others see |
| --- | --- | --- |
| Connect both spaces with no grants | Both views show permitted personal overlays. Unified calendar deduplicates them | Nothing from the account |
| Share Staff / Handover with team A and Staff / Supplier with team B | Both slices, one item if they overlap | Each team sees only its approved fields and matching work |
| Grant a colleague Staff / Call by type | Preview any new readers on a later change to Call | The colleague sees eligible calls in Staff only |
| Mark a sensitive Staff call protected | Owner sees the exception and can review existing recipients before applying | Inherited grants are suppressed. Resolve any direct grants and active offers explicitly |
| Grant Busy for one calendar | Private details in the owner’s view | Approved recipients see time occupied without title, source, attendees or task |
| Remove Staff binding | The remaining Restricted mapping continues | Source projections through that binding end. Separately shared derived tasks retain their own grants |

View-only is the initial sharing choice. Default preview covers matching open and future work. Existing completed history needs separate inclusion. A later completion is visible only to current readers authorised for that task’s status. Revocation applies to history, notifications, exports awaiting retrieval, search, AI and MCP. Previously delivered files cannot be recalled. Explain that before export. Offline devices may retain a previously permitted view until expiry or reconnection.

## Implementation and tests

- Keep owner scope, record steward and optional space ID separate. A null space is valid only for private unfiled personal records. Scope categories, types and field definitions by space ID. Scope private preferences by viewer and optional space ID. Keep a canonical workflow key alongside every display label.
- Represent each effective setting with its value, source, lock and revision. Keep organisation policy, space definition, personal view and source binding revisions independent. The server checks the current policy, membership and audience at commit, including offline retries and MCP.
- Run the [task visibility tests](ARCHITECTURE.md#task-visibility-tests) for both creation paths before enabling shared intake.
- Test a blank start, last-space archive, two users with different layouts in one organisation, two same-named spaces across companies, a personal label change, a locked policy, a default reset, a template copy and a concurrent edit.
- Test a category merge that would disclose a completed item, a failed batch move, a private override, a removed guest, a departing steward, two bindings with one busy interval and reconnect after revocation. Verify the [pilot matrix](ARCHITECTURE.md) through web, Windows, Android, HTTP and MCP. Ensure withheld rows cannot leak through names, counts, filters, exports or recommendations.
