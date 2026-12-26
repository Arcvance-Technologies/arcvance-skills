---
name: arcvance-geo
description: "Check whether ChatGPT, Claude, Gemini, Perplexity and Copilot can read, name and link a website (GEO). Asks them, shows who is named instead, and gives a rating, a PDF report and prompts that fix it."
argument-hint: "website address, localhost address, folder or draft file; add deep for Opus"
---

# GEO: be named by AI assistants

Rates how ready the site is to be named and linked by AI assistants, then asks them the questions customers ask and shows who they name instead.

Target: $ARGUMENTS

`V` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/visibility.mjs"`. How it all works: `${CLAUDE_SKILL_DIR}/files/arcvance/references/visibility.md`.

## Steps

1. **Target.** Take it from the message. None given: look for the project's own site (its homepage in `package.json`, a README link) and ask with AskUserQuestion, offering what you found. Source code without a running site: ask to start it, then use the localhost address. Someone else's site is fine: only public pages are read, politely.
2. **Audit.** `deep` in the request, as a word of its own: take it out of the target and start the agent with `model` `opus`, which judges the content more closely and uses more of their plan; no Opus on the plan: say so and go on without it. Otherwise name no model. Start the `arcvance-geo` agent with the target, the skills folder `${CLAUDE_SKILL_DIR}/files` and anything the owner said about the brand. It rates the site, reads the pages, writes the review and the first report, and returns the folder `<dir>`.
3. **Show it now**, in at most eight lines: the rating with its word, the change since last time, the three biggest fixes, and the path of the PDF. If the PDF could not be made, say why and give the HTML.
4. **Ask the assistants.** Ask with AskUserQuestion:
   - **Ask Claude now, I paste the rest (Recommended)**: `V ask <dir>` (it uses their own Claude plan), then show `ask-the-assistants.md` for ChatGPT, Gemini, Perplexity and Copilot
   - **Only Claude**: `V ask <dir>`
   - **Skip**: the report says they were not asked
   A pasted reply: save it to a file as it is, `V add <dir> <assistant> <file>`. Then `V report <dir>` again. No API keys are used: never ask for one.
5. **Fix.** Ask which fixes to make: the three biggest (Recommended), all, or none, the prompts are enough. Only when the site's code is in this project. Follow the prompts in `fix-prompts.md` in order, one at a time, and show each change. An `[ADD: ...]` waits for the owner's real answer. Never push or publish without a yes.
6. **Check again.** Audit the localhost address with the fixes, or the live one after it is published, and show the old and the new rating side by side. A fix counts only when its test passes.

## What to judge

Ratings to give: `facts`, `proof`, `identity`, `original`.

- `facts`: numbers, names, prices, results that someone could repeat, or only adjectives?
- `proof`: is a claim backed by a source, a named customer, a case with a result?
- `identity`: from the first page alone, can you say in one sentence what this is, for whom, and where? Is the name used the same way everywhere?
- `original`: is there anything here an assistant could not get from ten other sites?
- `questions`: 8 to 12 a customer would ask an assistant before knowing this site. Judge whether the site gives an assistant enough to answer and name it.
- When assistants name others, look at what those pages have that this one does not, and say that. Never suggest fake reviews, hidden text, planted forum posts or text written to trick a model.

## Say it straight

Good news and bad news in the same plain voice. No promise of rankings, traffic or a place in an answer: nobody can sell that. Not tested is not the same as fine: name what was not tested.

## Agents in this skill

The agents named here (`arcvance-geo`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
