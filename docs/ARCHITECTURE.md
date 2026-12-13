# Technical design and release criteria

Proposed design for the [delivery plan](PLAN.md). One developer should be able to deploy, inspect and roll back the whole product. Keep a shared web interface for browsers, Windows and Android and a single Go deployment until usage measurements justify a split.

**Pilot boundary** — [Delivery status](../TODO.md). The web app, Windows WebView2 and Android WebView require a verified Firebase email before showing any list. Sessions stay in memory and end on sign-out, navigation away, inactivity or expiry. The Go service verifies bearer tokens against the selected Firebase project and rechecks the account with Identity Toolkit. Test and production use separate projects. Within each project one Firebase identity can belong to multiple organisations. Tenant isolation is enforced in the app API. There is no separate identity provider per organisation.

The API derives the personal list from the verified UID. Organisation requests require an explicit tenant ID and a current membership. A separate random key identifies each membership's list. Removing and re-adding a member creates a fresh key. The owner can see the roster and cannot read another member’s private list. Invitations are hashed, single use, bound to one verified email and valid for 24 hours. Membership is checked again before returning data and a version precondition covers both the organisation and list on writes. Changes take effect at the next API request. A previously open organisation view also rechecks on focus and once per minute while visible. Data already exported cannot be recalled.

Local development uses a loopback Go server, a Node Firebase lookup helper and AES-GCM storage. Cloud Run uses Go HTTPS calls to Firebase and Firestore. Direct Firestore access is denied by the included rules. The per-member snapshot pilot limits each list to 700 KiB and each organisation to 100 members. Sharing, individual field grants and the rest of the target design below require further work.

## Clients and services

```mermaid
flowchart LR
  Apps[Windows and Android hosts] --> Local[Profile storage with optional encryption]
  Apps --> SignIn[Browser sign-in with Firebase Auth]
  Apps --> API[Go on Cloud Run]
  Web[Web app on Firebase Hosting] --> SignIn
  Web --> API
  MCP[Authorised MCP clients] --> API
  Timer[Scheduler] --> API
  Queue[Cloud Tasks] --> API
  API --> DB[Firestore Standard]
  API --> Keys[Secret Manager and Cloud KMS]
  API --> Providers[Calendar, mail, Jira, Go Tasks, Tally]
  API --> Models[Approved cloud models]
  Apps --> Device[Local speech and model adapters]
```

The first build bundles the same HTML, JavaScript and CSS into each client. Device mode writes a single validated snapshot to profile storage and checks for stale writes. Passphrase mode derives a non-exportable AES-GCM key using PBKDF2-SHA256, a random salt and 600,000 iterations, with a fresh 96-bit IV per save. The key stays in memory for the session. Exported copies remain plaintext. For larger datasets evaluate SQLite, OS-protected encryption keys and a transactional outbox on installed clients. Validate upgrade and recovery on clean devices.

Deploy the web build to a dedicated Firebase Hosting site in each environment. Keep the public FierceSpeed site separate. Serve the static shell on app routes, reserve API and identity paths, and fetch authorised records from the same service as the installed clients. Cache versioned public assets only. Private responses use no-store. Keep browser drafts in memory, mark them unsaved until acknowledged and retry using the same operation ID. Warn before discarding a draft.

Use one Go HTTP service in the Firebase project's Google Cloud environment. Start at zero minimum instances, two maximum, 1 vCPU, 512 MiB and concurrency 8. Tune via load tests. Keep separate internal packages for identity, access, tasks, calendar, connectors, recommendation, audit and transports. Publish OpenAPI and generated client models alongside the implementation. Use a durable queue for retries, scheduled work and slow provider calls. Verify service identity and expected audience on internal endpoints. Limit webhook size, authenticate provider notifications and enqueue before acknowledging.

