# Running costs and backend decision

Planning estimate in USD per month, 13 December 2026. Use **one Go service on request-billed Cloud Run** in each Firebase project, scaling to zero. Start with Firestore Standard, Firebase Authentication, static Firebase Hosting for the signed-in web app and sign-in flow, plus local caches on Windows and Android. Begin with user-triggered sync, then add change notifications and a single reconciliation schedule. Use rules for everyday recommendations. Let people opt into cloud models.

For a ten-person pilot the model puts core production infrastructure at **US$0.20–0.78 a month** under the assumptions below. At a planning conversion of NZ$1.75 per US dollar that is about **NZ$0.36–1.37**. I would set an initial **NZ$5 monthly infrastructure target** across test and production and measure it before opening the pilot. Paid AI, speech, provider verification, distribution and developer time have separate budgets.

## 1. Alternatives

| Option | Idle cost and usage | Decision |
| --- | --- | --- |
| Local Flutter app with SQLite | No cloud compute charge | Cheapest offline pilot. Supports capture and review. Cross-device sync, team access and remote MCP need an online service. |
| Firebase Spark with direct client data access | No billing account required for basic eligible services within quotas | Useful for experiments. Hosting the Go backend, webhooks and secure token handling requires a billed environment. |
| Go HTTP function on Cloud Run functions | Scales to zero. Current generation uses Cloud Run pricing. Same modelled compute cost as a service with identical resources and active time. | Viable for an isolated event handler. A router is still needed for API, OAuth, MCP and webhook paths. |
| One Go service on Cloud Run | Same request-based rates, zero minimum instances, one image and route tree | Recommended. Explicit middleware and deployment control, one set of permissions and one revision to roll back. |
| Firebase Functions SDK with Node.js or Python | Also viable with the current generation's usage-based model | Useful if choosing a Firebase SDK workflow. The Go deployment fits the requested language and can use Firebase services directly. |
| Always-on service, VM or managed SQL | Infrastructure or maintenance continues when nobody is using the app | Revisit if sustained load, query complexity or measured latency outweighs idle cost and patching work. |

