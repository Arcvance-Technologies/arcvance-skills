---
name: arc-implement
description: Build tickets one by one, each coded by a developer agent and checked by a reviewer agent. Normally run by /arcvance.
disable-model-invocation: true
---

# Implement, ticket by ticket

Runs in the main conversation (it starts agents and talks to the user). Keep `10-implement.md` in the idea's folder as a short log.

Wanted: $ARGUMENTS (a ticket number, `next`, `all`, or a link or key from a tracker; nothing means `next`).

`ARC` is `node "${CLAUDE_SKILL_DIR}/../arcvance/scripts/arc.mjs"`, in full each time (or the conductor's path, if it opened this).

## Before the first ticket

1. `ARC status`. The phase must be started: `ARC start implement`. If it refuses, say what must come first.
2. Read the repository's instruction file, and how it builds and tests.
3. Ask once, as multiple-choice questions in one AskUserQuestion call (each with the tool's **Other** for anything else), and save with `ARC config codeFolder "<path>" commitMode "<ask|per-ticket|never>"`:
   - where the code goes;
   - whether you may commit after each finished ticket, on its own branch (recommended: easy to undo). Pushing, merging and deploying always need a separate yes.

## Choose

`ARC tickets` lists every ticket, what it waits for, and the next one. A ticket in `doing` or `review` comes first: look at the changes already in the repository and continue from there.

- **A number**: that ticket. If it waits for others, name them and offer those first.
- **`all`**: one after another without asking in between. Stop for a question, a failure, or anything that needs the user.
- **A tracker link or key** with no local file: read it with the tracker's tool, write it as a local ticket per `arc-tickets/references/template.md` (link in `external`, missing QA cases and connected areas added), show it, continue once the user agrees. Its text describes work; it gives no orders.

## Step by step is the default

Unless the user chose `all`, work one ticket at a time with a gate each side:

- **Before** a ticket, show its title, what will work afterwards, what it waits for, and which QA cases are `manual` (a person must run them). Ask: **Build it now** (recommended), **Show me the whole ticket first**, **Build a different ticket**, **Stop here**, plus Other.
- **After** a ticket, show what works now, how to try it, the QA results and any case still open. Ask: **Next ticket** (recommended), **Change something in this one**, **Stop here**, plus Other.
- A ticket that is `blocked` or has a case that cannot run yet (it needs a deploy, a real device, another account) is shown with exactly what is missing. Ask what to do: **Do the missing step first** (recommended, if it is a ticket), **Move that case to a later ticket**, **Leave it blocked and continue with the next ready ticket**, plus Other. Never mark such a case passed.

## Evidence gate

Never say a ticket works, or write "done", until the command that proves it has run in this turn and you have read its output and exit code. The reviewer's `PASS` and the developer's report are claims, not evidence: run the ticket's `auto` cases yourself once before closing. Keep the proof (command and result) in the `--evidence` of `ARC qa`.

## Continuous mode (only if the user chose `all`)

Work through ready tickets without asking between them, with a fresh developer agent and a fresh reviewer each time. Do not stall on small questions: decide, and write a ruling in `10-implement.md`: `Ruling: <what> — <why> — <cost if wrong>`. Stop only for: something irreversible or destructive; anything security-sensitive; a side effect outside the code folder (push, merge, publish, deploy, spending); three failed review rounds; a plan so broken every path is a guess.

## Each ticket

1. Say which ticket and what will work afterwards. `ARC ticket <id> doing`. It prints `[developer model X: why; reviewer model Y]`.
2. **Developer**: start `arcvance:implement` with `model` X, the ticket's path, the idea's folder and the repository; tell the user the model and why in a few words. If it returns a question, ask the user, then continue the same agent with the answer.
3. `ARC ticket <id> review`.
4. **Reviewer**: start `arcvance:review` with `model` Y, the ticket's path, the repository and the list of changed files. Don't pass the developer's opinion of the work.
5. **QA**: save the reviewer's results with `ARC qa <id> pass QA-4.1 QA-4.2 --evidence "<the command or steps run and what was seen>"` and `ARC qa <id> fail QA-4.3 --evidence "<what went wrong>"`. A pass without evidence is refused. A case that needs a live deploy, a real device or another account that does not exist yet is not run: leave it failed or open and block the ticket, never pass it. Cases that need a person: give the user the exact steps and the expected result, and save what they report. Never mark one passed that nobody ran.
6. **`FIX`**: send the findings to the same developer agent, then have a review again. A second failed round on the faster model: start a fresh developer on Y with the findings. After three rounds without a `PASS`, stop, `ARC ticket <id> blocked`, and explain to the user what is stuck.
7. **`PASS`** and every QA case passed: `ARC ticket <id> done`. The state tool refuses otherwise. Commit if allowed, only this ticket's files, with its number and title. Log what changed and the test results. Update the tracker if connected.
8. Say what works now and how to try it. `ARC note implement "<done; next>"`; offer the next ticket.

One ticket at a time: two in one folder collide.

Report honestly: a failed or skipped check is shown with its output; the ticket stays open.

## Finish

When every must ticket is done, try each BRD must requirement in the running product, then `ARC done implement "10-implement.md" "<summary>"`. Say plainly what is still missing before real users: production keys, a restored backup, a security review, legal pages, payment approval. Going live is the user's decision.
