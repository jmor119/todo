# Closing the Loops delivery checklist

A check means implemented and verified at the level stated. Open items include required release evidence. Update this file with each change. The screen IDs are in [the inventory](docs/SCREENS.md).

## Foundations and daily work

- [x] Design the flow, privacy model, screen inventory, Go connector and cost comparison.
- [x] Exercise the fictional walkthrough, including its team and connector simulations.
- [x] Build a responsive application with verified sign-in and no sample data.
- [x] S01–05, S27–28, S36. Start privately, capture from any screen, create spaces inline and change preferences.
- [x] S07–09, S15, S18–20. Clarify into actions, short completions, waiting, someday, reference, tickler and trash.
- [x] S04, S10–14. Recommend existing actions, track progress, projects and completion history.
- [x] S23–26. Date-specific work, agenda, scheduling, search and weekly review.
- [ ] S03, S14, S17, S21–22. Guided first sweep, detailed project planning, agendas, checklists and horizons.
- [x] Keep the offline shell free of tasks and credentials. Ignore old browser data on sign-in. Encrypt local server records at rest. Exports are plaintext.
- [x] S37. Implement JSON export, validation and confirmed restore.
- [ ] S37. Migrate private Markdown only after a preview and explicit approval.

## Accounts, collaboration and sources

