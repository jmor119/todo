# Build, verify and release

Use [the delivery checklist](../TODO.md) to record actual outcomes. Keep all test records synthetic. Use dedicated environments. The automated UI suite uses synthetic accounts. Running the app itself requires a working Firebase test account and the public Firebase test web configuration under `private/`.

## Local checks

Use a current Node 22 release (22.18 or later), Go 1.26, Java 21, Android SDK 36, Gradle 8.14.3 and a Windows .NET 8 SDK for the corresponding targets. From the repository root run the steps below.

| Command | Expected evidence |
| --- | --- |
| `npm ci --ignore-scripts` | Install the locked test dependencies |
| `npm run build` | A static bundle in `dist/` containing only approved app assets and an offline worker |
| `npm start` | Local app at [127.0.0.1:4173](http://127.0.0.1:4173/) |
| `npm test` | Node domain, DOM interaction, private storage, Go import and MCP tests |
| `npx playwright install --with-deps chromium` followed by `npm run test:ui` | Desktop and phone-width Chromium, including sign-in after reload and an offline shell with no task data. Playwright starts its own loopback server when needed. On Windows use `npx playwright install chromium` |
| In `api/`, run `go vet ./...` and `go test -race ./...` | Private API boundary, account separation, invalid payload and stale write tests |
| `docker build -t loops-api:local api` | Container runs the API tests at build time. Runtime needs Google Cloud project identity and Firestore |
| `dotnet publish windows/Loops.csproj -c Release -r win-x64 --self-contained true -o build/windows` | Keep the complete directory. Open `Takkie.exe` on Windows with the WebView2 runtime installed |
| `gradle -p android --no-daemon lintDebug assembleDebug bundleRelease` | Debug APK and unsigned release AAB under `android/app/build/outputs/`. CI signs only in the protected Play job |
| `python tools/check-package.py --windows build/windows` | Verify the executable and compare its app assets to the tested web build. Use `--apk` or `--bundle` with an Android package path for the equivalent check |

Run the web build before native packaging. The native hosts use packaged assets and the production API. They require connectivity and sign-in. Android accepts text shares and supports import and export through the document picker. Test the current system WebView, file permissions, rotation, back navigation, offline restart and upgrade with unsaved work. The Windows profile lives under local application data in `FierceSpeed/ClosingTheLoops/WebView`. Verify signing, upgrade, high DPI, keyboard, screen readers and runtime repair before distribution. Debug binaries are development builds.

## Cloud pilot

The environment IDs are `todo-test-3e90b` and `todo-c739d`. The planned compute region is Sydney. Confirm billing, cost controls, region and data residency before provisioning. The included Firestore rules deny all direct client access. Use dedicated projects and verify existing rules and Hosting targets before enabling the workflow.

1. Verify the Firebase web registration, email/password provider, disabled anonymous provider, email privacy and password policy in each environment. The client requires a verified address. Hosted Google sign-in is available after registering providers. See [account connections](#account-connections). The default Hosting site must serve the expected public configuration at `/__/firebase/init.json` once deployed.
2. Enable Cloud Run, Artifact Registry, Identity Platform / Firebase Auth and the default Firestore Native database. Create a Docker repository named `loops` in `australia-southeast1`. Exempt the `privateLists.payload` field from indexing. Use a dedicated runtime identity with the required database read/write rights. It obtains access tokens through the Cloud Run metadata service. Keep service account key files out of this repository.
3. Configure GitHub OIDC for a separate deploy identity in each environment. Restrict federation to the repository, intended ref and protected environment. Grant only the needed permissions for Artifact Registry push, Cloud Run deployment, service identity use, Hosting and Firestore rules. Allow public invocation of the HTTP service only with application authorisation checks in place. Health is public. The list route requires a Firebase ID token.
4. Create GitHub environments `test` and `production`. In each set variables `FIREBASE_PROJECT`, `FIREBASE_WEB_APP_ID`, `RUNTIME_SERVICE_ACCOUNT`, `WORKLOAD_IDENTITY_PROVIDER` and `DEPLOY_SERVICE_ACCOUNT`. The deploy job resolves the public web configuration from this app ID using short-lived credentials. Ensure the public web key permits the Identity Toolkit lookup. Require production review and restrict production tags. Protect main and the release tag pattern.
5. Set repository variable `DEPLOY_TEST=true` when the test project is ready. Run the main workflow. Check the published configuration, deployed assets, health endpoint, MCP discovery and unauthenticated denial against a matching local build using `node tools/smoke.mjs todo-test-3e90b`. Sign in with two synthetic accounts, create independent lists, refresh the first session and provoke a conflicting update. Confirm the stale write is rejected. Verify sign-out, email reset and account switching manually. Retain redacted evidence.
6. Set `DEPLOY_PRODUCTION=true` only after test sign-off. A protected `v*` tag builds a candidate once, tests and deploys it to test, then promotes those same web assets and container archive after the production gate. The workflows never deploy from pull requests.

The pilot's `GET /api/v1/list` and `PUT /api/v1/list` require an explicit `X-Loops-Tenant` header with `personal` or an active organisation ID. The API uses one private document per person and membership, a 700 KiB list limit and Firestore update-time preconditions. A new document requires an empty version. A 409 indicates a competing save. The application checks the latest version, then offers to merge independent edits with confirmation. A second conflicting save fails. If the same record changed, copy any unsaved text before refreshing. A restore never merges automatically. Local development and production lists are independent. Explicit backup and restore replaces the selected list. This is an early private pilot. Test data retention, account deletion, credential revocation, rate limits and incident response before any public launch.

[Firebase Hosting configuration](https://firebase.google.com/docs/hosting/full-config) · [Firebase reserved URLs](https://firebase.google.com/docs/hosting/reserved-urls) · [Cloud Run with Hosting](https://firebase.google.com/docs/hosting/cloud-run) · [Google authentication from GitHub Actions](https://github.com/google-github-actions/auth)

### One-time deployment setup

Run `python tools/provision.py test` or `python tools/provision.py production` for a local plan. The script uses only the two configured project numbers and the numeric GitHub repository and owner IDs. For an approved environment, authenticate the Google Cloud and GitHub CLIs with an administrator account. Supply the public web configuration as `private/<project-id>.json`. Use `--apply` for the selected environment after confirming the region, costs, database and identity names. It requires existing billing, never links billing and does not enable releases. It creates missing infrastructure, applies IAM bindings and sets the GitHub environment variables. Review existing accounts and grants first. Reserve these service accounts and this pool exclusively for this app.

Check that the test environment permits only main and version tags. Production requires a reviewer and only version tags. The [federation trust](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) checks the repository, owner, event, ref, environment and both workflow paths. Keep the runtime identity separate from the deployer. No Firebase Admin SDK key belongs in Actions. Verify that only the intended API has public HTTP invocation, with authentication required by its data handlers. Keep the release gates closed until the test prerequisites pass.

### Account connections

Registration is per environment. In the current hosted projects each project's Firebase-managed Google client supports separate sign-in and data consent flows. Keep basic sign-in scopes unchanged. For a new project, include both Firebase handlers and the source return URL in the [authorised redirect URIs](https://firebase.google.com/docs/auth/configure-providers-cli) or use a dedicated source client. Enable the Gmail and Calendar APIs. Only the API exchanges source codes. The connection picker displays configured services and keeps administrator instructions out of the user flow. Register `https://PROJECT_ID.web.app/return.html` for the hosted app or `http://127.0.0.1:4173/return.html` for local test when supported. Open that exact app origin so that the two browser tabs can communicate. The user must approve access in the provider tab. Browser consent is separate from signing in. Both hosted projects use [Firebase Google sign-in](https://firebase.google.com/docs/auth/web/google-signin). Firebase handles sign-in with `https://PROJECT_ID.firebaseapp.com/__/auth/handler` as the callback. Set `LOOPS_SOCIAL` to `google.com` in each GitHub environment. For new projects, run `firebase init auth` and select Google, then deploy only the reviewed auth configuration to that project with `firebase deploy --only auth --project PROJECT_ID`. Check Firebase authorised domains and verify new and returning accounts separately.

The file below is for operator-managed registration. The current Google source entry is already in Secret Manager. When adding Go or Jira, preserve existing entries, review the new version and pin it in the matching environment. Do not put a client secret into a GitHub variable. Omit the social section for the existing Firebase-managed Google registrations. Keep only the registered entries in `private/PROJECT_ID.providers.json`. The following illustrates its structure. Replace all example values on the administration workstation.

```json
{
  "project": "todo-test-3e90b",
  "social": { "google.com": {"id":"client-id","secret":"client-secret"} },
  "sources": { "google": {"id":"source-id","secret":"source-secret"} }
}
```

The permitted keys in `sources` are `google`, `go` and `jira`. The permitted key in `social` is `google.com`. Run `python tools/providers.py test` to validate the file. Use `--apply` after provisioning the runtime identity. The script checks the repository and project, refuses conflicting registrations, grants the runtime access to the source client secret and sets only a version number and social provider names in the GitHub environment. Redeploy after setup. For local source testing, the Go process reads only the test file's sources. The hosted server uses a versioned Secret Manager value. For social testing set the local server's `LOOPS_SOCIAL` to the comma-separated configured sign-in IDs and `FIREBASE_WEB_APP_ID` to the test web client. Browser social login uses a pinned Firebase Web SDK with in-memory persistence. The deployment checks require a single click to reach accounts.google.com and cancellation to return to the signed-out page. They never provide a Google identity. Native sign-in is still email only.

| Service | Read-only preview |
| --- | --- |
| [Google](https://developers.google.com/identity/protocols/oauth2/web-server) | Choose Gmail metadata or Calendar read-only. Select a label for the first 12 subjects or a calendar for up to 250 events. Register and verify consent for the requested scopes before external use. |
| [Jira](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/) | Request read access to the profile and Jira work plus offline access. Select a site and retrieve the first 100 open issues assigned to the current person. |
| [LiveRem Go](LIVEREM-GO.md) | Use the server app, OpenID and projects read grants. Confirm workspace and tool capabilities. Read a preview of up to 100 assigned Tasks board entries. |

Google source requests exclude previously granted scopes. Takkie checks for the selected service's read permission and any explicitly requested write permission before saving a grant. OAuth grants are scoped to a single user and membership. Access and refresh credentials are encrypted under that connection. Code exchange consumes expiring state and uses PKCE for Google and Go. Jira uses the confidential server exchange. A failed token refresh can require reconnecting. Disconnect removes local credentials and mappings. Remove authorisation in provider settings too. Each mapping can opt in to a private sync on demand and every ten minutes while that list is open. Sync fetches at most two pages of Gmail or six of another source per pass. A shorter result does not delete local data. Inspect conflicts in the source preview. Read-only connections cannot publish. Google Calendar write consent allows a separate confirmed create or reschedule for one timed appointment. Imported meetings with guests, changed ETags and mismatched list revisions cannot be moved this way. No production consent or billing claims are inferred from fixture tests.

Calendar previews use UTC month boundaries from the previous month through two months ahead, with a day of padding at each end. Automatic updates read up to six pages of 250 events per calendar. More results trigger a partial sync warning. Timed events are converted to the current device's local wall time when imported. Multi-day events over 24 hours are skipped and all-day items become date reminders on the start date. Shared calendar IDs with the same start collapse to one copy. Repeat imports add missing space links and preserve private edits. Review changed time zones, cancellations and locally edited appointments manually.

### Model access

The local API derives a separate encryption key from its protected local storage key. Hosted API setup generates a random 32-byte key in each project's Secret Manager under `LOOPS_DATA_KEY`. Only the runtime identity is explicitly granted access to this secret. [Cloud Run injects version 1](https://docs.cloud.google.com/run/docs/configuring/services/secrets) into the server. Existing conflicting versions stop provisioning. Retain this key for recovery. Rotation requires re-encrypting the records first. Never reuse the SMTP password for this purpose.

Run `python tools/provision.py test --apply --deploy-test` from a workstation with gcloud project administrator access and GitHub repository administration to provision test, enable deployment after CI and request a main build. This also checks the environment ref restrictions. Neither production promotion nor Play publishing is enabled by this command. Check the run and both test identities before promoting anything.

Each account or team has its own credential record. Gemini uses the Google OpenAI-compatible endpoint. Personal local servers also support llama.cpp on 127.0.0.1 port 8081. Owners can add, replace, select or forget a model. To invalidate a credential permanently revoke it at the provider too. The API uses [OpenAI chat completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Claude Messages](https://platform.claude.com/docs/en/api/messages/create), [Grok chat](https://docs.x.ai/developers/rest-api-reference/inference/chat) and [Ollama's compatible API](https://docs.ollama.com/api/openai-compatibility) on local loopback. Use **Find models** to list candidate IDs with a trial or saved credential. The list excludes known non-chat models but listing alone does not confirm access to inference. You can also enter a supported ID manually. Confirm the vendor's handling of submitted titles before opting in. API tests use mock responses and incur no model charges.

Usage counts attempts per account or team per UTC day. The cap limits requests, not currency. Set provider spending controls separately. An owner sees the last 25 setup changes and requests with a pseudonymous actor and timestamp. Credentials, prompts and titles are excluded from this log and from backups of the list. An absent server key disables these endpoints without disrupting task capture.

### Account email

The app requests Firebase verification and reset links. [Identity Platform SMTP settings](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/Config) belong to each TODO project. `node tools/configure-mail.mjs <project-id> --status` reads the configuration and prints only a summary. Set `GOOGLE_APPLICATION_CREDENTIALS` to the matching external service account file for this command. Use `--brand` for the verification, password reset and change templates. This preserves the relay.

For [Resend SMTP](https://resend.com/docs/send-with-smtp), store one dedicated TODO key in a private text file outside the repository. Use the [mail provisioning helper](../tools/mail_secrets.py) with Python 3.10+ and the Google Cloud CLI on a trusted workstation. Sign in to gcloud with permission to enable Secret Manager and create and verify secrets in the two TODO projects. The helper never looks up another project's sender key.

When Firebase and GitHub are already configured, run the following commands to check the project IDs and numbers, then fill in missing Secret Manager entries. Replace `KEY_FILE` with the path to the file. Omit `--account ADMIN_EMAIL` to use the active account.

```sh
python tools/mail_secrets.py --key-file "KEY_FILE" --account ADMIN_EMAIL --secret-manager-only
python tools/mail_secrets.py --key-file "KEY_FILE" --account ADMIN_EMAIL --secret-manager-only --apply
```

The preview leaves the key file unopened. Applying enables Secret Manager where needed, checks both stores for conflicting values before adding versions, creates missing `SMTP_PASSWORD` entries and compares each stored value with the file in memory. If an existing key differs, stop and plan an explicit rotation. With `--secret-manager-only`, the helper makes no GitHub or Firebase calls.

For a full setup, also install Node 22 and GitHub CLI. Sign in with repository admin access and ensure the gcloud account can edit Firebase Auth. Omit `--secret-manager-only` from both commands. The preview also checks GitHub environment protections and secret metadata. Applying creates missing environment secrets and configures Firebase Auth in test and production to send from `no-reply@fiercespeed.nz` over TLS on port 465. Existing GitHub secrets are preserved. GitHub does not expose their values for comparison.

The helper passes the key and short-lived Firebase access token through standard input. Build and deployment jobs do not use the mail secret. A partial failure can leave completed steps in place, so check the reported stage and rerun after fixing access. Setup does not link billing or send email. Test delivery and both verification and password reset links separately with an authorised mailbox.

## CI, Play and rollback

The [CI workflow](../.github/workflows/ci.yml) tests the web app and Go service on pull requests and main, packages web assets into Windows and Android builds and stores artifacts. UI failures retain screenshots and traces for five days. Keep real user data out of tests. The [deployment workflow](../.github/workflows/deploy.yml) consumes those same artifacts. Record the revision, digest, Hosting release, rules version, tests and deployment target.

The optional Play job is off by default. Register the app in Play Console, keep the existing application ID `com.fiercespeed.closingtheloops`, complete required store steps and grant a dedicated publisher identity access to internal testing. Configure a protected `play-internal` environment with `LOOPS_KEYSTORE_BASE64`, `LOOPS_KEYSTORE_PASSWORD`, `LOOPS_KEY_ALIAS` and `LOOPS_KEY_PASSWORD` as secrets. The production workload identity provider `loops-play/providers/actions` restricts access to this repository, workflow, environment and pushed release tags. Grant `loops-play@todo-c739d.iam.gserviceaccount.com` app-specific testing track access in Play Console. The workflow requests a short-lived Android Publisher token and refuses to replace an existing draft. Use the signed initial bundle to bootstrap the Play listing. Review [privacy](https://todo-c739d.web.app/privacy.html), [deletion](https://todo-c739d.web.app/delete-account.html), data safety and app access before inviting testers. Confirm the workflow run number is an unused, increasing version code. Set `PLAY_INTERNAL=true` only after checking these prerequisites. A release tag signs the built bundle and submits an internal **draft** after test deployment. No automatic production Play rollout is configured.

If a smoke check fails, pause promotions. From Firebase Hosting release history restore the previous known-good release and its pinned Cloud Run revision. Verify Cloud Run traffic separately, direct it to the previous healthy revision if needed and re-run smoke tests. Check Firestore rules against the last reviewed version. Never roll back stored user data blindly. Stop a native rollout, preserve profiles and ship a corrected higher version. Rehearse using a synthetic backup in test before first production release.

### Notifications and monthly cost

Web Push uses a VAPID key derived separately from stored credentials and an empty payload. Supported browser push endpoints are encrypted by membership. Android uses the Firebase client configuration for `com.fiercespeed.closingtheloops` and the CI variable `ANDROID_FIREBASE_KEY`. On Android, registration starts after the user opts in. Delivery uses Firebase Cloud Messaging and a dedicated production runtime role limited to `cloudmessaging.messages.create`. Verify a signed-in second device, dismiss or background the app, send a request from the first, then repeat after disabling alerts. Re-enable after a browser subscription or device token changes.

The combined Google Cloud monthly budget for both projects is NZD 10, with alerts at 50%, 80% and 100%. [Budget alerts](https://docs.cloud.google.com/billing/docs/how-to/budgets) do not cap charges. Review usage after a new connector or an increase in accounts. Vendor AI and mail fees are separate.

## MCP pilot

### Desktop pairing

Start the local pilot. Register Node as a stdio server in a desktop MCP host that supports tool list updates. Use an absolute path to the bridge. A sample entry for a host with an `mcpServers` section follows.

```json
{
  "mcpServers": {
    "takkie": {
      "command": "node",
      "args": ["C:/path/to/todo/tools/bridge.mjs"]
    }
  }
}
```

1. Call `connect`. Open the link on this computer within three minutes. The bridge accepts a single response at `127.0.0.1:4174/finish`. It checks state and uses a private PKCE verifier held in memory.
2. Sign in, select the list and space, check the rights and approve. Refresh the tool list. Read-only access gives six tools. Add `--write` to the process arguments before connecting to request three additional tools.
3. Choose **Settings → Connected assistants → Revoke access** or close the stdio connection. The bridge attempts revocation on normal shutdown. An abrupt shutdown can leave a grant active until expiry. Refresh and pair again after expiry. The bridge never requires a password or Firebase token in its configuration.
4. When the respective hosted environment is available, append `--test` or `--production` for that deployment. Omit both for loopback. Avoid sharing authorisation URLs or logs containing them.

### Legacy stdio with external credentials

Run `node tools/mcp.mjs` as a local stdio server from an MCP host. Supply `LOOPS_PROJECT`, a short-lived Firebase ID token through `LOOPS_ID_TOKEN`, and one exact space UUID or `unfiled` through `LOOPS_SPACE_ID`. Set `LOOPS_TENANT_ID` to the organisation ID from Settings to select an organisation. It defaults to `personal`. For development use a test account and a trusted credential provider. Never store tokens in committed client settings. Restart with a fresh token after expiry. The server sends requests to the selected deployed Firebase site and requires a working cloud account.

The [stdio protocol](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports) exposes `list_items`, `get_item`, `next_action`, `search_items`, `agenda` and `list_projects`. Set `LOOPS_WRITE=true` to add `capture`, `clarify` and `change_progress`.

### Hosted assistant pilot

The hosted Go service implements a stateless [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) endpoint on `https://PROJECT_ID.web.app/mcp`. Use the canonical Hosting origin. A Cloud Run URL or custom domain will not match the resource identifier. It requires the deployment encryption key. This implementation uses pre-registered clients, [OAuth code flow with S256 PKCE](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization), exact return addresses and resource binding. It does not dynamically register clients. Confirm the provider supports the configured callback and authentication method before use.

| Client ID | Registered return address |
| --- | --- |
| `loops-desktop` | `http://127.0.0.1:4174/finish` |
| `loops-claude` | `https://claude.ai/api/mcp/auth_callback` |
| `https://vscode.dev/oauth/client-metadata.json` | `http://127.0.0.1:33418/` |

The client discovers the issuer via `/.well-known/oauth-protected-resource/mcp`. It requests `tasks.read` by default, or `tasks.read tasks.write` for changes. The user signs into the web app, selects one list and space, reviews the client and scope and approves or denies access. Unfiled is a distinct choice. Codes expire after 90 seconds and are single use. Access lasts up to 15 minutes subject to earlier Firebase token expiry, account disablement, loss of membership or revocation. There are no refresh tokens. Reauthorise explicitly to continue. Review and revoke from Settings → Connected assistants. Signing out of the web app alone does not revoke the separately approved client session.

The hosted pilot advertises six read tools and three opt-in writes. Its `next_action` requires a time zone such as `Pacific/Auckland`. Its `capture` requires an idempotent UUID. Complete recurring actions in the UI. API tests use a simulated OAuth client and synthetic actors. Verify the deployed discovery, consent, denial, tool list, cross-space denial, retries, expiry and revocation with each actual client. No live Claude, Grok or Copilot compatibility has been established. Add a Grok callback only after confirming the exact supported client registration.

### Voice notes

In a compatible browser open a task → Private voice note. Record up to 30 seconds or 192 KiB. Listen, then explicitly save to a separate encrypted record. Clips are excluded from task exports, sharing and the MCP tools. The currently saved clip can be erased in task details. Backups and deleted-list orphan cleanup need a retention process before public rollout. Dictation and voice commands use the browser's speech recognition service after permission. Provider handling can differ by device. Android requests audio capture only for the trusted packaged origin. Test hardware consent, cancellation and backgrounding before store release.
## Verified deployment and client setup

The [v0.2.0 workflow](https://github.com/jmor119/todo/actions/runs/49145038721) published the same tested build to [test](https://todo-test-3e90b.web.app) and [production](https://todo-c739d.web.app). A rollback drill used only test. It checked the previous pinned release and the restored release on 14 December 2026 (New Zealand). Both required sign-in for the task API. Two synthetic identities in each environment verified invitations, private lists, conditional updates, team removal, assistant consent and revocation. The test identities and records were removed.

For Windows, extract the complete package, verify its Actions digest and close any previous client. Run `./Manage-Takkie.ps1 Install` in PowerShell from that folder. The command installs to the current user's Programs directory. Repeat for an upgrade. Use `./Manage-Takkie.ps1 Uninstall` from the extracted package to remove managed files. Unrelated files and the browser profile remain. The portable executable also works without the script. The pilot has no trusted Windows publisher signature.

GitHub's protected Play environment has the Android upload credentials backed up in production Secret Manager. Keep the upload certificate for Play registration. Publisher access, policy review and distribution are separate steps. Never put the upload key in the repository or in a build artifact.
