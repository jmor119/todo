# Closing the Loops · product and delivery plan

Planning baseline, 13 December 2026. The product name, estimates, provider order and release paths are proposals. This plan assumes one developer working from New Zealand.

**Implementation update** — the [delivery checklist](../TODO.md) records the private pilot and open work. The working app shares a web interface between browsers, Windows WebView2 and Android WebView. The private pilot requires verified email sign-in. It supports personal lists and multiple organisation memberships with private data per member. The milestone estimates below describe the original scope and need review against actual delivery. [Release guide](RELEASE.md)

**First goal** — open one screen, see everything that genuinely constrains the day, choose a next action and capture anything new before it slips away. A partner, colleague or assistant sees only what the owner has chosen to share.

**First release decision** — prove the private workflow locally on Windows and Android, then include the full signed-in web app in the first synced pilot. Add a unified calendar and safe sharing before automating inbox ingestion. Both a Go function and a Go service can run cheaply in the Firebase project's Google Cloud environment. Start with one Go service and measure the test project. [Cost comparison](COSTS.md) · [Technical design](ARCHITECTURE.md)

[Screen inventory](SCREENS.md) · [Interactive walkthrough](screens.html) · [Book-to-app workflow](WORKFLOWS.md) · [Space configuration](SPACES.md)

### Working name

Use **Closing the Loops** by FierceSpeed on the website, sign-in and proposed store listing. **Loops** fits a launcher label. The plural recognises all the unfinished commitments competing for attention across life and work (PDF pp. 40, 261, 356). Completing a task is one way to close a loop. A reliable handoff or a deliberate decision to let something go can resolve one too.

**Close the Loop** is a punchier command for a single item. **Open Loops** describes the inventory but leaves the emphasis on unfinished work. Closing the Loops best conveys the benefit. Use **Done** for the action button so the meaning stays clear. Keep the repository, Firebase identifiers and proposed /todo path independent of branding. Check name availability before publication.

## 1. How a day should work

Imagine an 08:30 work call, a private appointment at 10:00 and a family pickup at 15:15. Today merges those calendars in the user's time zone. A colleague looking at the shared work space sees the work task. The private appointment may affect the owner's availability without disclosing its title or existence to that colleague.

At 09:37 the user has a phone, low energy and 18 usable minutes after a five-minute buffer. Today offers “Call the supplier to confirm delivery”, an existing ten-minute phone action, and explains why it fits. A 45-minute document review stays on Next Actions. One tap starts the call. If the supplier owes a reply, the user records who owes what and when to check. When the reply arrives, the user can close the handoff and choose a new action for the project.

At the end of the day, Done shows completed actions by local date, including those finished without using Start. The user can review the week in one place or share a report limited to an authorised audience.

### Applying Getting Things Done

Based on David Allen, *Getting Things Done*, revised edition (2015), reviewed across all 15 chapters. Page references below are viewer positions in the supplied 402-page PDF. See the [full decision tree, chapter mapping and review sequence](WORKFLOWS.md).

| Step | What the user does | Design rule | PDF pages |
| --- | --- | --- | --- |
| Capture | Type, dictate, record or share an item into Inbox. | One field suffices. Confirm durable save before enrichment. Preserve the original separately. | 53–62, 138–166 |
| Clarify | Decide whether anything needs doing. Describe the next observable step. | Discard, file as Reference or incubate in Someday/Maybe when there is no action. For actionable work, do it, delegate it or defer it. | 63–66, 167–186 |
| Organise | Pick an outcome, responsibility, context and appropriate list. | Track multi-step outcomes as projects. Keep project support material and possible future steps out of ready actions. | 67–79, 187–242 |
| Reflect | Look at today's calendar and actions, then run a fuller weekly review. | Review past and future events, promises, active projects, checklists and dormant ideas. Save progress across devices. | 80–82, 242–254 |
| Engage | Pick something feasible now. | Apply context, available time, energy and priority in order. Give the final choice to the person. | 83–87, 255–278 |

A routine bill payment may need one action. “Move house” needs an outcome and supporting steps. For more complicated projects, offer prompts for purpose, successful outcome, ideas, organisation and next actions. Keep these optional. The project review should surface stalled outcomes and let users park them deliberately. See PDF pp. 88–115 and 279–292.

### Clarification and scheduling rules

