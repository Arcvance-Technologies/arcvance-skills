---
name: retro
description: "Look back at an Arcvance run and suggest changes to the skills, checks and settings, not the product. Use /retro after a phase or a build that went sideways."
argument-hint: "Which idea or phase? (optional)"
disable-model-invocation: true
---

# Retro

Review how the run went and improve the environment: the skills, the state tool's checks, the questions, the settings. The product code is not the subject. $ARGUMENTS

Steps 1 to 4 run in the `arcvance-retro` agent: start it with the idea's folder, the skills folder `${CLAUDE_SKILL_DIR}/files`, the full `ARC` command and the phase, and with the `modelThink` of `.arcvance/me.json` as its `model` when that is set, then show its proposals and ask as step 4 says.

1. Read `ARC status`, the idea's `state.json` (questions asked, answers, events), the phase files, `tickets/` results, QA evidence and `10-implement.md` with its rulings.
2. Measure, do not guess: questions asked per phase and how many took the default; questions the agent could have looked up; answers the user typed with Other (the options missed something); phases redone or reopened; tickets that needed a FIX round, and why; QA cases failed or left unrun; claims in the files without a source.
3. For each problem, find the cause and the cheapest durable fix, in this order of preference: **a deterministic check** in `arc.mjs` (a mistake a machine can catch), then **a rule or probe** in a skill or reference (a judgement call), then **a setting**. Never "try harder next time".
4. Write `11-retro.md`: what went well, what went wrong with the evidence, and a short list of proposed changes, each naming the file to change. Do not edit the skills unless the user says yes: ask **Apply these changes** (recommended), **Apply some** (say which, with Other), **Not now**.
5. A pattern seen twice becomes a check or a probe. Write the date and idea name on each proposal so repeats are visible.
6. **Lessons for the next project.** Append to `.arcvance/lessons.md` (one file for every idea in this project; create it if missing) one line per lesson, in this form: `- <date> <idea>: <what went wrong or right> → <what to ask or check next time, and in which phase>`. Only lessons with evidence from step 2: a question that came too late (the conflict log and reopened phases show it), a requirement the acceptance review found missing, a permission the security check found open, a stack choice that had to change. Every later interview reads this file while drafting (`grilling.md`), so the next project asks the right question early. Writing lessons needs no yes; editing skills does.

## Agents in this skill

The agents named here (`arcvance-retro`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