- [x] Require verified Firebase email sign-in, support registration, verification resend, password reset, expiry and sign-out.
- [x] Register test and production Firebase web clients. Enforce the password policy and email privacy, disable anonymous sign-in and set branded account email sender names.
- [x] Isolate personal and organisation lists by verified identity and current membership. Include organisation creation, owner management, single-use invitations, joining and removal.
- [x] Prepare the project-scoped Resend SMTP configuration helper and test it with synthetic credentials.
- [x] Support reading a dedicated key from outside the repository and updating only Secret Manager. Cover project checks, repeat runs, invalid input and conflicting keys in nine automated tests.
- [x] Verify Resend SMTP authentication over TLS, configure both Firebase Auth projects and confirm branded relay settings and protected GitHub environment secret metadata for test and production.
- [x] Store and verify `SMTP_PASSWORD` in both Google Secret Manager projects. The [gcloud setup](docs/RELEASE.md#account-email) read back both versions and matched them to the supplied key.
- [ ] Confirm delivery and test both verification and reset links with an authorised mailbox.
- [x] Implement private email subject capture, one-off iCalendar import and in-browser dictation with consent.
- [x] Read assigned Go board tasks through a command-line importer, with scope, schema, pagination and duplicate tests using synthetic records.
- [x] Implement six local stdio MCP tools, default read-only access, one-space filtering and explicit opt-in writes. Check isolation with simulated API responses.
- [ ] S02, S33, S36. Add social login, device-wide revocation, conflict resolution and verified deletion. Check delivered verification and recovery links.
- [x] S29–30. Opt in to team requests, preview the recipient, file or dismiss a request privately and share an explicit title with optional fields. Verify rejoining does not restore earlier access.
- [ ] S29–30. Team lifecycle, recipient opt-in, private requests, field-level publication, templates, categories and automation rules.
- [x] S16. Delegate on a private team board, accept or decline, propose and agree follow-up dates, reassign and track progress.
- [ ] S16. Surface accepted actions in the main work lists, automate follow-up reminders and handle overlapping grants.
- [ ] S24–25, S31–32. Multiple calendars and inboxes, per-collection routing, private ingestion and consent.
- [ ] S31–32. Jira and Go task connectors, capability tests, workspace isolation, refresh and revocation.
- [x] S34. Implement owner-managed encrypted OpenAI, Claude and Grok profiles, personal local Ollama, a daily attempt cap, request previews, next-action selection and draft clarification. Test with simulated responses.
- [ ] S06, S34–35. Voice commands, vendor usage and spend reporting, live model tests and scoped MCP parity.
- [ ] S38. Optional Tally draft and approved handoff.
- [ ] S39. FierceSpeed product, support, legal, deletion and download pages in Chronological.

## Further product work

- [ ] S04, S06, S10. Daily reminders, multiple matching actions, recording storage, command previews and mobile permissions.
- [ ] S07–09. Split and merge, resume interrupted clarification, support files and source provenance controls.
- [ ] S11–15. Correct dates with an audit trail, recurring tasks, multi-step outcomes and duplicate-safe reminders.
- [ ] S18–26. Bulk changes, review reminders, searchable history, weekly and monthly calendar navigation, time zones, recurring events and confirmed external writes.
- [ ] S27–30. Add organisation-owned shared spaces, more roles, lifecycle operations and revocation tests across all integrated providers.
- [ ] S31–33. Test live provider consent and incremental changes, inbox filters, expiry, reconnects, retries, merge UI and encrypted offline sync.
- [ ] S34–35. Remote MCP with OAuth and compatibility tests in Claude, Grok and Copilot.
- [ ] S36–39. Native provider sign-in, export scope, deletion and retention, timesheet prompts and product site.
- [ ] Confirm publication name, application IDs, domains and operating budget. Re-estimate release stages after pilot feedback.

## Release engineering

- [x] Run local domain and simulated UI tests for the app, including persistence and conflicts.
- [x] Author Go API tests covering access control, stale versions and invalid input.
- [x] Compile the Go API and run access, version and encrypted persistence tests. Verify that a temporary Firebase test identity can sign in, cannot read an unknown tenant and loses access after disabling. Remove that identity.
- [ ] Verify the production Go transport and Firestore transaction path using two test accounts after deployment.
- [x] Define desktop and phone Playwright cases for capture, progress, reload, offline and Done.
- [x] Run Playwright on GitHub Actions in Chromium, including sign-in, progress, reauthentication, offline privacy and Done at two viewport sizes.
- [x] Configure CI checks for pull requests and main, plus web, Windows and Android artifacts.
- [x] Define opt-in CD for automatic test deployment, protected production promotion, smoke checks and [rollback instructions](docs/RELEASE.md).
- [x] Publish code to GitHub and activate Actions. Create separate test and production environments with deployment ref restrictions and a production reviewer.
- [x] Verify all platform artifacts together in [GitHub Actions](https://github.com/jmor119/todo/actions/runs/49044042538). Web, API, Windows and Android passed. Deployment jobs stayed gated.
- [x] Add a test provisioning and release command, enforce environment restrictions, and generate the server encryption key through Secret Manager.
- [ ] Provision Firestore, Cloud Run, Artifact Registry and short-lived Google deployment identities. Enable test delivery, verify tenant isolation and rehearse rollback before enabling promotion.
- [x] Compile a local Windows x64 executable with the WebView2 SDK and package its web assets.
- [x] Build an Android debug APK using Android SDK 36 tools and verify the APK signature and manifest.
- [x] Configure opt-in upload of a signed Android bundle to a Play internal draft.
- [ ] Verify Windows install, upgrade, signing and uninstall on a clean PC.
- [ ] Verify Android lifecycle on device, signed bundle, internal Play release, policy reviews and production rollout.
- [ ] Complete security, accessibility, backup/restore, spend checks and release sign-off.

## Verification record · 13 December 2026

| Check | Result |
| --- | --- |
| Web build and loopback HTTP | Built from an asset allowlist. Root returned HTTP 200 |
| Package consistency | Web build `4472932755f1ce06`. All ten assets matched the local HTTP responses, Windows folder and signed debug APK. Local distribution checksums are in `outputs/SHA256SUMS.txt` |
| Node | 19 passing automated cases across the app, storage, source import and MCP. Includes jsdom UI coverage |
| Playwright | Four cases passed across desktop and phone on GitHub Actions. Local worker creation returned EPERM. Sign-in and registration screens also checked in Chrome |
| Windows | Local x64 development build using Roslyn and WebView2 1.0.2903.40. The self-contained .NET 8 x64 CI build and package check passed. Interactive launch remains unverified |
| Android | SDK 36 direct debug build, manifest checked, v2 and v3 signatures verified. GitHub Gradle lint, debug APK, unsigned release bundle and packaged asset checks passed. Emulator and device tests are pending |
| API | Go vet, API tests, GitHub race checks and container build passed. The built sign-in form opened a temporary verified Firebase account against the development API. Unrelated organisation access returned 403. After disabling that user the API returned 401. Removed the test account |
| Account email | Resend accepted SMTP authentication. Both Firebase projects use the branded relay. Both GitHub environments contain the mail secret. The gcloud run verified both Secret Manager values. Verification email and password reset delivery tests remain open |
| Automation | Workflow syntax checked with actionlint. GitHub environments and Firebase Auth configured. Hosted data, web publishing and Play deployments pending |