- Ask “What would done look like?” and “What is the next thing you can do?” Trace vague answers back to a prerequisite or a deliberate reconsideration date. Save interrupted processing at the current question. An action can stand alone or belong to a project. Allow parallel actions when they are independent.
- If the action takes roughly two minutes and can be done now, offer **Do now**. Keep an optional short-actions filter and a user-chosen processing window for interruptions or heavy mail days. Avoid creating dozens of tiny calendar events.
- Keep a real due date, an earliest start, a follow-up reminder and a booked time block as separate fields. Keep date-only commitments on their original local day. Allow a day-specific note on the calendar even if there is no task.
- When a block is requested, merge busy intervals across selected accounts, honour work hours, time zone, travel, buffers and existing commitments. Offer up to three openings and show the target calendar and visible title. Recheck before saving. A missed block returns the action for review. A deadline stays fixed. Voluntary focus blocks are a separate, optional layer.
- If a calendar is stale, show its last successful sync, let the user refresh, and describe the opening as unverified. A disconnected calendar must never silently become free time.
- Allow recurring actions, checklists and reminders tied to a date or a previous completion. A recurrence gets its own completion history. Let the user choose this occurrence or the series when editing.

### Review and reminders

**Morning** — review fixed commitments, due ticklers and day-specific information, followed by overdue follow-ups, unprocessed Inbox items and the best feasible actions. Let the person set working hours, energy, a context and an optional daily intention. Show the next meeting and the usable gap. Make a new commitment easy to capture from any screen.

**While working** — support Start, Pause, Resume, Complete, Undo and Reopen. Show work already in progress and let people finish without having started. A second start can offer to pause an existing action. Keep today's progress when interrupted. Never calculate chargeable hours from elapsed calendar time.

**Weekly** — gather loose ends, empty collection points and sweep memory. Check Next Actions and paused work, the past two to three weeks and the upcoming calendar, Waiting For, projects and checklists. Then revisit Someday/Maybe and capture new ideas. Flag projects missing a ready, waiting or dated step. Capture new ideas. Save a review checkpoint and offer a local reminder at the chosen time. Offer an optional review of responsibilities every one to three months and higher horizons as needed.

## 2. Organising people and work

| Concept | Example | Meaning |
| --- | --- | --- |
| Person | One account across browser, laptop and phone | Owns the all-spaces view, private Inbox and connections |
| Organisation | Harbour Co | Optional administrative home for teams, policy and billing |
| Team | Operations, Family or a second company | A person can belong to several teams in several organisations |
| Space | Harbour Co Private and Harbour Co Shared | Independent audiences and settings, even inside one company |
| Category | Family, client work, Personal | User-defined group of work in a space, optionally shared |
| Type | Approval, appointment, incident | Reusable classification that can grant access within a chosen space |
| Context | Phone, home, errands, at computer | Helps choose actions without granting access |
| Connection | One work mailbox and its calendars | A private account connection can feed several spaces |
| Project | A specific outcome with multiple steps | Brings actions, plans, reference and handoffs together |

Start without any prescribed spaces. Each user and organisation can create and configure their own, including multiple instances within a company. All names in the examples are fictional fixtures or user-provided illustrations. A space called “Public” still requires explicit grants. Separate personal preferences from owner settings and policy. See [configuration, inheritance and lifecycle](SPACES.md).

