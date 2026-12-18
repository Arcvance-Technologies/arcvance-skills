---
name: arc-setup
description: First-time Arcvance setup, covering checks, tracker and explanation style. Normally run by /arcvance.
disable-model-invocation: true
---

# Setup

Runs once per project, in under a minute. Arcvance talks and writes in English. `ARC` is the conductor's state tool.

## 1. Checks, in the setup agent

Start the `arcvance-skills:setup` agent with job `questions` and the full `ARC` command. It runs `ARC doctor` and the checks below, and returns what is missing and the question cards. Fix anything `MISSING` that blocks (Node.js, git identity) before asking anything.

## 2. The questions, in one go

Ask S1 and S2 from `arcvance/references/standard-questions.md` in one AskUserQuestion call, word for word, with their options in that order. The tool's **Other** lets them type anything that does not fit.

1. **Where should tickets go?** Files in this project (Recommended), Jira, GitHub Issues, Linear. "Other" covers GitLab, Trello, Azure DevOps, ClickUp and the rest.
2. **How should I explain things?** Simple words (Recommended), or Technical detail.

The setup is per project folder, not per idea: a second idea in the same project reuses it (`ARC new` says `REUSED SETUP`), and a folder above the repository never counts.

## 3. Check the tracker

For anything but local files, send the choice to the same agent with job `check tracker`:

- **GitHub / GitLab**: `gh auth status` or `glab auth status`, and which repository.
- **Jira, Linear and others**: a connected tool found with ToolSearch. If there is none, tell them how to connect the vendor's official MCP server or CLI, from its current documentation. They sign in themselves; never take a token in chat.
- It confirms the project or board by reading it. It creates nothing.

Not connected yet is fine: save the choice with `trackerReady` as `no`. Tickets are always written locally first, so nothing is blocked.

## 4. Who is signed in

The questions of an idea belong to one person: whoever is signed in when it starts (`git config user.email` and `git config user.name`).

- Both set: say in one line "Questions will be answered as <name> <email>; only you can answer them."
- Missing: ask, as multiple choice, **Set it now** (recommended: they give their name and email, and you run `git config user.name "<name>"` and `git config user.email "<email>"`) or **I will set it myself**. Without it, `ARC new` refuses to start an idea.

This keeps a teammate from answering by mistake. It is not a password; say so if asked.

## 5. Extras

Mention only what is missing, with what it is for. Install nothing without a yes.

- Web search: needed by discover and market.
- REA tools (`mcp__rea__*`, or the `rea` command): needed for deep reverse engineering. Official setup: `npx rea-agents setup`.

## 6. Save

```
ARC config language "English" docs "English" tracker "<local|jira|github|linear|...>" trackerTarget "<repository or project key, or none>" trackerReady "<yes|no>" style "<simple|technical>"
```

Confirm in one line, say any of it can be changed later just by asking, and go straight on to the idea.
