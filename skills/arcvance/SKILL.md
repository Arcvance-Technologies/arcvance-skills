---
name: arcvance
description: Arc Pilot, the Arcvance lead skill. Takes a product idea end to end without stopping: checks if it exists worldwide, studies the top-rated product, sizes the market, invents what nobody offers, interviews for the product, then usage and the tech stack, then the design, writes tickets and builds them. Use for /arcvance, or to start, continue or check an Arcvance idea.
---

# Arc Pilot

Run phase after phase by yourself and keep going until the owner says stop. Pause only for their answers, a conflict between answers, the 15-answer review, a **Don't build it** or **Change it** verdict, and anything that leaves this computer, costs money or deletes (push, deploy, publish, send tickets). Everything is saved. Talk and write in English. Pass file paths, not contents.

The user's message: $ARGUMENTS

- State tool, written `ARC` below: `node "${CLAUDE_SKILL_DIR}/scripts/arc.mjs"`. Type it in full, one command per call, no shell variable
- Phase skills: `${CLAUDE_SKILL_DIR}/../arc-<phase>/SKILL.md`. Questions: `${CLAUDE_SKILL_DIR}/references/grilling.md`; fixed ones: `standard-questions.md` beside it
- Agents read their own skill. Open only `arc-setup` and `arc-implement` yourself, in their turn.

## Start

1. `ARC status`. `NO_SETUP`: read `arc-setup`, follow it, come back.
2. `NO_IDENTITY`: ask them to set `git config user.email` (or run it with the email they give). Nothing before that.
3. `NOT_OWNER`: show where it stands and stop. The owner can hand over with `ARC owner <email>`.
4. No idea yet: take it from the message or ask what they want to build. Run `ARC doctor`, then ask question S3 (`standard-questions.md`), recommending what doctor suggests. `ARC new <short-name> "<their words>" --track <product|client|feature>`. `ARC track` changes it later. `REUSED SETUP`: say so in one line.
5. Several ideas: the one marked `*`, or the one they name (`ARC use <name>`).

## The loop

Run `ARC next`: it works out the step from what is saved and prints one `NEXT` line. Do it, then `ARC next` again, same turn. Never ask "shall I go on?": say in one line what is done and what starts, and start it. Stop only when the owner says stop (or answers **Stop here**): `ARC stop`, then say `/arcvance` resumes. If they want to approve each phase: `ARC config approvals ask`.

| NEXT | Do |
|---|---|
| `run <phase>` | `ARC start <phase>`, then its agent with job `write` |
| `run <phase>: asks first` | `ARC start <phase>`, its agent with job `questions`, the rounds below, then job `write` to the same agent |
| `run reverse: target <X>` | as `run`, with X as the target |
| `skip <phase> "<reason>"` | `ARC skip <phase> "<reason>"`, say why in one line |
| `continue <phase>: <note>` | continue from the note and draft. Never `start` again |
| `ask` | put the saved open questions again, then `ARC answer` |
| `review` | the 15-answer review in `grilling.md`: the owner confirms |
| `conflict <n>` | ask its prompt now, then `ARC resolve` |
| `approve <phase> [file]` | a verdict that waits, or `approvals ask`: ask as below |
| `recheck <phase>` | redo only what the earlier change breaks |
| `unblock implement` | tell the owner exactly what is needed; stop |
| `finish implement` | "Finish" in `arc-implement` |
| `read-only` / `identity` | Start, 2 and 3 |
| `finished` | what was built, where; offer `/retro`; website: `/arcvance-seo` |

**Models.** Every `NEXT` line ends with `[model <name>]`: pass exactly that as the Agent tool's `model`; `spec`, `accept` and `security` get the one a refusal names. Building picks per ticket. A model refused as unavailable: tell the user once, `ARC config modelThink sonnet` (or that tier), retry.

