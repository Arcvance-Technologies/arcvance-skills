---
name: arcvance-access
description: "Check if everyone can use a site, with a keyboard, a screen reader or poor eyesight (accessibility, WCAG 2.2, a11y). Tried in a real browser, with a rating, a PDF and fix prompts."
argument-hint: "address of the site, localhost works too"
---

# Access: a site everyone can use

Target: $ARGUMENTS

`C` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/check.mjs"`.

1. **Target.** A running site. Only source code here: ask to start it, and use the localhost address. It needs Chrome, Edge, Brave or Chromium on this computer.
2. **Check** with the `arcvance-access` agent: give it the address, the most important journey (such as "book a slot") and the skills folder `${CLAUDE_SKILL_DIR}/files`. It presses Tab through the pages, measures colours, looks at 320 pixels width, judges texts and order, and returns `<dir>`.
3. **Show it now**, in at most eight lines: the rating with its word; first who is locked out today and where; the three biggest fixes; what was not checked; the PDF's path.
4. **Fix.** Ask (AskUserQuestion): what locks people out (Recommended), all, or nothing. Follow `fix-prompts.md` one at a time. Use the real element (`button`, `label`, `a`) before any special markup. A colour that has to change: show the new one next to the old one and let them choose, once for the whole site.
5. **Check again** and show both ratings.
6. **Then a person.** Offer a ten-minute list for trying the most important journey with the keyboard only and with VoiceOver or NVDA.

A program finds perhaps half of all barriers. So never call a site "accessible" or "compliant" because of this rating, and give no legal advice.

## Agents in this skill

The agents named here (`arcvance-access`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
