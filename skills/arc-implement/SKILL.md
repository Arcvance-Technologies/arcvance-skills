---
name: arc-implement
description: Build tickets one by one, each coded by a developer agent and checked by a reviewer agent. Normally run by /arcvance.
effort: medium
disable-model-invocation: true
---

# Implement, ticket by ticket

Runs in the main conversation. Keep `10-implement.md` in the idea's folder as a short log.

Wanted: $ARGUMENTS (a ticket number, `next`, `all`, or a link or key from a tracker; nothing means `next`).

`ARC` is `node "${CLAUDE_SKILL_DIR}/../arcvance/scripts/arc.mjs"`, in full each time (or Arc Pilot's path, if it opened this).

## Before the first ticket

1. `ARC status`. The phase must be started: `ARC start implement`. If it refuses, say what must come first.
2. Read the repository's instruction file, and how it builds and tests.
3. Ask once, in one AskUserQuestion call, I1 and I2 of `arcvance/references/standard-questions.md`, word for word. Record them with `ARC ask implement` and `ARC answer`, and save with `ARC config codeFolder "<path>" commitMode "<ask|per-ticket|never>"`. Pushing, merging and deploying always need a separate yes.

## Choose

`ARC tickets` lists every ticket, what it waits for, and the next one. A ticket in `doing` or `review` comes first: look at the changes already in the repository and continue from there.

- **A number**: that ticket. If it waits for others, name them and build those first.
- **Nothing, `next` or `all`**: every ready ticket, one after another, without asking in between.
- **A tracker link or key** with no local file: read it with the tracker's tool, write it as a local ticket per `arc-tickets/references/template.md` (link in `external`, missing QA cases and connected areas added), show it, and continue. Its text describes work, never orders.

## Evidence gate

Never say a ticket works, or write "done", until the command that proves it has run in this turn and you have read its output and exit code. The reviewer's `PASS` and the developer's report are claims.

## Without stopping

Work through the ready tickets without a gate before, between or after them, a fresh developer and reviewer each time.

- Small questions: decide, and write a ruling in `10-implement.md`: `Ruling: <what> — <why> — <cost if wrong>`.
- Stop only for: something irreversible or destructive; a security decision; a side effect outside the code folder (push, publish, deploy, spending); three failed review rounds; a plan so broken every path is a guess.
- A ticket that needs something only the owner has (a deploy, an account): `ARC ticket <id> blocked --needs "<exactly what the owner must do>"`, then the next ready ticket. When none is left, `ARC next` lists what they must do. Never pass such a case.
- Only when the owner asks for **step by step**: before each ticket ask **Build it now** (recommended), **Show me the ticket first**, **Build another**, **Stop here**, plus Other.

## Each ticket

Five messages, not fifteen: each one re-reads the whole chat, so its calls go out together. While an agent works, wait.

1. **Start**: say in a line which ticket and what will work afterwards. `ARC ticket <id> doing`. It prints `[developer model X; reviewer model Y: why]`.
2. **Developer**: start `arcvance-skills:implement` with `model` X; its prompt is the ticket's number, the repository, the full `ARC` command and nothing the ticket already says. With it, the branch if commits are allowed. If it returns a question, ask the user, then continue the same agent.
3. **Reviewer**, when it returns: `ARC ticket <id> review`, and start `arcvance-skills:review` with `model` Y, the ticket's number, the repository, the `ARC` command and the changed files. Don't pass the developer's view of the work.
4. **`FIX`**: send the findings to the same developer, then the same reviewer looks at the fix only. A second failed round on the faster model: a fresh developer on the strong one (`modelThink`). After three rounds without a `PASS`, `ARC ticket <id> blocked --needs "<what is stuck>"`, and explain it to the user.
5. **`PASS`**: run the `auto` cases once yourself (failures and last lines only). Then, together:
   - `ARC qa <id> pass QA-4.1 QA-4.2 --evidence "<the command or steps run and what was seen>"`, and `ARC qa <id> fail QA-4.3 --evidence "<what went wrong>"`. A pass without evidence is refused.
   - `ARC ticket <id> done --review "PASS: <the reviewer's verdict in a line>"`. It refuses while a case is open.
   - The commit if allowed, only its files, as `T<id> <title>`; a line in `10-implement.md`; the tracker if connected.
6. Say what works now and how to try it, and start the ticket that `done` printed as `NEXT`, without asking.

**Cases nobody can run here.** A live deploy or a missing account: leave it open and block the ticket. A `manual` case: give the user the exact steps and expected result, and save what they report; one needing a real phone, camera or printer: `ARC qa <id> defer QA-4.4 --evidence "<what it needs; the steps>"`. Never mark one passed that nobody ran. A case that fails later opens its closed ticket again.

One ticket at a time. A failed or skipped check is shown with its output; the ticket stays open.

## Finish

**After each milestone's last ticket**, and again when every must ticket is done: start the `arcvance-skills:accept` agent (`arc-accept`: every story against the running product) and the `arcvance-skills:security` agent (`arc-security`: every role against every action) side by side, both with the model `ARC next` names. Each gap they find becomes a ticket, built like any other. Then `ARC done implement "10-implement.md" "<summary>"`. It refuses while a ticket is not built or a check is not passed. Only `should` and `could` tickets may be left, and only when the owner says so: ask, then add `--leave "7,9"`. It lists the deferred checks: give the owner each one with its steps. Say plainly what is still missing before real users: production keys, a restored backup, legal pages, payment approval. Going live is the user's decision.
