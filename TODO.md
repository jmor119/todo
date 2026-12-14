# Takkie delivery checklist

A check means implemented and verified at the level stated. Open items include required release evidence. Update this file with each change. The screen IDs are in [the inventory](docs/SCREENS.md).

## Daily workspace UX review

- [x] Compare a realistic working day at 1280 × 720 and 360 × 800, including appointments across four lists. Keep the first meeting visible with the next action.
- [x] Keep the selected date, calendar view and task list when switching spaces. Group concurrent starts without overlapping their controls.
- [x] Add a quick capture keyboard shortcut and direct settings, Google Calendar and Gmail shortcuts. Test the private destination before saving.

## Foundations and daily work

- [x] Design the flow, privacy model, screen inventory, Go connector and cost comparison.
- [x] Exercise the fictional walkthrough, including its team and connector simulations.
- [x] Build a responsive application with verified sign-in and no sample data.
- [x] S01–05, S27–28, S36. Start privately, capture from any screen, create spaces inline and change preferences.
- [x] S07–09, S15, S18–20. Clarify into actions, short completions, waiting, someday, reference, tickler and trash.
- [x] S04, S10–14. Recommend existing actions, track progress, projects and completion history.
- [x] S23–26. Date-specific work, agenda, scheduling, search and weekly review.
- [x] S03, S14, S21–22. Resume a four-pass sweep. Plan projects with a next step and checklist. Save four levels of longer-term focus in Weekly Review.
- [x] S17. Group agenda topics by meeting or person. Add an optional calendar date and open Agendas from Weekly Review.
- [x] Keep the offline shell free of tasks and credentials. Ignore old browser data on sign-in. Encrypt local server records at rest. Exports are plaintext.
- [x] S37. Implement JSON export, validation and confirmed restore.
- [x] S37. Preview a Markdown checklist in Personal and import selected unchecked items. Verify filtering and duplicate suppression with synthetic files.
- [x] S37. Closed without import at the owner’s request. No legacy task data belongs in the application.

- [x] S03, S24, S30, S36. Open All organisations by default for multiple lists. Combine private work, timed commitments, due delegations and search. Label sources, scope saves to one list, show failed reads and clear data after membership changes. List memberships and roles in Settings.

## Accounts, collaboration and sources

