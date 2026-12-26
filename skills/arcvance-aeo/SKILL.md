---
name: arcvance-aeo
description: "Check whether a website or draft is ready to be the direct answer (AEO): answer boxes, voice, AI Overviews. Gives a rating, a PDF report, missing questions with answers, and prompts that fix it."
argument-hint: "website address, localhost address, folder or draft file; add deep for Opus"
---

# AEO: be the answer

Rates how ready the site is to be the direct answer when someone asks a question, finds the questions it does not answer, and drafts those answers.

Target: $ARGUMENTS

`V` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/visibility.mjs"`. How it all works: `${CLAUDE_SKILL_DIR}/files/arcvance/references/visibility.md`.

## Steps

1. **Target.** Take it from the message. None given: look for the project's own site (its homepage in `package.json`, a README link) and ask with AskUserQuestion, offering what you found. Source code without a running site: ask to start it, then use the localhost address. Someone else's site is fine: only public pages are read, politely.
2. **Audit.** `deep` in the request, as a word of its own: take it out of the target and start the agent with `model` `opus`, which judges the content more closely and uses more of their plan; no Opus on the plan: say so and go on without it. Otherwise name no model. Start the `arcvance-aeo` agent with the target, the skills folder `${CLAUDE_SKILL_DIR}/files` and anything the owner said about the brand. It rates the site, reads the pages, writes the review and the first report, and returns the folder `<dir>`.
3. **Show it now**, in at most eight lines: the rating with its word, the change since last time, the three biggest fixes, and the path of the PDF. If the PDF could not be made, say why and give the HTML.
4. **Ask the assistants.** Ask with AskUserQuestion:
   - **Ask Claude now, I paste the rest (Recommended)**: `V ask <dir>` (it uses their own Claude plan), then show `ask-the-assistants.md` for ChatGPT, Gemini, Perplexity and Copilot
   - **Only Claude**: `V ask <dir>`
   - **Skip**: the report says they were not asked
   A pasted reply: save it to a file as it is, `V add <dir> <assistant> <file>`. Then `V report <dir>` again. No API keys are used: never ask for one.
5. **Fix.** Ask which fixes to make: the three biggest (Recommended), all, or none, the prompts are enough. Only when the site's code is in this project. Follow the prompts in `fix-prompts.md` in order, one at a time, and show each change. An `[ADD: ...]` waits for the owner's real answer. Never push or publish without a yes.
6. **Check again.** Audit the localhost address with the fixes, or the live one after it is published, and show the old and the new rating side by side. A fix counts only when its test passes.

## What to judge

Ratings to give: `direct`, `complete`, `alone`, `clear`.

- `direct`: under a question, is the first paragraph the answer, in 10 to 70 words?
- `complete`: price, time, place, who it is for, how it works, what can go wrong: is each one answered somewhere?
- `alone`: read one passage out loud without the rest. Does it still make sense and name its subject?
- `clear`: would a 12-year-old follow it?
- `questions`: 8 to 15, from every stage: what is it, is it for me, what does it cost, how do I start, how does it compare, what if it goes wrong. This is the heart of the report.

## Say it straight

Good news and bad news in the same plain voice. No promise of rankings, traffic or a place in an answer: nobody can sell that. Not tested is not the same as fine: name what was not tested.

## Agents in this skill

The agents named here (`arcvance-aeo`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