Use Sydney for compute, Firestore and regional key storage if available in both projects and acceptable to customers. Check existing data locations before provisioning. Inventory global sign-in, mobile notifications, provider processing and logs separately. The regional choice covers only the resources actually configured there. [Cloud Run locations](https://cloud.google.com/run/docs/locations) · [Firestore locations](https://cloud.google.com/firestore/docs/locations)

## Identity and trust boundaries

Use Google and Microsoft sign-up first. Offer email recovery and explicit provider linking after reauthentication. Key the user by immutable internal ID. Require proof of both sign-ins before linking existing identities. Keep account sign-in, granting the app mailbox access and authorising a third-party MCP client as three distinct consent flows. Let a person unlink one connection, revoke one device or delete the account without affecting unrelated people.

In the browser, require Firebase sign-in before resolving private routes. Use session-scoped persistence and send short-lived Firebase ID tokens as bearer credentials to the API. Validate project, expiry, revocation and user identity server-side. Bind each browser session to a revocable device record. Recheck access on restore, account switch and deep links. Allow only local return paths. On expiry or sign-out cancel in-flight work, drop cached data and credentials, notify other tabs using that session and guard browser history restoration. Test a second person using the same browser, including immediately after an offline interruption.

The native sign-in flow below is planned. Use a Firebase Hosting page for sign-in via the system browser. Windows initiates a one-use, short-lived handoff bound to state and a proof key. After Firebase sign-in the backend verifies the ID token, issues an opaque code and redirects to the bound local loopback listener. Redeem the code with the verifier and issue a revocable app session. Keep tokens out of URLs and logs. Android can exchange a verified Firebase ID token for the same session type. Store rotating refresh credentials in OS-protected storage and provide device revocation. Test replay, wrong verifier, cancellation, browser loss, duplicate accounts and tenant consent policies. [Native OAuth guidance](https://www.rfc-editor.org/rfc/rfc8252)

Keep Firestore server-only with default-deny client rules. The Go service must enforce every read and write because server SDKs bypass Firestore rules. Give each environment a dedicated runtime identity, deployment identity and narrowly scoped queue identity. Use Secret Manager for application OAuth secrets. Store per-connection refresh tokens and team model keys as separate ciphertext records, encrypted with Cloud KMS and bound to the owner, provider, environment and credential ID. Expose only labels and fingerprints. Record verification, rotation and revocation. [Firestore server access](https://firebase.google.com/docs/firestore/security/rules-conditions) · [Cloud Run secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)

## Who sees what

A connection belongs to its owner. A space is a location for work. Grants decide the audience. Preserve these three distinctions in the UI, database and every API. Many-to-many mappings let one source appear in more than one space. Each record has one owner scope (person or organisation), a content steward and at most one home space. An unfiled personal record has no space and stays private. Organisation records require a space. Category, type and extra view links are optional. Use [the space configuration rules](SPACES.md) for defaults, overrides, lifecycle and field definitions. Moving ownership is an explicit operation with a before-and-after audience preview.

| Example | Owner sees | Other people see |
| --- | --- | --- |
| One Harbour Co mailbox mapped to two spaces | All selected messages in private intake, suggested destinations | Only task fields deliberately released into their shared view |
| One meeting included through two mappings | One meeting in the unified calendar | Only the chosen event projection, such as Busy, with a separate event grant |
| Shared incident type with a private exception | Every matching action including the exception | Authorised incidents, with the protected action absent from counts and searches |
| Family category shared with one partner | Family and Personal, plus other accessible work | Only eligible Family items, including future matches when enabled |
| Two teams granted different categories | Both sets in one personal view | Each team's permitted records. Overlap gives one item per viewer |
| Former team member with a separate direct share | Effective grant explanation | Only the independent direct share after removal, unless it also gets revoked |

### Pilot acceptance example

Connect one mailbox and one calendar to both Harbour Co spaces. Create a private finance reminder, a supplier follow-up shared only with the Studio team, and a general handover shared with the Harbour Co team. Classify the last two as calls. Grant one named colleague access to calls in the shared space. Keep the finance reminder protected even if it later becomes a call.

| Viewer | Finance | Supplier | Handover |
| --- | --- | --- | --- |
| Owner | Yes | Yes | Yes |
| Studio member only | Hidden | Yes | Hidden |
| Harbour Co member only | Hidden | Hidden | Yes |
| Named colleague via type | Hidden | Yes | Yes |
| Partner via Family category | Hidden | Hidden | Hidden |

Verify the same matrix in Today, search, calendar task overlays, Done, notifications, exports, AI context and MCP. Complete the supplier call, remove the colleague's type grant and repeat the checks. The colleague loses the completed record unless another grant applies. Everyone's calendar still follows the separate event permissions.

### Access rules

1. Resolve the authenticated person, client scopes, active team memberships and applicable policy. Block deleted, suspended and out-of-bound access first. Grant administration rights separately from content rights. An organisation admin cannot browse a person's private space by virtue of that role.
2. Personal items start owner-only. Organisation records start limited to explicitly named content stewards. Marking an item protected suppresses inherited grants. Direct sharing of a protected item requires a deliberate change with an audience preview. Keep personal notes, recording, transcript, message body, attendees, attachments, external IDs and source URLs in owner-only records by default.
3. Evaluate direct item, category, type and space grants within the item's owning space. A grant identifies person or team, allowed actions, eligible dates or item set and optional expiry. Support viewer, contributor and manager rights. Reserve sharing and export for explicit rights. Use union for independent grants, then intersect with client scopes, policy and field limits. Membership or classification alone grants nothing.
4. Preview current and future exposure, exceptions and overlapping grants. Freeze preview scope with version checks. A future rule can match a later category change, so show newly exposed fields on reclassification. Existing closed history requires explicit inclusion. A recipient sees a later completion only if the shared fields include status. History, actor and time need their own permission. Moving a task invalidates old inherited access. Re-evaluate direct grants before carrying any across.
5. To present the same work to another space, expose a limited projection of the canonical item under an explicit grant. Preserve one task ID, one completion history and one calendar occupancy. A projection cannot cascade into new shares. Shared users cannot infer private project names, sibling tasks or free/busy details.
6. Use grants and indexed candidate queries to narrow reads. Recheck before returning records, aggregates, snippets or export files. Include revocation in the same write as the access change and invalidate queued work, cached search, AI context, reminder payloads and MCP reads. An offline device can retain previously viewed data until reconnect. Limit shared cache lifetimes, support stricter online-only spaces and purge on reconnect or sign-out. Reject stale queued edits and show the owner how to recover their own text privately.

### Capture requests between teammates

- Store a recipient-controlled opt-in per membership, initially off. Keep ordinary Inbox writes owner-only. Resolve eligible people within one current team. Enforce organisation policy, membership, consent and per-sender limits again on send. Allow only one recipient, bounded plain text, server-derived sender, team and an optional shared space ID verified for both people. Exclude source payloads, account IDs from providers, attachments and implied assignments.
- Model a request separately from a task. Store sender, recipient, team, optional suggestion, text, state, version, timestamp and operation ID. Deduplicate retries. Give only the named recipient access to the incoming queue. A sender sees their own text and Pending, Withdrawn or Closed. Avoid read receipts, private filing details, task links, sensitive notifications and third-party counts.
- Accept, dismiss and withdraw are conditional transitions from Pending. Recheck membership, opt-in and actor under the same transaction. Validate the recipient’s own filing choice. Accept atomically creates one private Inbox record with request provenance and closes the request. Dismiss and withdraw create nothing. Never apply a publication rule, create a delegation or update Waiting For. A removed shared suggestion can be ignored.
- Revoke pending access immediately on opt-out, membership loss or suspension. Invalidate dependent reads before asynchronous cleanup. Keep previously filed notes private. Test concurrent acceptance and withdrawal, replays after rejoining, third-party enumeration and attempted submission on behalf of another identity.

### Task visibility at creation and read time

Use [the two task defaults](SPACES.md#task-visibility-in-a-public-space) independently of routing. Derive origin on the server from the authenticated action and source lineage. Keep the original owner and source restrictions on imported, copied and assistant-derived content. An unknown origin or an absent decision is private.

1. **Create privately.** For a personal input routed to a shared space, keep the canonical task under the person’s ownership with a private link to the target space. No organisation reader, steward, index, webhook or shared counter receives it. A genuine organisation-owned task with mandatory readers must show those readers. Offer private intake before an ownership change.
2. **Resolve once per destination.** Record the user and space, manual or automatic default, relevant policy and rule versions and the resulting decision. A private review flag does not grant access. The same source event must reuse its existing task and decisions on retry. A more permissive default cannot reprocess existing tasks.
3. **Publish only approved fields.** Require a current task confirmation or a matching opt-in rule for a dedicated team source. Validate owner consent, source classification, collection, filter, destination, template, membership, policy and audience version at commit. Reject stale, uncertain or offline publication. Preserve the private task. Personal or mixed mail requires task confirmation even when a space allows automatic sharing.
4. **Return the permitted view.** For every destination intersect its grants with that task’s approved recipients, fields, current policy and client scope. Private, pending and withdrawn decisions yield no shared row. Never combine one audience’s rights with another’s fields. Build projections from an allowlist. The shared title and note are independent text. Resolve permitted live fields separately. Apply this before sorting, filtering, counts, search, Done, calendar overlays, reports, AI, MCP and notification delivery.
5. **Withdraw safely.** Check surviving grants and outstanding delegations. Commit the new decision and access version, invalidate old projections and queued deliveries, and retain a withdrawal marker so provider retries cannot republish it. Audit actor, decision, rule ID, field names and revision without copying private values. Resolve any remaining access before claiming sole visibility.

### Task visibility tests

| Scenario | Expected result |
| --- | --- |
| A personal email matches a public category in two spaces | One private task in the owner’s view. Neither team sees a row, badge change, notification, audit detail or search hit |
| A user shares a rewritten title with one team | Only that team sees the approved text. A new reply, private title edit and completion leave its title-only view unchanged |
| Status is shared with Alex alone | Alex sees current status. Other readers gain no status, activity timestamp or Done entry |
| A dedicated queue has an approved title and status rule | Exactly one limited publication per matching task. A personal email, private classification, revoked consent or changed audience fails closed |
| Owner switches defaults, withdraws a share, then a duplicate arrives | Existing private decisions stay private. Stale confirmations fail. Old queued notifications are suppressed |
| An assistant or offline client submits a source task as manual | The server retains the source restrictions. No unintended audience expansion |

## Data and consistency

| Records | Minimum semantics |
| --- | --- |
| User, identity, device, membership | Stable IDs, provider subjects, verified status, roles, time zone, device session, membership revision |
| Organisation, team, space, category, type, grant | Ownership, hierarchy, scope, role, exclusions, audience version, retention, optional Tally mapping |
| Space configuration, template, personal view | Scoped field definitions, workflow keys, aliases, ordering, saved filters, default sources, locks, policy and override versions |
| Task visibility, publication rule | User and space defaults, origin and source lineage, destination, decision, audience and field allowlist, shared text, rule approvals, versions and withdrawals |
| Connection, binding, source item | Owner, provider tenant and subject, selected collections, routing rules, opaque cursor, source version, freshness |
| Capture request, receipt | Membership consent, team, sender, recipient, text, optional suggestion, operation ID, state, version and timestamps |
| Capture, project, action | Original input, outcome, context, duration, energy, owner, assignee, dependencies, next step, lifecycle, version |
| Plan, reference, checklist, horizon | Outcome, planning sections, dependency links, support pointers, private notes, reusable prompts, review cadence |
| Delegation, event, reminder, review | Offer and answer, follow-up time, activity actor, occurrence, correction, local date, review scope, step, record and checked sources |
| Clarification, incubation | Session cursor, original and split item IDs, draft, destination, trigger date and zone, last surfaced occurrence |
| Calendar occurrence, block | Provider account and calendar, series, occurrence, original local date, UTC instant, IANA zone, busy flag, destination |
| Command receipt, audit, sync change | Authenticated actor, idempotency key, payload digest, version, result reference, ordered cursor, deletion or access removal |
| Provider policy, credential, usage | Scope, permitted models, encrypted key reference, allowance, reservation, actual cost and failure reason |

**Lifecycle.** Follow the [clarification flow](WORKFLOWS.md). Inbox can become reference, incubated, discarded or actionable. Keep the original private and commit each disposition with its derived records. A due tickler resurfaces once for a decision. A multi-step outcome keeps separate project and action records. Recheck coverage after every change to a current action, wait or dated reminder. Ready actions can be started, paused, resumed, deferred, offered, completed or cancelled. Model planned time and deadlines separately from lifecycle. Pending offers are distinct from accepted assignments. Only one active assignee owns execution in the initial release. A delegator sees the same item as Waiting For. End or reassign an active delegation explicitly when access changes.

**History.** Record event ID, actor, occurred-at, recorded-at, originating device and version. Store instants in UTC plus original time zone and local dates for day-specific commitments. First start may be empty. Completion stamps the actor and time even if no start exists. Reopening adds an event and returns the task to the active list. Corrected or repeated completions remain visible in history. Done counts the current completed occurrence once. Retain old event payloads only within applicable privacy and deletion policies.

**Sync.** Save the local edit and its outbox record in one transaction. The API authenticates and authorises the caller, checks the expected version and handles an operation ID once per actor and scope. Atomically write the canonical change, audit event, sync change and receipt. Identical retries return a permitted result. Reuse with a changed payload fails. Recheck access on replay. A stale edit returns a conflict for review. Never merge an audience change automatically. Process device cursors with pagination, deletions and a bounded full refresh for expired cursors.

**External effects.** Commit a durable intent before external writes. Send the same operation identifier where supported. On an ambiguous timeout, reconcile with the provider before retrying. Expose pending, failed and completed states. Retry throttling with bounded exponential backoff and jitter, honour provider retry delays and quarantine repeated failures. A successful local completion and a failed Jira transition remain independently visible.

## Unified calendar and connected sources

S31 adds one provider identity at a time with explicit service consent. S32 selects individual collections, destination spaces and availability flags. Persist a default and optional per-collection overrides. An email connection never silently grants calendar access. Pin a Go grant to its verified issuer and subject, then isolate workspace bindings. Resolve identities by stable IDs. Display labels can change. Reconnecting the same identity updates selections instead of duplicating records.

Review selected items across active sources privately in S07. Keep a unique capture record per owner and stable external item across folder, label and space matches. Resolve ambiguous destinations privately. Keep the source classification through S09. A paused source stops refresh. A stale busy calendar makes affected openings unverified. On disconnect revoke the affected grant, stop jobs, remove previews and purge restricted data while preserving independent user-authored work.

Store provider identity and collection IDs separately from email addresses. Allow many bindings per connection. Sync once per authorised source collection, fan out only permitted views, and maintain a unique source key including provider, tenant, account, collection, item and occurrence. Use stable IDs for imported actions even after an account reconnect. For cross-account meeting copies use a trusted shared meeting identifier and occurrence where available. Keep source pointers and edits distinct. Never merge by title alone.

- **Google Calendar** — sync a bounded horizon, retain request parameters and cursors, process cancellations and exceptions, refresh expiring notification channels and handle invalid tokens by rebuilding just that collection. [Incremental sync](https://developers.google.com/workspace/calendar/api/guides/sync) · [Push notifications](https://developers.google.com/workspace/calendar/api/guides/push)
- **Microsoft Graph** — use delegated consent, follow every next link and persist the final delta link per supported collection or window. Renew subscriptions and reconcile missed changes. [Graph delta queries](https://learn.microsoft.com/en-us/graph/delta-query-overview)
- **Availability** — normalise intervals into the viewer's zone, deduplicate, merge overlaps and subtract blocks, buffers and working-hour exclusions. Handle all-day entries, transparent events, tentative holds, declined or cancelled meetings, DST changes, travel, multiple copies and day boundaries. Respect per-calendar inclusion settings. Offer read-only overlays or explicit editable destinations. Check provider version and availability again before a write.
- **Email** — capture only user-selected content first. A linked mailbox can suggest different spaces based on labels or folders. Keep ambiguous matches private. Defer server-side Gmail restricted scopes until verification and assessment obligations are priced. Keep mail-derived data out of third-party AI by default. [Gmail scope classifications](https://developers.google.com/workspace/gmail/api/auth/scopes) · [Workspace data policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy)
- **Jira Cloud** — support multiple sites and selected projects with delegated OAuth. Use the source site and issue ID for identity. Refresh assigned issues, link back and map transitions explicitly. A local next action can be a small part of a larger ticket. [Atlassian OAuth](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/)
- **Go Tasks** — discover permitted tools, use the selected workspaces and synchronise assigned board tasks read-only. Keep a capability flag until [the Go connector tests](LIVEREM-GO.md) pass against an authorised test workspace.
- **Tally** — the sibling project's README and server/mcp.ts already describe OAuth with PKCE, read/write consent, workspace tool controls and operation IDs. Discover the selected workspace's MCP endpoint and request read access for mappings. Request write access when submitting an approved draft. Map category to workspace, client and project. Use create_time_entry with a stable operation_id and store its returned ID. Test a retry and a revoked grant before proposing any Tally changes.

## Recommendations, AI and voice

1. Compute eligibility using the same authorised list as the UI. Exclude completed, blocked, delegated-away, future and incubated work. Surface active unfinished work explicitly. Show follow-ups when due. Use selected context, free minutes after buffers, energy and user priority. Prefer an existing next action. Use a consistent tie-break such as the oldest ready action. Label unknown estimates and ask for clarification when needed.
2. Return a short ranked list with reasons, source freshness and a rule-only fallback. A missing action on an active outcome triggers a clarification prompt. Maintain a separate proposal until a person accepts a new action.
3. Let each team configure named xAI, OpenAI and Anthropic keys, permitted models, feature-specific defaults, usage caps and a local OpenAI-compatible option. Allow separate personal settings. Administrators can test, mask, rotate or revoke keys and inspect spend. A provider-issued key is supplied by the team. A Loops client token has a separate scope and revocation lifecycle.
4. Compute the permitted data set per provider and team. Use minimal structured fields and opaque candidate IDs. Compare results across teams locally using task metadata and busy intervals. Keep prompts, recommendations and caches partitioned by user, audience revision, team, purpose and model. A cloud fallback requires an explicit policy. Run local endpoints from the user's device, limited to authorised hosts. Device-only inference can be unavailable to remote callers.
5. Reserve an estimated maximum cost atomically before cloud calls, cap tokens, rate and duration, reconcile actual usage and expire abandoned reservations. Keep deterministic ranking when a key fails, a cap is hit or the person is offline. Treat untrusted text as content. Require schema validation and current authorisation before applying any proposed edit.
6. Record with a visible microphone indicator and explicit permission. Offer replay, edit, discard and text fallback. Prefer local speech or platform dictation with processing location disclosed. Delete temporary audio after acceptance by default. Keep deliberately saved voice notes encrypted and owner-only, with separate retention and sharing. Avoid audio uploads until storage and deletion are tested. Confirm detected actions, people and dates before consequential writes.

## API and MCP parity

Expose versioned REST at /v1 and Streamable HTTP at /mcp. Use the same Go commands, transactions and permission checks across transports. Use an established MCP implementation and an OAuth authorisation server with metadata discovery, PKCE, explicit user consent, audience validation, short-lived access tokens, refresh rotation and revocation. Restrict each connection to chosen spaces, scopes and tools. Require explicit personal scope for private unfiled work. Never infer it from an organisation grant. Provider credentials stay behind the service. Support a local stdio bridge for clients that require one. Prefer short HTTP responses and resumable jobs. Firebase Hosting imposes a 60-second request deadline. [MCP transport](https://modelcontextprotocol.io/specification/latest/basic/transports) · [MCP authorisation](https://modelcontextprotocol.io/specification/latest/basic/authorization) · [Hosting integration](https://firebase.google.com/docs/hosting/cloud-run)

| Capability | Proposed tools and resources |
| --- | --- |
| Discovery and identity | Capabilities, current actor, allowed spaces, connections, sync health, audit history |
| Spaces and configuration | List, create, inspect effective settings, edit defaults, manage personal views, custom fields, templates, bindings and archive. Preview moves, merges and transfers before commit |
| Team requests | Read or change own team intake preference, list eligible recipients, preview and confirm a note, list own incoming requests or sent receipts, file privately, dismiss and withdraw. Require explicit personal and team scopes |
| Connected sources | Begin interactive consent, inspect collections, manage mappings, preview permitted items, capture privately, refresh, pause, resume and disconnect. Return consent links and status only. Keep credentials server-side |
| Capture and projects | Capture, split, list, search, get, clarify, resume a decision, edit, archive, recover, move, create outcome, link next action, manage dependencies and project support |
| Work and review | Recommend, start, pause, resume, complete, reopen, correct time, list Done, manage Agendas, checklists, horizons, Someday/Maybe, ticklers and Reference, start or resume a scoped review, reconcile and finish |
| Calendar | Unified agenda, free/busy, suggest openings, preview and commit create, move or cancel block |
| People | List teams, preview invitation, share category or type, inspect task origin and effective fields, preview and confirm task publication, manage visibility defaults and approved rules, inspect effective audience, revoke, offer, accept, decline, reassign, follow up |
| Administration | Provider and model policy, usage, non-secret credential status, connector authorisation links, Tally draft and submission, export and deletion initiation |

Include schema descriptions, pagination, typed errors, operation IDs, resource links, permission-filtered tool discovery, review prompts and read-only resources where supported. Return a secure interactive handoff for provider login, key entry and destructive account operations. Bind sensitive previews to the caller, parameters, audience revision and expiry. Validate every commit server-side. Test protocol negotiation and tool-only fallbacks for each actual Claude, Grok and Copilot surface. Record exact client, transport and version. Treat untested clients as pending.

## Delivery and operations

| Target | Release process |
| --- | --- |
| Local | Emulator and synthetic fixtures. Run Go unit and concurrency tests, JavaScript domain, DOM and Playwright tests, migration tests and access-denial checks. |
| Test Firebase | Proposed project todo-test-3e90b. A trusted merge to main builds and scans one Go image, deploys a revision, applies additive indexes and rules, then deploys Hosting and runs smoke tests. |
| Production Firebase | Proposed project todo-c739d. A protected release tag promotes the tested image digest with production configuration. Verify expected project, region and audience. Serialise deploys per environment. Keep the last healthy image and Hosting release. |
| Web | Automatically build and test the browser app on trusted merges. Deploy to test Hosting with a test-only Firebase configuration. Check direct routes, auth, cross-client sync, narrow layouts and account isolation. Promote the same tested assets with production runtime configuration, verify sign-in and rollback to the previous Hosting release if checks fail. |
| Windows | Produce a signed installer and checksums. Verify clean install, sign-in, offline use, upgrade with pending edits, rollback and uninstall. Include a versioned update channel. |
| Android | Separate test and production app IDs. Protect the upload key and use Play App Signing. Build an AAB with a monotonic version code. Start on internal testing, complete applicable closed testing, then stage production and monitor crash and sync metrics. |
| FierceSpeed | In Chronological/landing, add a Closing the Loops home section, /todo, /todo/privacy, /todo/terms and /todo/delete-account. Update navigation, metadata, sitemap, social image and checked download links. Route **Open web app** to production Hosting, with a separate test destination for previews. Use the existing static design, local Inter assets and site checks at mobile and desktop widths. Deploy that site's landing target separately. Defer the custom application domain. |

Use short-lived GitHub Actions OIDC via Workload Identity Federation restricted to the repository and trusted ref or environment. Isolate untrusted pull requests from deployment and signing. Pin action revisions, record build provenance and keep the service account JSON files external. Deploy Go through Cloud Run tooling and Hosting, rules and indexes through Firebase CLI. Use backward-compatible migrations, exercise rollback to the previous revision, and rehearse app compatibility with the previous API. [Federation for CI](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)

Prepare Play listing, screenshots, test credentials, app access instructions, privacy disclosure, Data safety responses, microphone permission explanation and in-app plus web deletion. Check the developer account type and applicable testing rules. Newer personal accounts have a 12-tester continuous 14-day closed-test requirement before applying for production access. Verify current target API and store policy at submission. [Play testing rules](https://support.google.com/googleplay/android-developer/answer/14151465) · [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) · [Release tracks](https://developers.google.com/android-publisher/tracks)

## ISO-aligned practices for one developer

Use the following as design references. Certification would require its own defined scope, implementation evidence and independent assessment. [ISO/IEC 27001](https://www.iso.org/standard/27001) · [ISO/IEC 27701](https://www.iso.org/standard/27701) · [ISO/IEC 25010](https://www.iso.org/standard/78176.html)

| Risk or goal | Minimum control | Evidence and cadence |
| --- | --- | --- |
| Cross-team disclosure | Map data flows and trust boundaries. Test private defaults, grant precedence, actor checks and revocation on every transport. | Threat model and denial matrix per release |
| Single operator and credential loss | MFA, separate admin and runtime accounts, limited production access, protected recovery credentials and key replacement procedure | Quarterly access review and recovery exercise. Record gaps that require independent review. |
| Supply chain and changes | Lock dependencies, scan code and secrets, test migrations, sign releases, document residual risk and rollback | Automated checks and a dated release record for each build |
| Privacy | Maintain a purpose, recipient, processor, location and retention inventory. Provide access, export, disconnect and deletion. | Verify deletion from active storage, caches, queues and eventual backup expiry with each connector |
| Availability and data loss | Initial targets of 24-hour recovery point and eight-hour recovery time for synced data. Start daily backups before real cloud data. | Quarterly isolated restore with timing, record counts and access checks |
| Incidents and spending | Redacted structured logs, alerts on elevated failures, billing spikes and unusual grants. Pause affected connectors, revoke credentials, investigate and document corrective actions. | Monthly risk review, incident log and periodic recovery drill |
| Quality and accessibility | Measure local capture latency, keyboard and screen reader support, offline durability, sync conflicts, power use and provider failures | Automated checks and real browser, Windows and Android pilot results |

Proposed initial retention settings are immediate deletion of temporary recordings after successful processing, 7 days of rolling backups, 30 days of sanitised operational logs and 90 days of minimal security audit events. Confirm retention and export obligations with each organisation before onboarding. Exclude task bodies, voice, tokens and prompts from telemetry. On account deletion revoke sessions and external grants, resolve ownership of shared work, purge private data, record minimal deletion markers and reapply deletions after any restore.
