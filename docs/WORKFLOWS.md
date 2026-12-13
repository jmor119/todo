# Closing the Loops · how work moves

[Screen plan](SCREENS.md) · [Configurable spaces](SPACES.md) · [Delivery milestones](PLAN.md) · [Try the screen walkthrough](screens.html)

David Allen’s *Getting Things Done*, revised edition (2015), supplies the method. Page numbers below refer to the supplied PDF, counting the cover as page 1. The chapter guide at the end links the review to screen IDs. The paths, buttons, permissions, AI, activity history and recovery rules are our proposed implementation.

**One test for the whole design** — when a person puts down their phone after processing an item, they should know what they decided, where the reminder will appear, who has the next move and when they will see it again. Emptying Inbox means making those decisions. Much of the work will still be ahead.

## 1. Capture without stopping to organise

On first use, offer **Capture now** or **Gather what’s open** (S01, S03, S05). Neither flow requires a space or AI. The installed apps support a local start without sign-in. Web users sign in first. Give the user a private Inbox, even if every organisation they join has a shared queue. A queue for the team cannot substitute for an individual’s record of promises.

For a first sweep, suggest a protected session or several shorter passes. Save the current pass. Start with the next fortnight of commitments if something urgent could be missed during setup. Gather before sorting.

| Pass | Prompts in the app | Result |
| --- | --- | --- |
| Physical | What needs attention on the desk, around the house or in the bag? What should stay where it is? | A note or photo with a location for each loose end, including things too big to move |
| Digital | Which mailboxes, chats, voice notes, ticket queues, previous lists or meeting notes need checking? | Select an item or record where to check. Preview imports. Existing unverified work enters Inbox. Known completions go to history |
| From memory | Who expects something from me? What am I waiting on? Think about repairs, purchases, family, money, travel, work changes, recent conversations and future events. | Save each thought individually, with **Save and add another**. Let the person maintain their own prompt lists |
| Reconcile | Which collection points remain outside the app? Can any be retired? | A short checklist of sources to empty regularly. Keep original paper, files and provider links when useful |

From anywhere, save text, a shared item or a voice note with owner, timestamp, original and optional source reference. Display the save location. Store source payloads privately. Suggest a destination later. Context, project, category, priority, estimate and date are optional at capture. Return to the exact interrupted screen. If a commitment is already clear, offer a direct route to S09 with the same checks.

**Where it goes** — default to **My Inbox**. Offer the current space, **Unfiled** and **New space** right beside the text. Inline creation asks for owner, name and colour. Keep the note if creation fails or is cancelled. Return with the new space selected and carry that choice to S09 for revision. Native clients can queue a private capture locally. On web, wait for the service to acknowledge the save. Retain an unsaved draft for retry in the open session.

**From a teammate** — the app adds a consent step to the normal capture process. Enable requests in S30 per team. A sender uses S05 to choose one eligible teammate, review the exact note and optionally suggest a common space. S07 shows **From teammates** with sender, team and text. The recipient decides whether to dismiss it or add it to their private Inbox with their own space choice. Only then does S08 ask whether action is needed. A request creates no assigned action, Waiting For item or promise. Use S16 for an offer that needs a tracked answer. Withdrawal, leaving or disabling receipt closes pending requests.

**From a connected inbox** — choose **Connections** in S31, select a source and map its collections in S32. S07 separates external previews from the Inbox and incoming human requests. Review selected mail, Jira issues and assigned Go tasks. Capture one privately, preserving its origin and suppressing repeat imports. Suggest its sole mapped space or leave an ambiguous choice unfiled. Show connected calendar events directly in S24. Check incoming requests, pending captures and external sources during the weekly collection sweep.

