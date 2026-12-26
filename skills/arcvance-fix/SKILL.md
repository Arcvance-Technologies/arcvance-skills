---
name: arcvance-fix
description: "Find and fix a bug for good. Makes it happen on command, proves the cause, fixes it and leaves a test. Use when something is broken, crashes, is slow or gives a wrong result, or for /arcvance-fix."
argument-hint: "What goes wrong, and what did you expect?"
---

# Fix a bug

A bug is fixed when a check that failed because of it now passes, and you can say why it happened. Anything less is a guess.

The bug: $ARGUMENTS

## Run

1. **Get the symptom**: what happens, what should happen, how to get there. Take it from the message, logs and code. Ask (AskUserQuestion) only what you need to see it happen and cannot find.
2. **Plain or hidden?** Plain means the error names the line and one look shows why. Fix it here with steps 1, 4 and 5 of the method. Anything else goes to the `arcvance-fix` agent: give it the symptom, the folder, the skills folder `${CLAUDE_SKILL_DIR}/files` and what was tried already. The search stays out of this chat. If it comes back unproven, start it once more with its notes and `model: opus`.
3. **An Arcvance project** (`.arcvance/` exists): run `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/arc.mjs" why <file>:<line>` for the requirement behind the code. The fix must agree with it. If the rule itself is wrong, that is the owner's decision: ask.
4. **Report** in at most eight lines: the cause in plain words; the command that failed before and passes now; files changed; other bugs found nearby; what you could not check.
5. **Not reproduced?** Say so plainly, list what was tried, and ask for the one thing that would show it (an exact input, a log, a recording). Do not offer a maybe-fix as a fix.

Commit only if they allowed it. Never push or deploy. Ask before anything that touches real users' data.

## Method

1. **Make it fail on command.** Before any theory, one command that shows this exact symptom: a test, a request, a script, a browser run, a replay of the real input. Run it and see it fail. Make it quick and the same every time: fix the clock, the random seed, the network. A bug that comes and goes: repeat it many times until it fails often enough to measure. Slow instead of wrong: measure first, the number is the check.
2. **Make it small.** Take away inputs, steps and settings one at a time while it still fails. What is left points at the cause. It worked before? Let `git bisect` find the change, in a separate worktree.
3. **Prove the cause.** Write 3 to 5 possible causes, likeliest first, each with what you would see if it were true. Test one at a time, changing one thing. Follow a wrong value back to where it was first wrong, not to where it crashed. The cause is proven when you can switch the bug on and off with it. Mark temporary log lines `ARC-DEBUG`.
4. **Fix it where it starts.** First turn the small case into a test that goes through the real path, and see it fail. Then the smallest change that removes the cause. Not a check that hides the symptom, a retry, a longer wait or a weaker test. Search for the same mistake elsewhere: fix it if it is the same cause, otherwise list it.
5. **Prove the fix.** The new test, the first command and the whole suite pass. Then try the neighbours by running them: the two or three actions around this one (create, change, cancel, twice, in another order). A bug found there is reported with how to see it, worst first, not fixed unasked. `ARC-DEBUG` is nowhere left. Where no honest test is possible, say why.

After three failed ideas, stop and look again at step 1: the check may be showing another bug. Then say what you know and what you need.

Leave passwords, keys and personal data out of commands, logs and the report: write `<hidden>`.

## Agents in this skill

The agents named here (`arcvance-fix`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
