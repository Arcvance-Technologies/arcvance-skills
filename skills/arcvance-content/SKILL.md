---
name: arcvance-content
description: "Write the pages and answers a website is missing, from the SEO, AEO and GEO reports, using only the owner's real facts. Use for website texts, FAQ answers, articles or product pages."
argument-hint: "what to write, or nothing to see what is missing"
---

# Content: the page that answers the question

To write: $ARGUMENTS

`T` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/content.mjs"`.

1. **What is missing.** `T gaps` lists the questions the last reports found without a good answer. No report yet: offer `/arcvance-aeo` first, or take the page they name. Suggest the three that bring customers closest to a decision, such as price, fit and "how does it work", and ask which (AskUserQuestion). At most three pages at a time.
2. **Get the facts.** `T facts` shows what is known. For the chosen pages ask the owner what only they know, at most six questions in one go: numbers, prices, how they really do it, a true example, what they do not do, who may be named. Write the answers down in `.arcvance/content/facts.md`, one line each with the date and "from the owner". Nothing else goes in there. "I don't know" is fine: it stays open in the text.
3. **Write** with the `arcvance-content` agent: give it the pages, the site, and the skills folder `${CLAUDE_SKILL_DIR}/files`. It writes drafts to `.arcvance/content/drafts/` and checks them.
4. **Show each draft** in full, one at a time, with what the owner still has to say. Ask: is it true, and would you say it like this? Their corrections go into the facts too.
5. **Put it in**, after a yes: into the site's own page or content file, in the site's style, with title, description, a link from a page people visit, and the sitemap. Show the change. Never publish or push without a yes.
6. **Check again** with the report that found the gap: the question must now be answered.

## Say it straight

No invented number, customer, review or quotation, ever, also not "as an example". A page nobody needs is not written: ten thin pages hurt more than none. No promise of rankings.

## Agents in this skill

The agents named here (`arcvance-content`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
