---
name: arc-setup
description: First-time Arcvance setup, covering language, tracker and document choices. Normally run by /arcvance.
disable-model-invocation: true
---

# Setup

Runs once per project, in under a minute. `ARC` is the conductor's state tool. Run `ARC doctor` first and fix anything `MISSING` that blocks (Node.js, git identity) before asking anything.

## 1. Language, alone and first

Ask with AskUserQuestion, in all three languages:

> Which language should we talk in? / हम किस भाषा में बात करें? / આપણે કઈ ભાષામાં વાત કરીએ?

Options: English, हिन्दी (Hindi), ગુજરાતી (Gujarati). "Other" accepts any language. If the user already wrote in Hindi or Gujarati, put that one first.

Ask everything after this in the language they chose.

## 2. The rest, in one go

Ask these in one AskUserQuestion call (up to four questions), each multiple choice with the recommended option first. The tool's **Other** lets them type anything that does not fit.

1. **Writing style of the language** (Hindi and Gujarati only): own script, or English letters ("mujhe app banana hai"). Recommend the one they have been typing in.
2. **Where tickets go**: files in this project (recommended to start, nothing to connect), Jira, GitHub Issues, Linear. "Other" covers GitLab, Trello, Azure DevOps, ClickUp and the rest.
3. **Language of the documents** (BRD, tickets): English (recommended, since developers and clients usually share them), or the language of the conversation.
4. **How to explain things**: simple words, or technical detail.

## 3. Check the tracker

For anything but local files:

- **GitHub / GitLab**: run `gh auth status` or `glab auth status`, and confirm which repository.
- **Jira, Linear and others**: look for a connected tool with ToolSearch. If there is none, tell them how to connect the vendor's official MCP server or CLI, from its current documentation. They sign in themselves; never take a token in chat.
- Confirm the project or board by reading it. Create nothing.

Not connected yet is fine: save the choice with `trackerReady` as `no`. Tickets are always written locally first, so nothing is blocked.

## 4. Who is signed in

The questions of an idea belong to one person: whoever is signed in when it starts. Run `git config user.email` and `git config user.name`.

- Both set: say in one line "Questions will be answered as <name> <email>; only you can answer them."
- Missing: ask, as multiple choice, **Set it now** (recommended: they give their name and email, and you run `git config user.name "<name>"` and `git config user.email "<email>"`) or **I will set it myself**. Without it, `ARC new` refuses to start an idea.

This keeps a teammate from answering by mistake. It is not a password; say so if asked.

## 5. Extras

Check these quietly and mention only what is missing, with what it is for. Install nothing without a yes.

- Web search: needed by discover and market.
- REA tools (`mcp__rea__*`, or the `rea` command): needed for deep reverse engineering. Official setup: `npx rea-agents setup`.

## 6. Save

```
ARC config language "<language>" script "<native|roman>" docs "<language>" tracker "<local|jira|github|linear|...>" trackerTarget "<repository or project key, or none>" trackerReady "<yes|no>" style "<simple|technical>"
```

Confirm in one line, say any of it can be changed later just by asking, and return to the conductor.