**Task visibility** — each user can set independent defaults for manual and automatic tasks in each shared space. Start manual tasks at **Review first** and automatic tasks at **Only me**. A private email can generate an action in the owner’s space view without becoming a team record. Choose the audience, shared wording and visible fields on each task. [Task visibility and approved automation](SPACES.md#task-visibility-in-a-public-space)

**Sharing** — choose a space, category, type or individual item. Choose a person, team or both. Preview the audience, permission, matching open and completed items, future matches and protected exceptions. Default to view-only and eligible open plus future matches, subject to each task’s publication decision. Offer history separately. Show the effect of changing a classification before saving. A private override blocks inherited access. Sharing a Family category with a partner requires no family team.

**Capture for yourself or a teammate** — keep the active space, choose another, leave the note unfiled or create a space without leaving Capture. Each recipient chooses whether a team may send them notes. New teams start with this off. A current member can send plain text to one willing teammate and suggest a space both can use. The recipient can review the request, file privately in any of their spaces, leave it unfiled or dismiss it. The sender can withdraw a pending note. A closed request reveals no outcome or filing details. Use delegation when a commitment or tracked reply is needed.

**Delegation** — name the recipient, requested result, optional due date and next check-in. For a private item, offer a minimal task share with an audience preview. The recipient can accept or decline. On acceptance it appears on their list and the sender's Waiting For list. A decline or revoked grant returns it for a decision. An external contact can be recorded as a private follow-up without sending anything.

**Personal settings** — open the profile from the header on all three platforms. Personal preferences span spaces and include the display name, calendar buffer and review schedule. Offer password recovery for password accounts, provider guidance for social sign-in and a list of signed-in devices. Show new team invitations and link to Teams.

**Teams** — start with invitation-only membership. Show invitations addressed to the current identity, the inviter, organisation and offered role. Let people accept or decline. A person can start a family or personal team without creating a company, or create a team in an organisation where permitted. No tasks are shared by creating a team.

**Team administration** — owners manage teams, invitations, role changes and ownership transfer. Administrators manage approved providers, key rotation, budgets, default contexts, available connectors and retention policy. Administrators can inspect access grants and operational events within their remit. Content access follows explicit grants. A person leaving a team loses those grants, with independent personal access evaluated separately.

## 3. App layout and interaction

The [screen plan](SCREENS.md) specifies 39 destinations and guided steps with platform layouts, transitions, failure states and acceptance journeys. [Open the sample walkthrough locally](screens.html) to compare layouts.

Use a restrained FierceSpeed visual style with Inter, light neutral surfaces, dark green navigation, coral accents for primary controls, generous spacing and legible icons with text. Use colour plus a label for each source. Show the active audience beside every capture and share action. Support dark mode, high contrast, keyboard navigation, focus order, screen readers, text scaling and reduced motion.

### The signed-in web app

People can open the app in a browser without installing anything. **Open web app** on the FierceSpeed product page leads to a separate Firebase Hosting site. A returning user signs in to the same account and sees Today across their authorised spaces. Provide Google, Microsoft and email access, explicit account linking, recovery, device revocation and sign-out. An invitation opens only after verifying its intended recipient.

Deliver the same daily work, search, history, connections, review, teams and administration in the browser as each feature ships. Use responsive layouts, accessible keyboard support and refreshable links with permission checks. Keep the browser online-first for the pilot. Show unsaved changes and retry explicitly after a network interruption. Clear personal state on sign-out. The installed apps also support offline capture and review.

| Surface | Windows and wide web | Android and narrow web |
| --- | --- | --- |
| Today | Navigation rail, agenda and action list, detail pane on demand | Single scrolling agenda with the suggested action near the next opening |
| Capture and Inbox | Keyboard triage, in-app capture shortcut and optional microphone. Windows adds a global shortcut | Text and recording where available. Android adds a share target and offline drafts |
| Calendar | Day, week and agenda, source toggles, drag to propose a block | Agenda and day view, tap a gap to choose an action |
| Lists | Next Actions, In Progress, Waiting For, Projects, Someday/Maybe, Reference, Done | Bottom navigation for Today, Inbox, Calendar and Lists, global capture button |
| Review and settings | Guided review, grants, accounts, team admin and audit history | Same permissions, concise review steps and accessible settings |

Calendar, To Do and Done are projections of the same records. Filters include date, person, space, category, type, project, source, context, time and energy. Done defaults to the user's own completions. Group by day and show local time, actor, optional first start and any corrections. A history view retains prior completions after reopening. Shared reports recheck access at export time.

## 4. Integrations and assistance

- **Connections.** Open from navigation, Settings, Capture, Inbox or Calendar. Adding email, calendars, Go or Jira has two steps. Choose the provider and account, then select inboxes, folders, calendars, workspaces or projects and their destination spaces. A shared default can be overridden for each collection. The private review list shows origin and any prior capture. Manage, pause, resume or disconnect a single account independently. Linking a source never publishes it.
- **Calendar first.** Start with Google Calendar and Microsoft 365. Add several accounts from each, select calendars, map them to multiple spaces and choose which affect availability. Support read-only calendars and explicit write destinations. A source shown through two spaces occupies one slot.
- **Mail.** Begin with deliberate message capture from Gmail or Outlook via share, paste or a link. Add account-specific rules for starred, flagged or labelled items after provider review. Keep the original mail private. Allow private task creation in a mapped space. Personal and mixed mail require a separate sharing decision for each task. Dedicated team intake can publish an approved template under an explicit source rule.
- **Jira and Go.** Bring selected assigned work into Inbox with a private source link and status. Add write-back by provider capability, with previews and conflict handling. Allow multiple accounts, sites and organisations. For [Go](LIVEREM-GO.md), use workspace-specific consent and discover the authorised tools. Begin with assigned Tasks board items and validate the deployed host and schemas in test.
- **AI.** Use a local ranking rule first. Offer xAI Grok, OpenAI, Anthropic Claude and an OpenAI-compatible local endpoint in the style of Pipe Up. Admins can add multiple named credentials and choose models by purpose. Keep team costs and data separate. AI suggests and explains. A person commits changes.
- **Voice.** Capture raw audio or use dictation. Show the transcript, intended operation, account and audience. “Done with the quote” can close a uniquely identified action after confirmation. Ambiguity becomes a private draft. Use device processing where supported, with explicit permission for cloud transcription.
- **MCP.** Expose the same task, calendar, history, review, sharing and administration operations through scoped tools. Test Claude, a Grok client with MCP support, and Copilot individually. Publish the supported client and transport matrix with setup examples.
- **Tally.** Offer an opt-in timesheet flag at space or category level, overridable per item. When completing enabled work, offer a draft entry in a mapped Tally project. Require confirmed duration and allow dismissal. Keep tracking and reporting in Tally.

## 5. Delivery order for one developer

Effort is in focused developer-weeks, including tests and documentation. The ranges are planning estimates. External approvals, tester recruitment, provider responses and verification of the Go connector affect calendar dates.

| Milestone | Effort | Release condition |
| --- | ---: | --- |
| 0. Verify cost and platform choices | 1–2 | Verify project regions, billing, identity providers and release accounts. Prove browser sign-in, responsive layouts, Windows sign-in handoff, Android offline capture and a test-only Go request. Measure cold starts, storage and egress. |
| 1. Private daily workflow | 3–5 | Each installed app independently supports private capture with inline space creation or no spaces, all clarification outcomes, project plans, local calendar, review, action history and export. Import a synthetic Markdown list twice without duplicates. |
| 2. Signed-in web app, private sync and releases | 3–6 | Deliver the full M1 workflow in a responsive browser client. Google and Microsoft social sign-up, linking, provider recovery guidance, password-account reset and device revocation work. Changes across web, Windows and Android survive conflicts and retries. Sign-out and browser Back reveal no prior user data. CI deploys a tested revision to the test project. Install Windows and Play internal builds. |
| 3. Unified calendar | 3–5 | Connect two organisations and a personal calendar. Map a source twice, handle recurrence, DST, cancellations and disconnected accounts. Confirm one conflict-free write to the chosen destination. |
| 4. Teams, capture requests and delegation | 4–7 | Verify opt-in, private filing, dismissal, withdrawal, team exit and duplicate prevention. Test organisation space configuration, personal overrides, templates, lifecycle, independent task defaults and recipient previews. A partner sees Family only. Two work teams see different slices from one source. Test grants, exceptions, transfers, acceptance, revocation, Done, reports and offline behaviour. |
| 5. Work sources | 3–6 | Deliver selected email capture, Jira and a contract-tested Go Tasks adapter. Prove two accounts with colliding source IDs, private intake and opt-in publication from a dedicated queue. Release restricted mail sync only after its cost and approval review. |
| 6. Voice, AI and MCP | 4–7 | Verify the four provider paths, spend limits, private fallback, microphone denial, scoped tool parity and per-client compatibility. Exercise hostile imported content and disconnected providers. |
| 7. Release and operations | 2–4 | Test restore and rollback, publish privacy and deletion routes, verify web upgrades and session expiry, Windows signing, Play testing and release evidence. Enable optional Tally handoff when the core workflow is stable. |

The first offline pilot is **4–7 weeks** including verification. A synced pilot with a unified calendar is **10–18 weeks**. The complete sequence is **23–42 developer-weeks** before external delays. These estimates add 1–2 weeks each for the signed-in browser client and team intake, assuming shared screens and one backend. Re-estimate in milestone 0 after testing the core flow. Start with simple lists and notes for planning and horizons. Sequence complex field editors, bulk moves and shared configuration after the basic flows work. Begin consent and store preparation early. A solo developer can pause after any release condition and still use the delivered workflow.

### Existing records and adoption

Preview the local company checklists, skipping empty boxes and preserving completed items. Treat older priority headings as import metadata. Ask the owner to clarify old open items. Use the company list as the primary record and show dashboard discrepancies separately. A historical checkbox without a timestamp belongs in “Completion date unknown”. Preserve relative paths and a local import ledger to make retries safe. Offer undo for an import batch without deleting later edits. Keep historical time logs out of the task import. Export the user's authorised records as JSON and readable Markdown before a migration.

### Pilot questions

Measure time to capture, duplicate imports, projects missing a next step, failed syncs, stale suggestions, unexpected sharing and actual spend by service. Run the pilot through two weekly reviews. Ask whether the recommendation helped, which short actions were better batched and when the calendar felt crowded. Use that evidence to choose the default reminder cadence and whether automatic focus blocks deserve a later experiment.
