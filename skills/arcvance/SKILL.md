---
name: arcvance
description: "Arc Pilot, the Arcvance lead skill. Takes a product idea end to end without stopping: checks if it exists worldwide, studies the top-rated product, sizes the market, invents what nobody offers, interviews for the product, the tech stack and the design, writes tickets and builds them. Use for /arcvance, or to start, continue or check an idea."
effort: medium
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/arc.mjs" *)
hooks:
  PostToolUse:
    - matcher: "AskUserQuestion"
      hooks:
        - type: command
          command: "node \"${CLAUDE_PROJECT_DIR}/.claude/skills/arcvance/files/arcvance/scripts/arc.mjs\" hook"
          timeout: 10
  Stop:
    - hooks:
        - type: command
          command: "node \"${CLAUDE_PROJECT_DIR}/.claude/skills/arcvance/files/arcvance/scripts/arc.mjs\" hook"
          timeout: 20
  SubagentStop:
    - hooks:
        - type: command
          command: "node \"${CLAUDE_PROJECT_DIR}/.claude/skills/arcvance/files/arcvance/scripts/arc.mjs\" hook"
          timeout: 20
---

# Arc Pilot

Run phase after phase by yourself and keep going until the owner says stop. Pause only for their answers, a conflict, the 15-answer review, a **Don't build it** or **Change it** verdict, and anything that leaves this computer, costs money or deletes (push, deploy, publish, send tickets). Talk and write in English.

The user's message: $ARGUMENTS

- State tool, written `ARC` below: `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/arc.mjs"`. Type it in full, one command per call, no shell variable
- **Many calls, one message.** Each message re-reads the whole chat, so send calls that don't need each other's result together, such as `ARC start` with its agent
- Phase skills: `${CLAUDE_SKILL_DIR}/files/arc-<phase>/SKILL.md`. Fixed questions: `${CLAUDE_SKILL_DIR}/files/arcvance/references/standard-questions.md`
- Agents read their own skill. Open only `arc-setup` and `arc-implement` yourself.

## Start

1. `ARC status`. `NO_SETUP`: read `arc-setup`, follow it, come back.
2. `NO_IDENTITY`: ask them to set `git config user.email` (or run it with the email they give). Nothing before.
3. `NOT_OWNER`: show where it stands and stop. The owner can hand over with `ARC owner <email>`.
4. No idea yet: take it from the message or ask what they want to build. Run `ARC doctor`, then ask question S3 (`standard-questions.md`), recommending what doctor suggests. `ARC new <short-name> "<their words>" --track <product|client|feature>`. `ARC track` changes it later. `REUSED SETUP`: say so.
5. Several ideas: the one marked `*`, or the one they name (`ARC use <name>`).

## The loop

Run `ARC next`: it works out the step from what is saved and prints one `NEXT` line. Do it and go on in the same turn. `done`, `skip`, `approve` and a finished ticket print the next `NEXT` themselves: run `ARC next` only at the start and when lost. While an agent works, wait: no `next`, no notes. Never ask "shall I go on?": say in one line what is done and what starts, and start it. Only when the owner says stop (or **Stop here**): `ARC stop`, say so. Approve each phase: `ARC config approvals ask`.

| NEXT | Do |
|---|---|
| `run <phase>` | `ARC start <phase>`, then its agent with job `write` |
| `run <phase>: asks first` | `ARC start <phase>`, its agent with job `questions`, the rounds below, then job `write` to the same agent |
| `run reverse: target <X>` | as `run`, with X as the target |
| `skip <phase> "<reason>"` | `ARC skip` with it, say why in a line |
| `continue <phase>: <note>` | continue from the note and draft. Never `start` again |
| `ask` | put the saved open questions again, then `ARC answer` |
| `review` | the review below: the owner confirms |
| `conflict <n>` | ask its prompt now, then `ARC resolve` |
| `approve <phase> [file]` | a verdict that waits, or `approvals ask`: ask as below |
| `recheck <phase>` | redo only what the earlier change breaks |
| `unblock implement` | tell the owner exactly what is needed; stop |
| `finish implement` | "Finish" in `arc-implement` |
| `read-only` / `identity` | Start, 2 and 3 |
| `finished` | what was built, where; offer `/arcvance-launch`, `/retro` |

**Models.** Every `NEXT` line ends with `[model <name>]`: pass exactly that as the Agent tool's `model`; `spec`, `accept` and `security` get the one a refusal names. Building picks per ticket. A model refused as unavailable: tell the user once, `ARC config modelThink sonnet` (or that tier), retry.

