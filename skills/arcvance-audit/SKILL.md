---
name: arcvance-audit
description: "Rate a codebase, also one somebody else built. Safety, tests, structure and packages, with a PDF and fix prompts. Use for \"is this code any good\", taking over a project, or technical debt."
argument-hint: "folder (default: this project)"
---

# Audit: can we safely build on this code?

Target: $ARGUMENTS

`C` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/check.mjs"`.

1. **Target and reason.** No folder given: this project. Ask one thing when it is not clear, because it changes what matters most: are they taking it over, buying it, or planning to go on with it?
2. **Check.** Start the `arcvance-audit` agent with the folder, the reason and the skills folder `${CLAUDE_SKILL_DIR}/files`. It measures, runs the tests, reads the risky and the most changed files, and returns `<dir>`.
3. **Show it now**, in at most ten lines: the rating with its word, what is good, the three biggest risks each with what could happen, what was not checked, the PDF's path.
4. **Answer their question** in one sentence: go on with it, repair these parts first, or build a part anew. A full rewrite is almost never right: say it only when you can show that repairing costs more.
5. **Fix.** Ask (AskUserQuestion): the three most important (Recommended), all, or nothing, the prompts are enough. Follow `fix-prompts.md` in order, one at a time. Before you change code without tests, first write a test that holds what it does today.
6. **Check again** and show the old and the new rating side by side.

Keys in old commits are not part of this: offer `/arcvance-secure`.

It rates code, not people: never name who wrote a bad part. It is one careful look, not a proof: say what nobody read.

## Agents in this skill

The agents named here (`arcvance-audit`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