- [x] Require verified Firebase email sign-in, support registration, verification resend, password reset, expiry and sign-out.
- [x] Register test and production Firebase web clients. Enforce the password policy and email privacy, disable anonymous sign-in and set branded account email sender names.
- [x] Isolate personal and organisation lists by verified identity and current membership. Include organisation creation, owner management, single-use invitations, joining and removal.
- [x] Prepare the project-scoped Resend SMTP configuration helper and test it with synthetic credentials.
- [x] Support reading a dedicated key from outside the repository and updating only Secret Manager. Cover project checks, repeat runs, invalid input and conflicting keys in nine automated tests.
- [x] Verify Resend SMTP authentication over TLS, configure both Firebase Auth projects and confirm branded relay settings and protected GitHub environment secret metadata for test and production.
- [x] Store and verify `SMTP_PASSWORD` in both Google Secret Manager projects. The [gcloud setup](docs/RELEASE.md#account-email) read back both versions and matched them to the supplied key.
- [x] Confirm delivery of verification and reset emails to the signed-in owner's temporary test alias. Apply both delivered codes, sign in with the new password and remove the test identity.
- [x] Implement private email subject capture, one-off iCalendar import and in-browser dictation with consent.
- [x] Read assigned Go board tasks through a command-line importer, with scope, schema, pagination and duplicate tests using synthetic records.
- [x] Implement nine local stdio MCP tools, default read-only access, one-space filtering and explicit opt-in writes. Check isolation with simulated API responses.
- [x] S02. Implement Google web sign-in for configured environments. Check email fallback in a simulated browser.
- [x] S33. Preserve a draft on stale saves. Offer confirmed reconciliation of independent records. Reject overlapping appointments and same-record conflicts.
- [x] S02, S33, S36. Implement reset from Settings and invalidate earlier sign-ins and paired clients across a service. Verify the cutoff and subsequent sign-in in automated tests.
- [x] S33. Offer per-field resolution of compatible edits to one item. Reject simultaneous workflow changes, changes to linked records and scheduling conflicts.
- [x] S02, S36. Require a recent Firebase session for deletion. Check ownership and purge private records and membership access.
- [x] S02, S36. Configure Firebase-managed Google login independently in test and production. Verify authorisation URLs and hosted account deletion.
- [ ] Verify sign-in completion with a real Google account, including a returning user. The automated browser check stops before selecting an account.
- [x] S29–30. Opt in to team requests, preview the recipient, file or dismiss a request privately and share an explicit title with optional fields. Verify rejoining does not restore earlier access.
- [x] S27–30. Named shared spaces with explicit members, separate manual and import privacy prompts, and batch category updates with per-item titles. Verify changes to membership and atomic submission.
- [x] S29–30. Rename the organisation, withdraw a pending invite, offer or decline ownership, transfer administration on acceptance and allow members to leave. Verify revoked access with Go tests.
- [x] S29–30. Owner-assigned invitation coordinators and approved title templates with automatic category and space routing for confirmed team intake.
- [x] S16. Delegate on a private team board, accept or decline, propose and agree follow-up dates, reassign and track progress.
- [x] S16. Surface incoming requests, accepted actions, waiting items, completions and due follow-ups from one team record in the main lists.
- [x] S16. Add opt-in, private incoming request alerts while the team is open and generic daily or weekly reminders in a background tab.
- [x] S16. Reconcile overlapping grants. Test revocation, recipient privacy, opt-in Web Push and endpoint retirement.
- [ ] S16. Test a real browser and Android device with notification permission, closed-app delivery and opt-out.
- [x] S24–25. Combined private calendar across memberships with visible Day, Week, Month and Agenda controls. Check enabled sources on open and from Calendar, including pagination, private writes and disabled calendars. Add category search, repeating next actions, matching alternatives and review prompts.
- [x] S31–32. Implement OAuth for multiple accounts, server-side encrypted grants, per-collection private space mappings and bounded mail, calendar, Jira and Go previews. Test with simulated APIs.
- [x] S24–25, S31–32. Implement opt-in periodic online sync, repeat-event identity, private import, local conflict checks and confirmed Google Calendar writes. Test using simulated providers.
- [x] S31–32. Enable Google source callbacks in test and production and pin each project's server secret. Show eligible services, let users grant access separately and open source selection after approval.
- [ ] S24–25, S31–33. Register LiveRem Go and Jira clients and run the [provider acceptance checks](docs/ACCEPTANCE.md).
- [ ] S31–32. Verify live site and workspace isolation, refresh, grant expiry and revocation against real providers.
- [x] S34. Implement owner-managed encrypted OpenAI, Claude, Gemini and Grok profiles, personal local Ollama and llama.cpp, a daily attempt cap, request previews, next-action selection and draft clarification. Test with simulated responses.
- [x] S06. Save separate encrypted task recordings, review speech commands and request microphone permission on Android. Check audio isolation, type restrictions and confirmed command matching with synthetic data.
- [x] S35. Implement a scoped remote MCP pilot, OAuth consent and revocation, six read tools and three opt-in writes. Test code replay, private scopes, request idempotency, team removal and revoked writes.
- [x] S35. Pair a desktop stdio host through browser consent. Use real test Firebase sign-in with an isolated loopback Go server, verify nine advertised tools, duplicate capture and revocation and remove the test account.
- [x] S34. Check local Ollama with a synthetic list using `llama3.2:3b`. Validate suggestion, rank, cap rejection and unchanged list. Allow two minutes for local model loading.
- [x] S34. Let owners enter a key, look up available models, select one and save. Exercise discovery with simulated provider APIs, including rejection, saved keys and replacing a trial key.
- [x] S34. Optional per-model prices, daily token totals and cost estimates with missing usage surfaced. Test token arithmetic and owner-only access.
- [ ] S34–35. Live cloud vendor tests, invoice reconciliation and broader MCP parity.
- [x] S38. Optional Tally draft for completed tasks. Require actual minutes, produce a stable non-billable draft and leave submission to the user.
- [ ] S38. Direct OAuth handoff to Tally, confirmation and reconciliation of accepted entries.
- [x] S39. Provide product, help, privacy, access controls and distribution information within the task app.
- [x] S39. Independent product, support, privacy, terms and deletion pages. Sign-in remains the app entry.
- [ ] Verify legal wording, operator and retention before commercial launch. Parent website integration is deferred.

## Further product work

- [x] S04. Opt-in in-app daily check-in while open.
- [ ] S04, S06, S10. Background reminders and on-device microphone, playback and permission checks.
- [x] S07–09. Save and resume a clarification. Split or merge Inbox notes within matching space links. Preserve originals in Reference.
- [x] S07–09. Store a separate encrypted private support file up to 192 KiB. Control source labels, import matching and multi-space links. Test file format, stale revision, removal and cross-member isolation.
- [x] S11–15. Correct finish times with a reason and a history entry. Generate up to 52 individual repeating appointments, checking overlaps before saving.
- [x] S11–15. Edit times for future or all occurrences. Cancel a series. Use a conditional server write for duplicate-safe 10-minute reminders in a signed-in browser tab.
- [ ] S18–26. Bulk changes, background review reminders, time zones and confirmed external writes.
- [ ] S27–30. Add more roles, lifecycle operations and revocation tests across all integrated providers.
- [ ] S31–33. Test live provider consent and incremental changes, provider-side filters, expiry, reconnects, retries and failure recovery. Preview filtering is implemented. Offline task sync is out of scope.
- [ ] S34–35. Hosted OAuth and compatibility tests in Claude, Grok and Copilot. Confirm client registrations and long-term authorisation requirements.
- [ ] S36–39. Native provider sign-in, retention review and deferred timesheet handoff.
- [x] Confirm the product name **Takkie**. Keep the existing package ID com.fiercespeed.closingtheloops. The NZD 10 combined budget alerts are configured.
- [ ] Configure the custom domain when ready. Re-estimate release stages after pilot feedback.

## Release engineering

- [x] Run local domain and simulated UI tests for the app, including persistence and conflicts.
- [x] Author Go API tests covering access control, stale versions and invalid input.
- [x] Compile the Go API and run access, version and encrypted persistence tests. Verify that a temporary Firebase test identity can sign in, cannot read an unknown tenant and loses access after disabling. Remove that identity.
- [x] Verify the production Go transport and Firestore transaction path in the hosted test project using two temporary Firebase users. Confirm role isolation, single-use invitations, conflicting saves, delegation, removal, disabled accounts, OAuth MCP duplicate prevention and revocation. Delete the test documents and both identities.
- [x] Repeat the two-user test in production. Confirm both authenticated identities before testing denial for non-members. Verify MCP pairing, revocation, delegation, stale saves, removal and disabled identity. Remove the synthetic documents and accounts.
- [x] Define desktop and phone Playwright cases for capture, progress, reload, offline and Done.
- [x] Run Playwright on GitHub Actions in Chromium, including sign-in, progress, reauthentication, offline privacy and Done at two viewport sizes.
- [x] Configure CI checks for pull requests and main, plus web, Windows and Android artifacts.
- [x] Define opt-in CD for automatic test deployment, protected production promotion, smoke checks and [rollback instructions](docs/RELEASE.md).
- [x] Publish code to GitHub and activate Actions. Create separate test and production environments with deployment ref restrictions and a production reviewer.
- [x] Verify all platform artifacts together in [GitHub Actions](https://github.com/jmor119/todo/actions/runs/49044042538). Web, API, Windows and Android passed. Deployment jobs stayed gated.
- [x] Add a test provisioning and release command, enforce environment restrictions, and generate the server encryption key through Secret Manager.
- [x] Provision both projects with Firestore, Artifact Registry, encryption keys and short-lived Google deployment identities. Enable GitHub test delivery. Verify the first Cloud Run health check.
- [x] Verify [Firebase Hosting, test delivery and smoke checks](https://github.com/jmor119/todo/actions/runs/49144066066). Correct competing Cloud Run revision pins with a single Hosting rule.
- [x] In test, serve the previous Hosting version and its pinned API, verify health and denial, restore the candidate and compare all 15 assets. Promote [v0.2.0 through both environments](https://github.com/jmor119/todo/actions/runs/49145038721).
- [x] Compile a local Windows x64 executable with the WebView2 SDK and package its web assets.
- [x] Build an Android debug APK using Android SDK 36 tools and verify the APK signature and manifest.
- [x] Configure opt-in upload of a signed Android bundle to a Play internal draft.
- [x] Test a per-user Windows install, in-place reinstall, shortcut and uninstall using an isolated profile. Verify preservation of unrelated files.
- [ ] Test a cross-version Windows upgrade with a local testing signature and interactive WebView on a clean PC.
- [x] Create a dedicated Android upload key, back it up in Secret Manager, protect the tag-only GitHub signing environment and verify the signed v0.2.0 AAB and payload. Exercise APK install, launch, resume, cold share and default microphone denial on an isolated Android 13 emulator.
- [ ] Verify on physical hardware and complete Play registration, internal testing, policy checks and rollout.
- [ ] Complete security, accessibility, backup/restore, spend checks and release sign-off.

## Verification record · 14 December 2026

| Check | Result |
| --- | --- |
| Web build and loopback HTTP | Built from an asset allowlist. Root returned HTTP 200 |
| Local pilot | [Windows launcher source](windows/Program.cs) supports a separate local test profile with `--local`. Tested the loopback server and all 15 built assets with real Firebase authentication and a scripted MCP client. The Windows process started but WebView2 reported access denied before loading the first asset in the restricted test session. Verify on a clean PC. |
| Previous package baseline | Web build `4472932755f1ce06`. All ten assets matched the local HTTP responses, Windows folder and signed debug APK. Local distribution checksums are in `outputs/SHA256SUMS.txt` |
| Node | 40 passing automated cases across the app, storage, source import and MCP. Includes jsdom UI coverage |
| Playwright | Eight cases passed across desktop and phone on GitHub Actions. Local worker creation returned EPERM. Sign-in and registration screens also checked in Chrome |
| Windows | Local x64 development build using Roslyn and WebView2 1.0.2903.40. The self-contained .NET 8 x64 CI build and package check passed. WebView2 failed to initialise in the local restricted session |
| Android | SDK 36 direct debug build, manifest checked, v2 and v3 signatures verified. The downloaded CI debug APK for revision `03f05d95` also passed v2 verification. GitHub Gradle lint, debug APK, unsigned release bundle and packaged asset checks passed. Android 13 emulator startup, resume and share passed. Physical device pending |
| API | Go vet, API tests, GitHub race checks and container build passed. Two temporary Firebase test identities exercised the local API. Verified denial before joining, separate private data, single-use codes, stale-save rejection, delegation acceptance, access removal and rejection of a disabled account. Removed both test users |
| Account email | Resend accepted SMTP authentication. Both Firebase projects use the branded relay. Both GitHub environments contain the mail secret. The gcloud run verified both Secret Manager values. Test project verification and password reset links delivered and used successfully on 14 December |
| OAuth and AI | Simulated API tests cover consent state, credential isolation, calendar deduplication, Jira queries, Go assignment, request caps and adverse model responses. Local Ollama passed a real request through the Go service. No live cloud model or connector tests |
| Automation | Workflow syntax checked with actionlint. GitHub environments and Firebase Auth configured. Both hosted environments live. Play promotion pending |
