---
name: arcvance-launch
description: "Put a product online safely. Hosting, domain, keys, backup, a way back, and a check of the live site that says ready or not. Use for go live, deploy the first time, or \"are we ready to launch\"."
argument-hint: "address where it runs, or nothing if it is not online yet"
---

# Launch: online, with a way back

Target: $ARGUMENTS

`C` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/check.mjs"`.

**A separate yes, each time, before anything that** costs money, goes live, changes a domain or touches real data. Say what will happen, what it costs and how to undo it. Accounts and payments are opened by the owner, in the owner's name. Never ask for a password, key or card number: they type it at the service itself.

## Not online yet

1. **Look** at the project: what it is built with, what must run (site, server, database, jobs), which settings it needs, what the plan already decided (`.arcvance`). The tests must pass first.
2. **Suggest one hosting**, with a second choice: why it fits, what it costs a month now and with ten times the visitors, with the page and the date you read it. Ask once (AskUserQuestion).
3. **Write `LAUNCH.md`** in the project: each step, who does it, how to see that it worked, how to undo it. In this order: account, test address, settings and live keys, database with backup, domain, https, alarm, the first real journey, the switch. Then go through it with them, one step at a time, first to a **test address**.

## Online, or on a test address

4. **Check** with the `arcvance-launch` agent: give it the address, the most important journey and the skills folder `${CLAUDE_SKILL_DIR}/files`. It returns `<dir>` and says ready or not.
5. **Prove the rest together.** A program cannot know these. Do each with them, now, and save it only after you both saw it: `C fact <name> <date> "<what was seen>"`
   - `journey`: the most important one, live, with a real small payment or email, and paid back
   - `backup`: brought back into a second, empty place, and looked at
   - `undo`: back to the last version and forward again, with the time it took
   - `alarm`: a test alarm that reached a person
   - `secrets`: where the live keys are kept, and that no test key is used
   - `owner`: in whose name domain, hosting and payments are
6. **Say it**: "ready", or "not ready", with the list of what is open. They may launch anyway: it is their product. Then write the open points into `LAUNCH.md`.
7. **After the switch**: check the live address once more, stay for the first real journey, and write down in `LAUNCH.md` the three things to do when it is down. Next month: `/arcvance-care`.

Keys in the commits are the most common launch accident: offer `/arcvance-secure` before the code or the site becomes public.

## Agents in this skill

The agents named here (`arcvance-launch`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
