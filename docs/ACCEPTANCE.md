# Pilot acceptance

Use dedicated test accounts and synthetic data. Record the release, platform, result and any redacted error. Keep passwords, keys, calendar IDs and recordings out of reports.

## All organisations

Create three organisations, including two with the same name. Check roles and short IDs in Settings. Add a private task and appointment to each list and to Personal. Sign back in and check the combined Today and Calendar order. Filter to one organisation, return to All organisations and check the date stays selected. Capture into a specific organisation and complete a task. Confirm the original lists, exports and other members show only their authorised data. Remove a membership from a second session and return to the first. The previous organisation's items must disappear.

## Identity and sources

1. Check the project-specific Google callbacks and client registration as described in [Release](RELEASE.md#account-connections). Test first and returning Google users, denial, a verified password user and a signed-out reload. Delete a disposable account after signing in again. An owner with other team members must transfer first.
2. Use a second organisation with a calendar. In All organisations verify that Today and Calendar agree. Check Day, Week, Month and Agenda, tap a date, step through a month boundary and switch organisations. Verify each event stays in its source list. Check disabled, limited and failed sync status messages. Attach two calendars and two mailboxes. Map one calendar to two private spaces. Opt in to sync on one source only. Deliver a synthetic email, refresh and verify one private subject without the body. Inspect the same team as a second user. No import should be visible. Confirm an explicit share shows only the reviewed fields.
3. Add an all-day event and a repeating timed meeting. Move one occurrence, refresh twice and verify its local date, time and single entry. Try a conflicting local change. Check review before overwrite, including across daylight-saving changes. Confirm a new personal appointment in the selected writable calendar. Change it remotely and verify an outdated edit is refused. Declining the prompt must cause no provider write.
4. Connect two Jira sites and two Go workspaces. Include open, closed, assigned and unassigned tasks. Page the active user's open assignments twice and check for duplicates. Revoke a grant, wait for token expiry, reconnect and repeat. Confirm no other tenant can read or refresh the connection.
5. Overlap direct and space grants. Remove one, verify remaining access, then remove both. Remove the member and re-invite. No previous requests or permissions should return. Test generic push delivery with the app closed, permission denied and after opt-out.

## Owner device and assistant checks

- Voice. Deny and grant microphone access, record, replay and delete a note. Review a spoken command before applying it. Sign in as another member and check isolation.
- AI. In Personal and a team, configure one provider at a time. Paste the key and press Enter, select a returned model, then save. Reopen with the saved key, change the trial key and verify the old selection clears. Test a bad key and a provider that cannot list models. Preview the allowed titles. Ask for one existing next action, check the selected model and daily cap, then revoke the key. Repeat for OpenAI, Claude, Grok and Gemini. Test Ollama and llama.cpp separately against the local service. Check provider billing directly.
- MCP. Pair each supported client from [the setup guide](RELEASE.md#mcp-pilot). Check list scope, read-only denial, explicit write consent and duplicate capture. Revoke and verify access stops.
- Android. Review store declarations in Play Console before enabling internal drafts. Check resume, sharing, notifications, microphone permissions and account deletion on a physical device.
- Windows. Use the local test certificate only on the test device. Verify the signer, install, launch, upgrade and uninstall. Check the WebView2 sign-in gate and help links.

## Deferred

Keep the parent website separate. Revisit Tally OAuth after the pilot. No Tally-side changes are needed during these checks. Do not import old private checklists. The pilot requires a network connection. Microsoft sign-in and Outlook are outside the current scope.
