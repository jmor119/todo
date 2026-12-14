# Takkie

[![Build, test and release](https://github.com/jmor119/todo/actions/workflows/ci.yml/badge.svg)](https://github.com/jmor119/todo/actions/workflows/ci.yml)

**A FierceSpeed app · Capture it. Know what’s next.**

[Open Takkie](https://todo-c739d.web.app) · [Open the test environment](https://todo-test-3e90b.web.app) · [Release checklist](TODO.md)

**Version 0.3 · pilot.** A working task app for web, Windows and Android. Capture a thought, decide its next action and choose work that fits the time before your next commitment. Start with an empty list. The [delivery checklist](TODO.md) distinguishes working features, tests and release work still to do.

[Product and help](https://todo-c739d.web.app/about.html) · [Privacy](https://todo-c739d.web.app/privacy.html) · [Terms](https://todo-c739d.web.app/terms.html) · [Account deletion](https://todo-c739d.web.app/delete-account.html)

## Run the application

Use Node 22.18 or later in the Node 22 line and Go 1.26. Put the Firebase test web configuration in `private/todo-test-3e90b.json`. It needs the public `projectId`, `appId` and `apiKey` from the registered test web app. Keep Admin SDK credentials outside the repository. The test suites use synthetic accounts and require no private configuration.

From the repository root run

```sh
npm ci --ignore-scripts
npm start
```

Open [the local app](http://127.0.0.1:4173/). On the hosted web app, choose **Continue with Google** to open Google’s account chooser. This grants no mailbox or calendar access. For email sign-in choose **Create account**, verify the email, then sign in. A password must contain at least 15 characters. Every launch starts signed out. Sign-in requires internet access. Local development uses Firebase test accounts and an encrypted local data file. The hosted service, Windows and Android clients need the production API deployment to use production accounts. To try the packaged Windows client against the running local server, run `Takkie.exe --local` from its extracted directory. The test profile is separate from production.

In **Settings → Account**, send a password reset, sign out everywhere or delete your hosted account. Deletion requires a recent login. Transfer ownership of any team with other members first. A global sign-out ends all active sessions and assistant access for this identity on this service. Open clients recheck when focused and periodically while visible. The local pilot and each hosted project are separate.

### Personal work and organisations

When you belong to an organisation, **All organisations** opens by default. Today, Inbox, Next Actions, Projects, Calendar, Waiting For, Done and search include Personal and your organisation lists. Each result identifies its source. Choose **Save in** when capturing or scheduling. The default is Personal. Starting or completing a task updates only its own list. Opening an organisation item takes you to that organisation for details and editing. Choose **All organisations** at the top to return. Team boards, connections, AI, review and backups are managed one list at a time. Use **Refresh** in Settings to reload all visible lists.

**Settings → Organisations** shows each membership and role. Under **Manage** create an organisation or join with an invitation code. Owners can invite a verified email, rename their organisation and withdraw invitations. Let a coordinator manage invitations without access to the AI configuration. To hand over administration, offer ownership in **Manage members**. The next owner accepts or declines from **Manage**. Accepting cancels pending invitations. Members can leave. Export personal work from that organisation first because rejoining creates a fresh list. Give the code to that person privately. Codes expire in 24 hours and work once. Switch organisations from the header. The selected list, spaces, calendar and review are private to your membership, including when you own an organisation. Use **Team board** to allow incoming capture requests, review them privately or accept a delegation. In task details choose **Share an update** to write a separate title, optionally include status, a date or a category and preview the audience. These are snapshots. The original task stays private. Use **Support file** for a small PDF, note, PNG or JPEG. **Source and space links** controls the visible label, linked spaces and whether to ignore repeat imports. The board supports proposing dates, reassigning, starting and completing a delegation. The Inbox, Next Actions, Waiting For and Done views show live team commitments separately from the private tasks when viewing all spaces. Today flags follow-ups due and offers requiring a reply.

Owners can create a **shared space** with a subset of a team. Adding people never releases older updates. Removing someone withdraws their access. A space owner can set up a title template with `{title}` and an automatic category in **Manage space**. Members can use the template after reviewing the resulting title and recipients. No private source is connected to this rule. Choose **Share category** to select one private space and category, write up to 12 shared titles and check the recipient list before sending. In **Manage spaces** choose separate privacy prompts for manual and imported work. Neither choice publishes anything automatically.

### Use voice or an assistant

Open a task title and select **Private voice note** to record, listen and save a short encrypted clip. In browsers with speech recognition, **Capture → Voice command** accepts phrases such as “Start phone Pat” or “Complete book flights”. A progress change needs a matching title and a confirmation. Ambiguous commands become private drafts.

For a desktop assistant, run `node tools/bridge.mjs` as its stdio server while the local app is running. Ask it to call `connect`, open the link yourself and select one list and space. Access is read-only by default and can be revoked under Settings. Add `--write` only if the assistant should be able to change tasks.

The [MCP guide](docs/RELEASE.md#mcp-pilot) describes the local stdio and hosted OAuth endpoints, individual tool scopes and revocation. The browser consent flow, nine tools and access revocation were checked using the desktop bridge on test and production. Individual third-party clients need compatibility checks.

### Connect accounts and review your day

Use **Today → Start guided sweep** to gather loose ends in four passes. **Projects → Plan & checklist** saves planning notes, milestones and checklist progress. **Weekly Review → Review horizons** keeps longer-term goals separate from the task list. Dated next actions can repeat daily, on weekdays, weekly or monthly after completion. Under **Weekly Review → Agendas**, group questions by person or meeting and add an optional date. Turn on an in-app daily check-in under **Settings → Edit preferences**.

If a space needs timesheets, turn on **Offer Tally drafts** in its settings. Choose **Tally draft** on a completed action. Provide actual minutes and review the description. The copyable draft is non-billable. Submission is a separate decision in a client connected to Tally.

**All organisations** accounts for commitments across lists when suggesting actions. Open **Calendar** and choose **Day**, **Week** (Monday to Sunday), **Month** or **Agenda**. Select a date in the grid to see the day’s entries. From a single list, use **Combine my calendars** to include your other lists. Filtering by organisation or space keeps the current calendar date and view. Desktop Week groups appointments by occupied start hour. On a phone, Week lists each day and the appointment times. If a list fails to load, refresh before relying on availability.

**Calendar → Connect calendar** opens Google Calendar setup. Use the private list selector to choose the destination in the combined view. Personal is selected initially. After granting Google access, choose the calendar and select **Sync this calendar**. Repeat for each calendar. For existing connections choose **Manage accounts → Choose source** in that list. If Google shows an unverified-app warning, stop and wait for verification. You can import a calendar file under Connections in the meantime.

**Sync now** in Calendar checks enabled calendars across the visible lists. Updates also run on opening a list and every ten minutes while in the foreground. The status line shows the last check, missing connections, disabled sync, incomplete results or failures. Sync reads the previous calendar month through the next two months. Remote deletions and conflicts need review.

For live connections, open Takkie in a browser. Choose the destination list at the top. **Connections → Add account** lets you choose Gmail or Google Calendar. Select **Next**, continue to Google and approve access. Choose a label or calendar, check private spaces and use **Preview items** to import selected records. Repeat for other accounts. Jira and LiveRem Go require [provider registration](docs/RELEASE.md#account-connections). The first space owns the task. Extra links show the same item without making it public. Enable automatic imports individually. Use **Sync now** or keep the list open for ten-minute checks. Source updates preserve local edits for review. Calendar writes require separate OAuth permission and confirmation of each appointment. Offline task edits are out of scope.

Use **Manage access** to see overlapping sharing routes. Withdrawing one grant leaves other valid grants intact. **Device notifications** under the team board enables generic request and delegation alerts for supported browsers and configured Android builds. Turn them off on shared devices.

### Choose AI assistance

Under **Settings → AI settings**, an individual or organisation owner can configure OpenAI, Claude, Gemini and Grok separately. Choose **Connect**, paste the provider’s API key, then press Enter or **Find models**. Select a model and choose **Save and activate**. Discovery sends no task text and does not save the new key. **Manage** can use the saved key. Enter the model ID manually if your provider cannot list it. Expand **Daily limit and pricing** for optional settings. For a personal list on the local server, Ollama (port 11434) or llama.cpp (port 8081) can run without a cloud key. Start Ollama and choose an installed model such as `llama3.2:3b`. Local requests allow up to two minutes for loading. Choose the active model and set a daily request limit. Zero pauses AI. **Ask AI** on Today compares up to eight matching next actions. **Suggest a next action** in Clarify generates an editable draft. Both show the fields and destination before sending. Normal suggestions run without a model. Admins can enter prices per million tokens to estimate the daily spend from provider-reported usage. The view marks unmetered requests. The estimate excludes discounts and special charges. See [provider setup](docs/RELEASE.md#model-access).

### Work through a list

1. Choose **Capture** or press **C**. Type a thought. Press **Ctrl + Enter** or **Command + Enter** to save to the selected Inbox, or continue choosing a destination. Select **+ New space** to name a grouping now, or leave it unfiled.
2. Choose **Clarify**. Identify a physical action, optional project outcome, context, effort and priority. File information as Reference, incubate it, record a wait or choose Done after doing a two-minute action. **Save for later** preserves partial decisions. Split an Inbox note or merge related ones in the same space. The originals go to Reference.
3. Add a timed appointment under **Calendar**, once or as up to 52 individual occurrences. Change the time or duration for a series, update future occurrences or move a series to Trash. Enable 10-minute reminders in preferences. Notifications require a signed-in tab and browser permission. In **Today**, adjust the time available, context and energy. Press **Ctrl+K** to search. Start, pause, resume, complete or reopen work and inspect its history. Use **Correct finish time** on a completed task to amend the date with a reason.
4. Use **All lists** for Tickler, Someday / Maybe, Trash and Settings. The Weekly Review saves progress across sessions.
5. Under **Connections**, review a selected email subject, import a one-off calendar export, or review [assigned Go tasks](docs/LIVEREM-GO.md). These imports are user-initiated.

**Storage and recovery** — Sessions live in memory and expire after 15 minutes idle or 55 minutes total. Sign out on a shared computer. The offline shell contains no private work. The development server keeps `private/lists.enc` and its separate key file in the same local directory. Protect the OS account and back up both files securely. An administrator with access to both can read local data. The cloud API uses Firestore with version checks. If another device has saved independent changes, confirm the proposed merge. Copy competing edits before using **Refresh**. Exported JSON is plaintext. Restoring a backup replaces the current list after confirmation. Legacy browser and Markdown records stay untouched and are never assigned automatically to a new account.

## Build and test

```sh
npm run build
npm test
npx playwright install chromium
npm run test:ui
cd api
go test -race ./...
```

The automated UI suite exercises the real app, independent of the design walkthrough. [Build, deployment and rollback instructions](docs/RELEASE.md) include Windows and Android packaging, Firebase setup, CI/CD and the local MCP process.

## Try the design walkthrough

Open [the interactive screen walkthrough](docs/screens.html) locally in a browser. Select **Web** for a sample sign-in or **Windows** and **Android** to compare layouts. Try **Why this action?**, **Start → Done**, **Inbox → Clarify**, **Weekly Review** and **Manage spaces → New space**. On a phone, use **Lists** for Review and My spaces. The sample uses fictional data and forgets edits on refresh. GitHub displays the HTML source, so open the local file to interact.

**Try Connections** — choose **Connections** in the sidebar, under **Settings** or in **Lists** on a phone. Capture also has a shortcut that preserves your draft. Everything in the walkthrough is simulated. No sign-in, email, calendar or Go account is contacted.

- **Add email** → Google → choose an account → **Continue**. Select inboxes and folders, choose spaces, then **Connect account → Review items → Capture privately**. Find all connected mail and assigned work under **Inbox → Review sources**.
- **Add calendar** → choose a provider and account → include **Team events** → select two spaces → **Connect account → View calendar**. The 09:50 briefing appears once. Under **Manage → Optional exceptions**, give Team events its own spaces or turn off availability to keep it visible without blocking time.
- **Connect Go → Continue with Go** → choose one or more workspaces → **Connect account → Review items**. Repeat with the second sample account. Each workspace can have its own destination. **Connect Jira** works by site and project.

**Capture for yourself** — type a note, pick an existing space or choose **New space → Create and select**. Save it privately and try **Clarify**. You can also leave it unfiled.

**Capture for a teammate** — choose **Web → Riley Quinn → Capture → A teammate**. In **Service delivery**, select Jamie Taylor, write a note and choose **Review request → Send request**. Sign out and choose Jamie in the same tab. Under **Inbox → From teammates**, choose a space, then **Add to my Inbox** or **Dismiss**. Accepting the note leaves the next action up to Jamie. Use **Teams → View** or **Manage** to choose who may send you captures. Refresh resets both accounts.

**Personal settings and teams** — select **Settings** or the gear in the header. Edit the display name, calendar buffer or Weekly Review reminder, then check **Today**. **Reset password** walks through a simulated email and reset link without collecting credentials. Choose **Manage teams** to accept or decline invitations, create a personal or company team, invite a sample contact and manage roles. **Teams** and **Settings** also appear under **Lists** on a phone.

**Try task privacy** — on Today or under Lists choose **Task visibility → Simulate private email → Edit visibility**. Choose **Alex only**, enter a shared title, then compare Alex’s and Sam’s previews. **Edit defaults** lets you change how new manual and automatic tasks are handled in that space.

## Start here

| Question | Document |
| --- | --- |
| Where do I connect an account? | [Web sign-in, connections and capture walkthroughs](docs/SCREENS.md#the-everyday-experience) |
| Which screens will we build? | [39 screens and guided steps, platform layouts and test journeys](docs/SCREENS.md) |
| How does the book translate into decisions? | [Processing diagram, weekly review and chapter guide](docs/WORKFLOWS.md) |
| Will my team see tasks created from email? | [Defaults, per-task fields and automatic rules](docs/SPACES.md#task-visibility-in-a-public-space) |
| Can I design my own spaces? | [Personal and organisation configuration, sharing and lifecycle](docs/SPACES.md) |
| What will we build first? | [Product plan, name and milestones](docs/PLAN.md) |
| How much will it cost to run? | [Cost comparison and usage assumptions](docs/COSTS.md) |
| Who can see a task, a calendar event or an AI suggestion? | [Access model and technical design](docs/ARCHITECTURE.md) |
| How will the Go Tasks board connect? | [OAuth, workspace selection and sync tests](docs/LIVEREM-GO.md) |
| How should Claude help? | [Project instructions](CLAUDE.md) and [example prompts](CLAUDE_COMMANDS.md) |

## Planned full experience

1. **Capture** a fragment, a voice note or a selected message into a private Inbox.
2. **Clarify** the outcome and the next visible action. Do a short action now, delegate it, keep it ready, or choose a date when the date matters.
3. **Review Today** across every selected account. See fixed commitments, follow-ups and a suggested action that fits your context, time and energy.
4. **Start or finish** an action. Starting is optional. Done records who finished it and when. Review the history by day, category or project.
5. **Review weekly** to find stalled projects, overdue handoffs and ideas worth activating.

Start without a space or create your own. Each organisation manages its own spaces. One account can supply several private or shared spaces. Connecting a calendar grants the owner a view of events. Sharing a category gives a named person or team access only to eligible tasks and their approved fields. Personal email can create tasks in your view of a shared space without revealing them to anyone else. These are separate permissions.

## Implementation and planned services

The pilot uses one web interface, a Windows WebView2 host and an Android WebView host. The Go service targets request-billed Cloud Run, with Firebase Authentication, Firestore and Hosting separated by environment. Firebase email authentication is configured. Both hosted environments have passed two-account isolation, delegation, Firestore, sign-in and MCP checks. Email verification and password recovery were exercised in test. The local MCP process and hosted MCP pilot each expose one authorised space. Remote client compatibility remains unverified. Core recommendations require no paid AI calls. Model requests are opt-in and subject to a daily cap.

The [product and help page](https://todo-c739d.web.app/about.html) lives with this app. The separate FierceSpeed site in Chronological is unchanged. All three clients use the same service and account. Use **Takkie** on every screen. The Android application ID remains com.fiercespeed.closingtheloops for updates. The custom domain is pending.

## Existing records

The original Markdown lists, dashboard, templates and time logs remain local. Git excludes them alongside credentials, recordings and exports. To import a checklist, switch to Personal and choose **Settings → Choose checklist**. Review unchecked Markdown tasks, select individual titles and confirm. The importer skips duplicates and completed items. It leaves your files unchanged. Use synthetic data in source, tests, issue reports and screenshots.

[Source repository](https://github.com/jmor119/todo)
