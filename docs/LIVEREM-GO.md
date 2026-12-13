# Go Tasks connector

**Status** — the CLI importer and browser connection flow support private review. The browser checks the selected workspace and available tool schema before requesting assigned tasks. It requires a registered server application, uses the app.letsgogtm.com issuer and reads a bounded first page. The CLI supports pagination. Live provider consent and automatic sync remain unverified.

[Public Go API reference](https://developers.go.liverem.com/) · [Connection screens S31 and S32](SCREENS.md#the-everyday-experience) · [Access rules](ARCHITECTURE.md)

The importer recognises `https://app.letsgogtm.com` and `https://go.liverem.com`. Live sign-in and authorised tool schemas remain unverified. Before registering production callbacks, confirm which host is deployed. Configure an approved issuer per environment, verify its discovery metadata and keep authorisation, exchange, issuer checks and API calls on that host. Never try a token on the other host.

## Import a selected workspace now

Use an issued short-lived access token with `openid` and `projects:read` from an authorised test connection. Supply it to the process through the `GO_ACCESS_TOKEN` environment variable. Set `GO_ISSUER` to the verified HTTPS sign-in origin. The importer refuses redirects and does not try another host. Never paste a token into a shell command, source file, issue or screenshot.

Run `node tools/go-tasks.mjs sample-workshop`, substituting one authorised workspace ID. The command checks identity, granted workspaces, tool shape and assignment, follows list pages, excludes content tasks and omits records with a completion timestamp. It writes titles, the workspace ID and hashed source keys under ignored `private/imports/`. Repeat with a different account or workspace as needed. The importer does not claim to discover records beyond provider scan limits.

In the working app open **Connections → Choose Go tasks**. Select the exported file, review items, choose a destination and confirm **Capture selected**. A repeated import skips existing source keys. The original Go records remain unchanged. Delete sensitive exports when no longer needed. These steps have synthetic test coverage. An authorised live contract check is pending.

## Planned connected account flow

1. In Closing the Loops open **Connections → Connect Go**. Explain the intended access and keep sign-in to Closing the Loops separate. Consent to read tasks from Go gives nobody access to the resulting private Inbox.
2. In Go, sign in and choose authorised workspaces with read-only access. A person can connect another Go account later. A blocked workspace stays unavailable.
3. Return to **Go workspaces**. Select the workspaces to include and map each to zero, one or several spaces. Show account, workspace, mode and last successful sync. Let the owner pause or disconnect one account independently. An already connected account opens its settings.
4. Use **Review items** to bring an assigned task into the private Inbox. Keep the link and original status private. A smaller local next action can be completed without closing its Go task. Send nothing back to Go in this release.

## Registration and consent for the production connector

- A Go workspace administrator uses **Admin → Developer apps**. Register separate test and production server applications with exact HTTPS callbacks, website, privacy policy and contact details. Start with a workspace-only pilot. For access beyond that workspace, arrange the appropriate multi-workspace audience and verification or separate registrations. Store the server secret in the backend secret store.
- Request only `projects:read` for Tasks board access. Use `openid` if using the ID token for subject binding. Avoid broad platform and write scopes. Confirm the actual granted workspaces, modes, scopes and current role. Keep consent distinct from team membership in Closing the Loops.
- Start `GET /oauth/authorize` with code response type, client ID, exact redirect, requested scope, single-use state, S256 PKCE challenge and a nonce for OIDC. Bind these to the current user and pending connection. Check state on return and exchange the one-use code and verifier at `POST /oauth/token` from the backend. Validate issuer, audience, signature, expiry and nonce for an ID token. Use the stable subject, never the displayed email, to identify a returning account.
- Keep tokens encrypted per grant. Honour the returned lifetime. Serialise refresh per grant and atomically replace rotating credentials. Check the actual expiry and reauthorisation limits in test. On an invalid grant require reconnection. On disconnect use `POST /oauth/revoke` and stop further work for that grant. Detaching a single space only removes that mapping.

## Discover the authorised tools

Use `GET /api/v1/tools?schemas=true` with the connection’s access token. Inspect the visible workspaces, roles, modes, scopes and tool inputs. Cache a short-lived capability summary per grant. Recheck when access changes. Use `GET /api/v1/tools/{name}` for a single schema and `POST /api/v1/tools/{name}` with JSON arguments for execution. Read the `result` envelope. A public catalogue can help readers understand a tool, but the current connection determines whether it can run.

| Need | Candidate tool | Guard |
| --- | --- | --- |
| Identify member and permitted workspaces | `me_whoami` and tool discovery | Intersect actual grants with user selection. Require explicit workspace IDs |
| Assigned work | `project_tasks_list` | Use a single selected workspace per request, `mine` and `includeContentTasks: false`. Verify those filters are present before enabling import |
| One item | `project_tasks_get` | Check workspace, task ID and continued assignment before showing the updated record |
| Incremental changes | `changes_list` | Request only `projectTask` changes. Keep a cursor per account and workspace |
| Content pipeline | `tasks_list` and `tasks_get` | Outside the initial connector. Any later content scope requires separate consent and deduplication |

The first list request uses a fictional workspace in this example.

```json
{
  "workspaces": ["sample-workshop"],
  "mine": true,
  "includeContentTasks": false,
  "pageSize": 50
}
```

Follow `result.nextCursor` as the next request’s `cursor` until exhausted. Use the list cursor only for that query. Confirm the supported page size, limits and any collection scan bounds in test before claiming complete coverage.

## Field mapping and sync

| Go row | Closing the Loops treatment |
| --- | --- |
| `workspaceId`, `id` | Stable source key includes owner, verified issuer, subject, workspace, resource kind and remote ID. Keep mappings to spaces outside the key |
| `title`, `body` | Private source preview. Minimise storage. Never copy body, comments or attachments into shared output automatically |
| `assigneeUids`, older `assigneeUid` | Check the current subject is still assigned, including multiple assignees |
| `status`, `doneAt`, `statusUpdatedAt` | Resolve configured status categories per workspace. Offer a review of related local actions on remote completion. Unknown status needs review |
| `dueDate`, `scheduledFor`, `workOnEnd` | Preserve source timestamps and zone semantics. A deadline alone creates no calendar booking |
| `priority`, `checklistSummary`, `projectId` | Optional private reference. A Go project is a source link until the user chooses a local outcome |

1. Confirm tools and membership. Establish change coverage before starting the initial list, replay overlapping changes after the last page and reconcile the resulting snapshot. A changing list order can shift page boundaries. Commit records and checkpoints together. Repeated pages, reconnects or two destination spaces must leave one source record.
2. For updates, call `changes_list` with the selected `workspaceId`, `kinds` containing `projectTask` and its own feed cursor. Drain `hasMore`, refetch authorised records and apply explicit deletions. Remove visibility promptly on access loss or loss of assignment. Preserve independent personal notes. A failed page or missing permission is insufficient evidence of deletion.
3. Check the provider’s change retention window. Handle `cursor_expired` by rebuilding only the affected workspace. Retain a visible stale state until complete. If change discovery is unavailable, offer a manual refresh and show last success.
4. If webhooks are enabled later, verify signatures and freshness, deduplicate event IDs and enqueue a scoped read. A notification grants no access. Reconcile periodically for missed deliveries. Honour `Retry-After` on 429, limit concurrency and isolate failures by grant. Retry temporary failures with backoff. Recheck permissions on 403 and stop inaccessible syncs.
5. Defer writes. Before enabling a write, verify the mutation, actual input schema, edit rights, provider transition rules and conflict behaviour. Require explicit preview, idempotency and reconciliation of uncertain results.

## Release checks

- Verify discovery, registration audience, exact callback, denied consent, state mismatch, refresh rotation and revocation in the test environment. Use synthetic workspaces and keep actual tokens and responses out of this repository.
- Connect two accounts with an overlapping workspace and colliding task IDs. Map one workspace twice. Verify correct isolation, one capture per source item and no disclosure through search, calendar, notifications, sharing or MCP.
- Test a renamed or blocked workspace, changed assignment, dropped role, unsupported tool or missing required filter. Confirm that another account still syncs.
- Replay a page, deliver duplicate notifications, crash before checkpoint commit and expire a feed cursor. Verify recovery without duplicate actions or false deletions.
- Compare with the live authorised schemas before enabling any functionality. Document the validated host, test date, operation coverage and remaining limits. The public onboarding guide and generated tool catalogue are separate Go documentation work.