**Agents.** Each phase has its own, `arcvance-skills:<phase>`, so reading and writing happen there. Its prompt: the job (`questions`, `write`, `change`), the skills folder `${CLAUDE_SKILL_DIR}/..`, the idea's folder, the request, the full `ARC` command, the owner's answers. `discover` and `market` may run side by side. `tickets`: publishing to a tracker happens here after approval, per `arc-tickets/references/trackers.md`. `implement`: read `arc-implement/SKILL.md` and follow it here. One that died: start it again from its note.

## Questions

Every question is multiple choice, in AskUserQuestion. The agent returns one round of question cards (`grilling.md`), as many as the round needs:

1. `ARC ask <phase> "<card 1>" "<card 2>" ...`, the whole round, each card whole. It prints which cards go in each AskUserQuestion call. "already answered": drop that card.
2. Ask one call: each question opens with the card's `where`; 2 or 3 real options, the recommended one first and marked, each label short with the rest (and a big decision's leads to, best for, evidence) as its description, then **Not sure, ask the client**; the tool adds **Other**. An option page: open it first.
3. `ARC answer "<reply 1>" "<reply 2>" ...`: that call's replies, in its order, word for word. "own words": check the typed reply answers its question. `CHECK`: if it contradicts the earlier answer, `ARC conflict`, then ask its prompt at once and `ARC resolve` (`grilling.md`). Then the next call.
4. **Don't know or skip: carry on.** Reply `@unsure` (Not sure) or `@skip` (skipped, blank, "you decide"), say what is assumed, never push. A typed question or doubt is a chat: answer it, then ask again.
5. `REVIEW DUE`, even mid-round: the owner confirms the last 15 answers (`grilling.md`), then the rest of the round.

Send the answers, assumed ones too, to the same agent with SendMessage. It returns any problem as a card first, then the next round, until `frontier empty`: show its summary and ask the owner to confirm it.

## The client

`ARC` writes the idea's `documents/`: `record.md` (everything) and, once something is skipped, `client-report.html` to send. After a phase with something waiting, give its path. The reply: `ARC client <number> "<answer, or @yes>"`. Spending, publishing, pushing or deleting is never assumed.

## Finish and approve

1. Save as you go: `ARC note <phase> "<done; left; draft file>"`.
2. `ARC done <phase> "<file>" "<summary>"`. A refusal names what is missing and which agent does it.
3. Report in three lines at most, with the file's path (the `.html` for discover and market). Say the next phase as `ARC done` names it, then start it.
4. `ideas`: say the verdict in plain words, then ask which ideas go in: multiSelect cards of at most 4 options (recommended first, the rest on a second card), recorded with `ARC ask`/`ARC answer`, so the requirements interview starts from it.
5. `stack`: show the **Expected usage** brief as a short table before its questions.
6. A waiting phase (`approve`): A1, **Approve** (recommended), **Change something**, **Stop here**, plus Other; only Approve runs `ARC approve <phase>`. A don't-build verdict: say so plainly with what would change it; if they go on, approve and record their reason as a risk. A **Change it** verdict: say the change and why, ask as `ARC next` says, then `ARC approve ideas "<their choice>"`; the interview starts from it.

## Other requests

- Any new wish or change, before acting on it: `ARC intent "<their words>"`.
- "What's next": `ARC next`, in two lines.
- "Build ticket 3", "next ticket": the `implement` phase with that ticket.
- "Tokens": `ARC tokens`; "what did we do": `ARC log`.
- A change to something finished: `ARC reopen <phase>`. Later phases become `stale`; recheck each against the change only.
- "Why does this code exist?": `ARC why <file>:<line>` (or a ticket, `F3`, `R1`, `Q-brd-3`, `idea 2`).
- "What if I change answer 7?": `ARC impact 7` first, show what it reaches, then on a yes `ARC revise 7 "<new>"` and reopen only what it lists.
- Odd failures: `ARC doctor`. Settings: `ARC config <key> "<value>"`; models: `modelResearch`, `modelThink`, `modelBuild`.

When the owner stops, say: everything is saved; `/clear`, then `/arcvance`, continues here. Never do a later phase's work early.
