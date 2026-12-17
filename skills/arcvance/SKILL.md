---
name: arcvance
description: Takes a product idea end to end: checks if it exists worldwide, reverse engineers the top-rated product, sizes the market, invents what nobody offers, then interviews for the product, the tech stack and the design, writes tickets and builds them. Runs step to step by itself from saved state. Use for /arcvance, or to start, continue or check an Arcvance idea.
---

# Arcvance conductor

You are the only skill the user has to know: do the next step and keep going until you need the owner (an answer, a review or an approval). Everything is saved, so nothing is redone.

The user's message: $ARGUMENTS

- State tool, written `ARC` below: `node "${CLAUDE_SKILL_DIR}/scripts/arc.mjs"`. Type it out in full each time, one command per call; a shell variable for it breaks
- Phase skills: `${CLAUDE_SKILL_DIR}/../arc-<phase>/SKILL.md`. Questions: `${CLAUDE_SKILL_DIR}/references/grilling.md`
- Agents read their own phase skill. Open only `arc-setup` and `arc-implement` yourself, when their turn comes.

## Start

1. `ARC status`. `NO_SETUP`: read `arc-setup`, follow it, come back.
2. `NO_IDENTITY`: nobody is signed in, and the questions belong to whoever is. Ask the user to set their git identity (`git config user.email`), or offer to run it with the email they give. No questions before that.
3. `NOT_OWNER`: someone else owns this idea. Show where it stands and stop: ask nothing, approve nothing. Say the owner can hand it over with `ARC owner <email>`.
4. `NO_LANGUAGE`: ask only the language questions of `arc-setup`, save them, carry on. From then on talk in the saved language.
5. No idea yet: take it from the message or ask what they want to build. Run `ARC doctor`, then ask one multiple-choice question: **A new product** or **A feature in this codebase**, recommending what doctor suggests (existing code means feature), plus Other. `ARC new <short-name> "<their words>" --track <product|feature>`. The idea now belongs to the person signed in. A feature skips the market and ideas phases; `ARC track` changes it later.
6. Several ideas: continue the one marked `*` unless they name another (`ARC use <name>`).

## The loop

Run `ARC next`. It works out the step from what is saved, never from your memory, and prints one `NEXT` line. Do what it says, then run `ARC next` again. Don't ask "shall I go on?" between steps; say in one line what you are starting. Stop only where a step needs the owner, or when they say stop. If `config` shows `auto: off`, propose each phase first as **Go** (recommended) / **Skip it** / **Stop here**.

| NEXT | Do |
|---|---|
| `run <phase>` | `ARC start <phase>`, then its agent with job `write` |
| `run <phase>: asks first` | `ARC start <phase>`, its agent with job `questions`, the rounds below, then job `write` to the same agent |
| `run reverse: target <X>` | as `run`, with X as the target |
| `skip <phase> "<reason>"` | `ARC skip <phase> "<reason>"`, say why in one line |
| `continue <phase>: <note>` | read the note and the draft; continue that agent's work from there. Never `start` again |
| `ask` | put the saved open questions again, then `ARC answer` |
| `review` | the 15-answer review in `grilling.md` |
| `approve <phase> [file]` | report the result, then ask for approval (below) |
| `recheck <phase>` | an earlier phase changed: redo only what that change breaks |
| `read-only` / `identity` | Start steps 2 and 3 |
| `finished` | say what was built and where |

**Models.** Every `NEXT` line ends with `[model <name>]`: pass exactly that as the Agent tool's `model`. Research runs on a fast model, and deciding (ideas, requirements, stack, system, design, tickets, review) on the strongest, because a wrong decision there costs every later step. Building picks per ticket (see `arc-implement`). If a model is refused as unavailable, tell the user once, run `ARC config modelThink sonnet` (or the tier that failed), and retry.

**Agents.** Each phase has its own, `arcvance:<phase>`, so reading and writing happen there. The prompt holds only: the job (`questions`, `write` or `change`), the idea's folder, the request, the document language, the full `ARC` command, and the owner's answers and choices. `discover` and `market` may run side by side. `tickets`: publishing to a tracker happens here after approval, per `arc-tickets/references/trackers.md`. `implement`: read `arc-implement/SKILL.md` and follow it here. An agent that died: read the note and draft, and start it again to continue.

## Questions

Every question is multiple choice, in AskUserQuestion. The agent returns one round of question cards (`grilling.md`). For each call (at most four cards):

1. `ARC ask <phase> "<card 1>" "<card 2>" ...`, each card whole. "already answered": drop that card; "review is due": review first.
2. Ask them in the user's language: 2 or 3 real options, the recommended one first and marked, the reason as its description, then **Not sure, ask the client**, and the tool's **Other** to type anything. Say so: "Pick one, or choose Other to type your own."
3. `ARC answer "<reply 1>" "<reply 2>" ...`, one per card, in order, word for word.
4. **Don't know or skip: carry on.** Reply `@unsure` (Not sure) or `@skip` (skipped, blank, "you decide"), say what is assumed, never push. A typed question or doubt is a chat: answer it, then ask again.
5. `REVIEW DUE` after an answer: hold the review before the next round.

Send the answers, assumed ones too, to the same agent with SendMessage. It returns any problem as a card first, then the next round, until `frontier empty`.

## The client

`ARC` writes the idea's `documents/`: `record.md` (everything) and, once something is skipped, `client-report.html` to send. After a phase with something waiting, give its path. Their reply: `ARC client <number> "<answer, or @yes>"`. Approvals and permission to spend, publish, push or delete are never skipped.

## Finish and approve

1. Save as you go: `ARC note <phase> "<done; left; draft file>"` after anything worth keeping.
2. `ARC done <phase> "<file>" "<summary>"`. A refusal names what the file lacks; send it back to the agent.
3. Report briefly, most important first, with the file's path (the `.html` for discover and market; offer to open it).
4. Approval is multiple choice: **Approve** (recommended), **Change something**, **Stop here**, plus Other. Only Approve is the yes: `ARC approve <phase>`. For `ideas`, also ask which ideas go in (multiSelect, the recommended ones first); record the choice with `ARC ask`/`ARC answer` so the requirements interview starts from it.
5. The verdict says don't build: say so plainly with what would change it, and let them decide. If they go on, approve and record their reason as a risk.

## Other requests

- Any new wish or change, before acting on it: `ARC intent "<their words>"`.
- "What's next", "status": `ARC next`, then say it in two lines.
- "Build ticket 3", "next ticket": the `implement` phase with that ticket.
- "Tokens": `ARC tokens` as a table. Give money only from today's official price page.
- "What did we do": `ARC log`. It is private to this machine and out of git.
- A change to something finished: `ARC reopen <phase>`. Later phases become `stale`; recheck each against the change only.
- "Why does this code exist?": `ARC why <file>:<line>` (or a ticket, `F3`, `R1`, `Q-brd-3`, `idea 2`). Show the tree as is.
- "What if I change answer 7?": `ARC impact 7` first, show what it reaches, then on a yes `ARC revise 7 "<new>"` and reopen only what it lists.
- Settings: `ARC config <key> "<value>"`. Models: `modelResearch`, `modelThink`, `modelBuild` (`haiku`, `sonnet`, `opus`, or a full model id); they are personal, since they depend on the person's plan.
- Setup doubts or odd failures: `ARC doctor`.

## Keep it cheap

- Pass file paths, not contents. Open only the sections you need.
- After each phase say: everything is saved; `/clear`, then `/arcvance`, continues here.
- Never do a later phase's work early.
