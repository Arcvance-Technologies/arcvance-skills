---
name: arcvance-care
description: "The monthly health check of a live product. Uptime, certificate, domain, broken links, speed, old packages, backup and cost, compared with last time. Use for maintenance or \"is everything still fine\"."
argument-hint: "address of the live site, and the code folder if it is elsewhere"
---

# Care: once a month, before a customer notices

Target: $ARGUMENTS

`C` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/check.mjs"`.

1. **Target.** The address of the live site; not given: look in the README, `package.json` or the last check and offer it. Without a site (a tool, an app) the code alone is checked.
2. **Ask what no program can know**, in one go (AskUserQuestion), only what is not saved yet or older than 90 days: was a backup really brought back, and when; who is told when the site is down, and how; what last month cost; when the domain runs out. "I don't know" is a good answer: it becomes the first thing to do. Save only what they said:
   - `C fact backup <date> "<what was brought back, and where>"`, `C fact alarm <date> "<who, how>"`
   - `C fact cost <date> <amount> <INR>`, `C fact domain <date it runs out>`
3. **Check** with the `arcvance-care` agent: give it the address, the code folder and the skills folder `${CLAUDE_SKILL_DIR}/files`. It returns `<dir>`.
4. **Show it now**, in at most eight lines: the rating and the change since last time, what has a date (certificate, domain, language version), what broke, the next two things to do, what could not be checked, the PDF's path.
5. **Repair.** Ask which: what is broken (Recommended), all, or nothing. One at a time from `fix-prompts.md`, small package updates together, each big one alone with the tests run before and after. Nothing goes live without a yes.
6. **Next month.** Suggest a day and a reminder in their own calendar. Do not promise to come back by yourself: this check runs only when somebody starts it.

A check on one day says nothing about yesterday: for that they need a service that looks every minute. Say so when there is none.

## Agents in this skill

The agents named here (`arcvance-care`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