A known intake rule can create a concrete task directly in the owner’s view of a shared space. Unclear inputs still need clarification. **Review sharing** is a private flag independent of the decision to act. Finishing a task or accepting a suggested next step never authorises publication. See [task visibility](SPACES.md#task-visibility-in-a-public-space).

## 2. Clarify one item and organise the result

S07 offers an urgent scan and a separate **Process** session. Work from one end of a stable queue, oldest first by default. A mail thread may use its newest message first. New arrivals stay visible without displacing the current decision. Split a note with several promises into linked decisions. Keep the original until all parts have a destination.

```mermaid
flowchart TD
  I[Private Inbox or item due for reconsideration] --> Q{What is this? Any action now?}
  Q -->|No| N{Keep for what purpose?}
  N -->|None| D[Trash]
  N -->|Information| R[Reference or project support]
  N -->|Possibility| M[Someday or Maybe]
  N -->|Revisit on a date| T[Tickler or day information]
  T -->|When due| Q
  M -->|Consider in review| Q
  Q -->|Yes| O[Describe success and the next physical action]
  O --> P{More than one step?}
  P -->|Yes| L[Create or link the project]
  P -->|No| A{Quick and possible now?}
  L --> A
  A -->|Yes| F[Do now and record the result]
  F --> B{Anything still open?}
  B -->|Yes| O
  B -->|No| X[Close the action and verify outcome]
  A -->|No| W{Who should act?}
  W -->|Someone else| H[Make the request or record an existing promise]
  H -->|Asked| V[Waiting For]
  H -->|Still need to ask| U[My next action or agenda]
  W -->|Me| C{Must it happen on a day or at a time?}
  C -->|Yes| K[Calendar]
  C -->|No| U
  V -->|Reply or refusal| Q
```

**Interruption is a pause.** Save the item, question, typed answer and review position. Resume on the same question. There is no shuffle-to-bottom action. If the person lacks a fact, ask how to get it. If they need time to think, set a specific reconsideration trigger. An abandoned draft still counts as unprocessed. Only remove an item from Inbox after its decisions are durably recorded. Failed saves keep the original and the draft together.

### If there is no action now

| Decision | Where it goes | When it returns |
| --- | --- | --- |
| Let it go | Trash S20, with undo | Only on restore. Discarding a capture leaves the source email or ticket alone |
| Keep useful information | General or topic reference S19, a contact, or project support S14 | Search, browse A–Z, open from an action or review a project. No implied work |
| Might do this | Someday/Maybe S18, with optional personal lists such as trips | Review weekly. Keep, drop, set a date or activate through S08 |
| Decide on a particular day | Tickler S18, or day-specific information S24 | Include due and missed dates in Today. Let the person look ahead before travel. Show one reminder even if also visible on the calendar |

A tickler is a digital equivalent of the rotating day and month folders on pp. 233–235. Attach a document or its physical location. Bring the item forward for a **decision**, even after days offline. Reconsider, re-date, activate, file or discard. Never auto-commit, declare it overdue work or publish a private trigger to a company calendar.

### If there is an action

S08 asks what would constitute success. S09 asks what someone could physically do next with the tools available. Work backwards through missing prerequisites. For “sort out the venue”, calling the venue sounds concrete until you realise you need its name. “Text Jo for the venue name” can actually be done. A verb alone is a poor validation rule. Offer suggestions and let the person decide.

1. **Identify the outcome.** A commitment requiring multiple actions and finishable within about a year belongs on Projects as well. Reuse an existing outcome if appropriate. A single step can stand alone. For a longer commitment, name a current achievable project and link the longer goal. Distance alone is no reason to incubate it.
2. **Do now if practical.** At clarification, offer to handle an action of roughly two minutes immediately. Adjust the threshold to the session or skip the offer. Record completion even without Start. Check for a reply owed or another step. If it takes longer, preserve the work and choose where to continue. A later quick-action filter or a deliberate processing session is optional. Avoid filling the calendar with tiny events.
3. **Delegate where appropriate.** If the next move belongs elsewhere, make the request or record an existing promise. Until asked, keep the request on your own list. See the handoff below.
4. **Defer to the right place.** Use the calendar only for a real day or time constraint. Otherwise put the step on a context list. Add an earliest possible start if blocked until a date. Store a deadline independently. Once actionable, an item due by Friday can appear on Monday.

### Distinct reminders, one record

| Meaning | Presentation | Exclude from |
| --- | --- | --- |
| Meet at 10 on Tuesday | Timed commitment, local zone and duration in S24 | Flexible suggestions while fixed |
| Submit on Tuesday only | Day action above the timed grid | Monday’s ready work and busy-minute calculations |
| Office closed Tuesday, or quote expires then | Day information or deadline marker linked to the existing record | Task counts and occupied time |
| Draft the quote by Tuesday | Ready action with deadline and optional prep reminder | Automatic bookings |
| Ask Jo at the next catch-up | Private Agenda grouped by person or meeting | Jo’s account until deliberately shared |
| Read the board paper | Committed Read/Review action with a support link | Passive reference alone |
| Possibly read a book | Reading ideas in Someday/Maybe | Committed Read/Review |
| Collect an answer next week | Waiting For with follow-up separate from promised due date | Your actionable list until a chase is actually needed |

A confirmed focus block is an app option. Show it on a separate calendar layer, with a visible destination, busy setting and safe title. Its underlying flexible action keeps its deadline. Releasing or missing the block leaves the work open. At a missed hard commitment offer review, reschedule, renegotiate or cancel. Never roll all unfinished work into tomorrow.

## 3. Plan only as deeply as needed

**Across life** (S13) show the complete list of current outcomes a person is responsible for, including small, delegated and personal projects. Review by outcome, across all their spaces. Search actions, calendar entries, areas of responsibility, persistent problems and opportunities for overlooked projects.

**Within a project** (S14) start with outcome and next action. Expand the following sections independently when more thinking is useful. A private note can point to a physical file, sketch, whiteboard photo or external plan.

| Phase | Prompt | Saved result |
| --- | --- | --- |
| Purpose and principles | Why do this? Which limits matter? | Rationale and constraints |
| Vision | What would we observe when this is successful? | A verifiable finish condition |
| Brainstorm | What might help? | Unranked notes, outline or linked sketch. Capture spontaneous ideas later |
| Organise | Which parts belong together? What depends on what? | Components, sequence, priorities, milestones and support |
| Next actions | Which parts can move independently now? Who has each? | Ready, dated or waiting reminders with an owner for each active part |

When stalled, revisit the preceding question or define the next planning action, such as “List three venue options”. If a component becomes its own outcome, link a subproject and include it in review. Keep dependent steps in the plan. Completing a predecessor offers the newly possible step for confirmation. Never check off a project merely because its last listed action finished.

**Coverage check** — for each active project, show current actions, appointments, waits and uncovered parts. A genuine wait or fixed date explains a temporary lack of ready work. A support note, unasked favour or vague future idea cannot cover it. If no valid reminder remains, flag **Needs next action** immediately and in review. Let the owner add one, confirm completion, renegotiate or deliberately park the outcome. On parking, resolve live offers, bookings and remaining actions first. Preserve support for later activation.

## 4. Engage and handle interruptions

Start S04 with today’s calendar, day information and ticklers. Check it again after a meeting or a change of plan. Show due follow-ups and work in progress, then opportunities from S10. Keep processing Inbox available. A full day can legitimately have no suggested action.

| Order | Narrow the existing ready list | Explain a choice |
| --- | --- | --- |
| 1. Context | Right person, tools, place or mode. Include Anywhere. Allow temporary contexts and uncategorised work | Phone available |
| 2. Time | Use a stated window or the next verified gap, less buffers | 18 minutes clear, call takes 10 |
| 3. Energy | Match effort to the person’s current capacity | Low effort |
| 4. Priority | Consider actual deadlines, consequences, current outcomes and the person’s judgement | Confirms delivery before tomorrow’s handover |

No score is compulsory. Unknowns remain accessible under **Other actions** with missing information labelled. Show alternatives and **Why this?**. AI may explain permitted candidates or propose a first step for a stalled project. A suggestion cannot silently create, schedule or assign work. If no work fits, offer a different context, clarification, review or a break. A stale calendar cannot prove a free interval.

Three legitimate activities should be easy to switch between. Do previously defined work, handle something as it arrives, or define work by processing inputs. **Capture and return** bookmarks the current action, clarification or review. **Handle now** can pause it. On return show the prior place and recheck elapsed time or changed commitments. Offer **Renegotiate** if a promise no longer fits.

**Activity history** (S11–S12) supports ready → started ⇄ paused → completed and direct completion from ready. Record who and when. On completion ask if another step or reply remains. Reopen or correct by adding a history event. Distinguish cancellations, handoffs, decisions and completions. Keep one current Done entry per completed occurrence. A repeating routine can generate its next instance from a calendar rule or the last completion, with independent history. Starting is optional and never starts billing.

## 5. Delegate and follow through

S17 groups questions to raise with a person or at a recurring meeting. At the end of a conversation, for each topic record no action, an action with an owner, or a promised result. A name on an Agenda grants no access.

| Moment | Requester in S15 | Recipient in S16 or S10 |
| --- | --- | --- |
| Intend to ask | Personal next action or agenda entry | Nothing sent |
| Already asked outside the app | Private Waiting For with who, what, date asked, optional due and check-in | No account or notification needed |
| Offer in app | Preview minimal fields and audience, then show Pending in Waiting For | Review terms, accept, decline or suggest a change |
| Accepted | One monitored commitment with date handed over | One owned next move on the same underlying task |
| Check due | Choose to follow up, add an agenda topic or choose another check date | No implicit completion or automatic chase |
| Declined, revoked or changed | Return to requester for redecision. Reclaim, amend, ask someone else or withdraw | Remove assignment when access or agreement ends |
| Delivered | Inspect result. Mark received, define a follow-on or request revision | Completed work appears in the actor’s Done history |

Example — send a two-minute request for a quote and record the sent action as Done. Track the quote in Waiting For. When it arrives, mark received and add “Compare quote to budget” to Computer. After approval, waiting for delivery may be a new wait. The overall project stays open until its success condition is met. Record each handoff without copying private correspondence.

## 6. Reflect and recover

**Daily** — check Calendar and due ticklers, then the context lists as needed. Look at Agendas before a conversation and Errands before going out. The end-of-day Done view is optional. App reminders respect quiet hours and give a direct route back.

**Weekly** — S23 offers protected review time chosen by the person. A two-hour window late in the working week is one suggestion. Run it any day and in parts. Review all personal commitments across spaces by default, including unfiled items. A scoped team session shows its limits and leaves the full personal review outstanding. Dates, counts, saved progress and notes remain private.

| Stage | Step and screen | Decision before advancing |
| --- | --- | --- |
| Get clear | 1 · Gather loose inputs S03 | Collect papers, receipts, scattered notes and messages. Note anything left elsewhere |
| | 2 · Empty collection points S07–S09 | Process each source. Show failed syncs and unchecked external queues. File support and decide each item |
| | 3 · Sweep memory S03 | Capture remaining concerns. Process these additions before leaving this stage |
| Get current | 4 · Next Actions S10–S12, S17 | Mark finished work, resolve paused items, check agendas and reading, identify missing steps |
| | 5 · Past calendar S24 | Walk back two to three weeks. Pull out decisions, references and forgotten promises |
| | 6 · Future calendar S24 | Look ahead near and far for preparation, travel, private commitments and changes made by others |
| | 7 · Waiting For S15 | Record receipts, follow up, reschedule a check or create an agenda topic |
| | 8 · Projects and larger outcomes S13–S14 | Visit each outcome, plans and support. Check every active part for progress, owner and a real reminder |
| | 9 · Relevant checklists S21–S22 | Check routines, standards and responsibilities. Confirm things are fine or capture a gap |
| Get creative | 10 · Someday/Maybe S18 | Promote, keep, split, re-date or remove possibilities |
| | 11 · New possibilities S05 | Make room for a new idea. Capture it or finish with none |

Show a final reconciliation of new inputs, unresolved projects, skipped sources and changes during the session. Revisit affected steps or save a partial review. Save a checkpoint by user, scope, step and current record. Resume after a restart, rechecking access. Keep review completion separate from task completion. Offer the next reminder only after a choice.

**Perspective** — S22 links six levels. Ground is current actions. Horizon 1 is current projects. Horizon 2 covers enduring roles and standards such as parenting or service quality. Offer a check every one to three months. Horizon 3 is nearer goals, often one to two years. Horizon 4 is a longer vision, often three to five years. Horizon 5 is purpose and principles. Let the person revisit any level as needed, link both ways and turn a gap into a project. No hierarchy or goal wizard blocks capture. A space can support several roles and a role can span several spaces.

**Getting back on track** — after a long break offer another sweep, a check of stale lists, and an early Weekly Review. Preserve history. Surface unanswered promises and projects with missing next moves. Let the person update contexts and review checklists as life changes. No streak penalty or automatic mass rescheduling.

## Reading and implementation guide

Reviewed the 402-page supplied edition, including the front matter, all 15 chapters, conclusion, glossary, index, illustrations and endnotes. Chapter boundaries can share a PDF page. These are design references. The science chapter informs interaction choices without promising health or productivity outcomes.

| Chapter and PDF pages | Design consequence | Verify on |
| --- | --- | --- |
| 1 · 28–53 | Externalise loose ends and connect successful outcomes to physical steps | S03, S05, S09 |
| 2 · 53–88 | Five modes, decision flow and distinct destinations. Compare workflow diagrams on 64 and 68 | S04, S07–S10, S23 |
| 3 · 88–116 | Flexible five-phase planning, including open brainstorming on 105 | S13–S14 |
| 4 · 116–138 | Set up collection and fast retrieval incrementally. Aim to find or file a sample in under a minute | S01, S03, S19, S26 |
| 5 · 138–167 | Physical, digital and mental collection before sorting. Prompt groups on 149–166 | S03, S05–S07, S37 |
| 6 · 167–187 | One decision at a time, diagram on 168, quick-action judgement on 181–183 | S07–S09, S15 |
| 7 · 187–242 | Separate reminders and support, diagram on 190, trigger folders on 235, reusable lists | S10–S21, S24 |
| 8 · 242–255 | Calendar first on 244, complete weekly sequence on 247–250, larger reviews as needed | S04, S22–S24 |
| 9 · 255–279 | Four selection criteria, three kinds of work, six horizons | S04, S10–S11, S22 |
| 10 · 279–293 | Plan when needed. Keep sketches and outlines, including the alternative view on 291, as support | S05, S14, S19 |
| 11 · 293–304 | Decline, fulfil or renegotiate agreements. Preserve individual ways of organising | S11, S15–S16, S27–S29 |
| 12 · 304–318 | Trace prerequisites and settle who acts when meetings end | S09, S16–S17 |
| 13 · 318–327 | Define a finish condition at every scale, including personal outcomes | S09, S14, S22 |
| 14 · 327–337 | Give dependable cues, visible progress and one focus at a time | S04, S08, S11, S23 |
| 15 · 337–351 | Start with the basics, integrate roles and customise, then support recovery and creative review | S03, S21–S23, S27 |
| Conclusion and glossary · 351–358 | Revisit habits. Preserve different meanings of action, support, wait, trigger and project | S03, S09, S14, S15, S18 |
| Index and notes · 358–402 | The index uses print pagination. Notes on 392–397 inform dormant plans, old lists, private calendar reminders, light input and long-term commitments | S05, S18, S24, S37 |

The book and rendered pages stay outside the repository. Specific audience controls, activity timestamps, app navigation, integrations and recommended defaults belong to this product plan.