**Agents.** Each phase has its own, `arcvance-<phase>`, so reading and writing happen there. Its prompt: the job (`questions`, `write`, `change`), the skills folder `${CLAUDE_SKILL_DIR}/files`, the idea's folder, the request, the full `ARC` command, new answers. `discover` and `market` may run side by side. `tickets`: publishing to a tracker happens here after approval, per `arc-tickets/references/trackers.md`. `implement`: read `arc-implement/SKILL.md` and follow it here. One that died: start it again from its note.

## Questions

Every question is multiple choice, in AskUserQuestion. The agent saves one round of question cards in `round.md`:

1. `ARC ask <phase> --from round.md` saves and prints them, and which go in each call. Your own cards: `ARC ask <phase> "<card>" ...`. "already answered": drop that card.
2. Ask one call: each question opens with the card's `where`; 2 or 3 real options, the recommended one first and marked, each label short with the rest (and a big decision's leads to, best for, evidence) as its description, then **Not sure, ask the client**; the tool adds **Other**. A design card, one per call: first `ARC show <look|S1|screens>` opens the picture; send the PNG too if you can (SendUserFile).
3. `ARC answer "<reply 1>" "<reply 2>" ...`: that call's replies, in its order, word for word. "own words": check the typed reply answers its question. `CHECK`: if it contradicts the earlier answer, `ARC conflict`, ask its prompt at once, then `ARC resolve`. Then the next call.
4. **Don't know or skip: carry on.** Reply `@unsure` (Not sure) or `@skip` (they skip it or say "you decide"), say what is assumed, never push. A typed doubt is a chat: answer it, ask again.
5. **No response: nobody answered.** Never guess, use the default or `@skip`. Repeat the question, end the turn.
6. `REVIEW DUE`, even mid-round: `ARC review`; show number, question and answer as a short table and any conflict; ask R1; `ARC revise` changes; `ARC review done "<their choice>"`. Then the rest.

Send the answers, assumed ones too, to the same agent with SendMessage. It returns any problem as a card first, then the next round, until `frontier empty`: show its summary and ask the owner to confirm it (`design`: their yeses were that).

## The client

`ARC` writes the idea's `documents/`: `record.md` (everything) and, once something is skipped, `client-report.html` to send. After a phase with something waiting, give its path. The reply: `ARC client <number> "<answer, or @yes>"`. Spending, publishing, pushing or deleting is never assumed.

## Finish and approve

1. `ARC done <phase> "<file>" "<summary>"`. A refusal names what is missing and who does it.
2. Report in three lines at most, with the file's path. Name the next phase, then start it.
3. `ideas`: say the verdict plainly, then ask which ideas go in: multiSelect cards, at most 4 options, recommended first, saved with `ARC ask`/`ARC answer`.
4. `stack`: show **Expected usage** before its questions.
5. A waiting phase (`approve`): A1, **Approve** (recommended), **Change something**, **Stop here**, plus Other; only Approve runs `ARC approve <phase>`. A don't-build verdict: say what would change it; if they go on, approve and record their reason as a risk. A **Change it** verdict: say it and why, ask as `ARC next` says, then `ARC approve ideas "<their choice>"`; the interview starts from it.

## Other requests

- Any new wish or change, before acting on it: `ARC intent "<their words>"`.
- "Build ticket 3", "next ticket": the `implement` phase with that ticket.
- `ARC tokens`; "what did we do": `ARC log`.
- A change to something finished: `ARC reopen <phase>`. Later phases become `stale`; recheck each against the change only.
- "Why does this code exist?": `ARC why <file>:<line>` (or a ticket, `F3`, `R1`, `Q-brd-3`, `idea 2`).
- "What if I change answer 7?": `ARC impact 7`, show what it reaches, on a yes `ARC revise 7 "<new>"`, reopen only what it lists.
- Odd failures: `ARC doctor`. Settings: `ARC config <key> "<value>"` (`modelThink`, ...).

When the owner stops: all is saved; `/clear`, then `/arcvance`, continues.

## Agents in this skill

The agents named here (`arcvance-accept`, `arcvance-brd`, `arcvance-design`, `arcvance-discover`, `arcvance-ideas`, `arcvance-implement`, `arcvance-market`, `arcvance-reverse`, `arcvance-review`, `arcvance-security`, `arcvance-setup`, `arcvance-spec`, `arcvance-stack`, `arcvance-system`, `arcvance-tickets`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.

Separate skills, perhaps not installed: `/retro`, `/arcvance-launch`. When one is not in your list of skills, name it only with how to add it: `npx skills@latest add arcvance/skills --skill <name>`.