The Go code deploys with Cloud Run tooling in the same Google Cloud project as Firebase. Use Firebase CLI for Hosting, Firestore rules and indexes. Linking billing moves a Firebase project to Blaze. The free allowance on the Cloud Run pricing page applies across the **billing account**, including other apps on it. A second project gives isolation but does not multiply that allowance. [Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) · [Go runtime](https://docs.cloud.google.com/run/docs/runtimes/go) · [Functions pricing comparison](https://cloud.google.com/run/docs/functions/comparison) · [Firebase Functions SDK](https://firebase.google.com/docs/functions/get-started) · [Firebase and Cloud Run](https://firebase.google.com/docs/hosting/cloud-run)

## 2. How much usage is included?

| Resource | Basis used in this estimate |
| --- | --- |
| Cloud Run, request billing | Tier 1 equivalent of 180,000 active vCPU-seconds, 360,000 GiB-seconds and 2 million requests per month. Credits apply separately by meter. Use US$4.32 CPU, $0.90 memory and $0.80 request discounts when fully available. [Google pricing](https://cloud.google.com/run/pricing) |
| Regional difference | Sydney is Tier 2. Use $0.0000336 per active vCPU-second, $0.0000035 per GiB-second and $0.40 per million requests. The CPU allowance therefore covers about **128,571** Sydney vCPU-seconds. At 1 vCPU and 200 ms active per request, CPU can run out around 643,000 serial requests. [Region tiers](https://cloud.google.com/run/docs/locations) · [Regional rate cross-check](https://exodus.elim.io/blog/the-cloud-run-free-tier-explained) |
| Firestore Standard | One eligible database per project, 1 GiB stored, 50,000 reads, 20,000 writes and 20,000 deletes per day, plus 10 GiB monthly outbound transfer. Daily quotas reset around Pacific midnight. Backup, restore, point-in-time recovery and TTL deletes are chargeable. [Firestore prices](https://cloud.google.com/firestore/pricing) |
| Social sign-in | Model ordinary Google and Microsoft social login below the 50,000 monthly active user allowance. SMS, custom OIDC and enterprise SAML have different pricing. [Identity pricing](https://cloud.google.com/identity-platform/pricing) |
| Static Hosting | 10 GB storage and 360 MB/day transfer included, then $0.15/GB for transfer. Keep installer delivery out of the web app's budget. [Firebase pricing](https://firebase.google.com/pricing) |
| Queue and schedule | First million Cloud Tasks operations per billing account per month included, then $0.40/million. Count enqueue and delivery separately, with extra operations for large payloads or retries. Three Scheduler jobs per account included, then about $0.10 per job per 31 days. [Tasks](https://cloud.google.com/tasks/pricing) · [Scheduler](https://cloud.google.com/scheduler/pricing) |
| Credentials and images | Six active Secret Manager versions and 10,000 accesses included per month, then $0.06/version and $0.03/10,000 accesses. Budget a software KMS key at $0.06/version and $0.03/10,000 operations. Registry includes 0.5 GiB, then about $0.10/GiB-month. [Secrets](https://cloud.google.com/secret-manager/pricing) · [KMS](https://cloud.google.com/kms/pricing) · [Registry](https://cloud.google.com/artifact-registry/pricing) |

Using a nearby Tier 1 region such as Tokyo, if permitted, could lower raw compute charges. At the 100-person load below, the same active time would cost about **$1.92** before shared credits in Tier 1 versus **$2.65** in Sydney. The fully available credit covers both. Start in Sydney to match the existing Tally deployment and measure latency. Confirm regional prices and existing database locations before provisioning. [Regions and tiers](https://cloud.google.com/run/docs/locations) · [Run pricing](https://cloud.google.com/run/pricing)

## 3. Monthly examples

Estimate one production environment with a 30-day month. The low column assumes all shared Cloud Run, Tasks, Scheduler, Registry and Secret Manager allowances are available. The high column charges those meters from the first unit. Both keep the project's own Firestore daily quotas and assume one small database under 1 GiB. Values are rounded after calculation. Actual bills can exceed both columns if usage increases.

| Active people | Monthly HTTP requests | Active vCPU-s | Reads/day | Writes/day | Core, available | Core, used elsewhere | Optional AI | Optional speech |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3,240 | 792 | 312 | 52 | $0.16 | $0.50 | $0.10 | $0.18 |
| 10 | 25,920 | 7,272 | 2,904 | 520 | $0.20 | $0.78 | $0.99 | $1.80 |
| 100 | 252,720 | 72,072 | 28,824 | 5,200 | $0.60 | $3.61 | $9.90 | $18.00 |
| 10, five-minute polling | 364,320 | 176,472 | 25,464 | 6,160 | $2.89 | $8.25 | $0.99 | $1.80 |

For ten people, **two paid AI suggestions and two minutes of cloud transcription per person per day** add $2.79/month. Total modelled spend would be $2.99–3.57, about NZ$5.24–6.26 before tax. With personal or team keys, those charges appear on the relevant provider accounts. Local ranking and device speech avoid those metered calls. Remote AI can also increase active server time. Measure it separately if usage grows.

### Inputs and arithmetic

- Per person per day, assume 60 app or MCP requests at 0.2 seconds each and four independently synced sources averaging six jobs each at 0.5 seconds. One job represents one short unit of work. Count separate calendar collections when they require separate fetches. Mapping one source to several spaces adds no extra fetch. Model one hourly reconciliation request at 0.1 seconds for the environment.
- Let N be active people and S be daily sync jobs across all people. Monthly requests = 30 × (60N + S + 24). Active seconds = 30 × (12N + 0.5S + 2.4). Assume 1 vCPU and 0.5 GiB, no concurrency savings, and durations averaged after billing rounding. Include cold starts and webhook overhead in actual measurements.
- Daily reads = 240N + 2S + 24. Daily writes = 40N + 0.5S. These are workload assumptions including permissions and audit activity. Count additional index entries, reconnects and history if observed. For sensitivity above free thresholds the calculator uses planning rates of $0.04 and $0.12 per 100,000 reads and writes. Check actual Sydney SKUs before relying on overage totals.
- Each sync uses two small queue operations and one KMS operation. Allow one active KMS key, three active secret versions, 1,000 secret accesses, one Scheduler job and 0.25 GiB of images per environment. Include a **$0.10 planning reserve** for small backups. Size actual backup cost from retained GiB, index volume and retention. Larger data and restores are extra.
- Assume 6 KiB outbound per app request and 1 KiB per sync. Charge a planning allowance of $0.20/GiB for direct internet transfer from the first byte. This is a budgeting assumption since routes and destinations differ. [Google network prices](https://cloud.google.com/vpc/network-pricing)
- Optional AI assumes 1,000 input and 200 output tokens per call at $0.75 and $4.50 per million respectively, or $0.00165 per call. Optional speech uses an estimated $0.003 per minute. Replace both with the selected provider's current prices. [GPT-5.4 mini rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [Transcription pricing](https://developers.openai.com/api/docs/pricing?audio-pricing-expanded=true)
- NZD figures use an editable planning rate of 1.75, independent of spot FX and tax. For an idle test project disable scheduled sync and use fixtures. Even a second copy of the ten-person workload with all shared allowances exhausted would place combined modelled infrastructure around NZ$2.75/month. Check billing at account and project level.

### Incremental cost of web access

Use one static web build on Firebase Hosting with the existing Go service and account store. Model browser actions in the same API and database totals as Windows and Android. Count extra reads on refresh, additional sessions, reconnects and team requests in pilot telemetry. A mailbox, calendar or Go workspace with its own scheduled sync contributes work even when no browser is open.

For illustration, assume 4 MB transferred per cold web load, decimal units, 30 equal days and no other Hosting traffic in the project. Ten cold loads a day transfer 40 MB/day, within the allowance. At 100 a day, 400 MB/day leaves 40 MB/day above the allowance. That is 1.2 GB extra per month or about **US$0.18** for static transfer. This sensitivity example sits outside the base totals. Other sites in the same project use the same allowance. Check actual compressed bytes, cached repeat visits and deployment frequency before setting a budget. [Firebase Hosting rates](https://firebase.google.com/pricing)

### Costs most likely to change the decision

1. **Gmail access.** Storing or transmitting restricted-scope data through a server can require a security assessment. Obtain the applicable verification path and a quote before committing to whole-mailbox sync. Start with selected messages. Use incremental updates and monitor provider quotas. [Gmail scope rules](https://developers.google.com/workspace/gmail/api/auth/scopes) · [Gmail quotas](https://developers.google.com/workspace/gmail/api/guides/quotas) · [Calendar quotas](https://developers.google.com/workspace/calendar/api/guides/quota)
2. **Polling and streams.** Polling 40 sources every five minutes creates 345,600 jobs/month. Even below two million HTTP requests, CPU can incur charges. A continuously active stream at 1 vCPU and 0.5 GiB for 30 days would consume about $91.63 in raw Sydney compute. Prefer short MCP responses, mobile notifications, local reminders, batched deltas and bounded retries.
3. **Distribution and stored media.** A hundred 100 MB downloads in one day would exceed the Hosting daily allowance by roughly 9.64 GB, or $1.45. Use Play distribution and signed Windows release assets. Keep temporary recordings local. Price persistent audio retention, download volume, code signing and provider charges separately. Google Play registration costs US$25 once if a developer account is needed. [Play registration](https://support.google.com/googleplay/android-developer/answer/6112435) · [Hosting](https://firebase.google.com/pricing)
4. **Operational costs.** The model assumes modest logs, builds and static traffic within remaining allowances. Exclusions include domain registration, paid verification, taxes, developer time, unusually high data growth, cross-region traffic, signing services, paid CI, extra backup recovery, model tool calls and third-party licences. Shared quota usage and project configuration are unverified.

## 4. Cost controls and validation

- Configure separate environment budgets and combined reporting. Alert at 50%, 80% and 100% of the proposed target and on abnormal usage. Budgets send notifications. Enforce rate limits, payload limits, connector concurrency, per-team provider caps and retry ceilings inside the service. [Google budget behaviour](https://docs.cloud.google.com/billing/docs/how-to/budgets)
- Keep minimum instances at zero. Start with two maximum instances and one reconciliation schedule. Set registry cleanup while retaining the rollback image. Use compact logs, paginated sync, cached results and queries bounded by collection and date.
- Before production, measure seven days of representative activity in test. Record actual billed CPU, memory, outbound bytes, queue attempts, document reads and writes, key usage, logs and image storage. Compare p95 sync time and cold starts. Check remaining free credits against other projects.
- Replace the planning inputs with observed values and reprice 1, 10 and 100 people. Investigate any run rate above the target. Pause optional polling, media uploads and paid suggestions first. Preserve ordinary capture, reads and export. Repeat the review after each new connector.
