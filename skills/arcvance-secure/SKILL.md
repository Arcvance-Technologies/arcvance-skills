---
name: arcvance-secure
description: "Check a repository for security. Reads every commit on GitHub for leaked keys and .env files, then packages, code, settings and the live site. Gives a rating, a PDF and fix prompts. Use for leaked keys, \"is my repo safe\", or before making code public."
argument-hint: "folder, owner/repo or nothing for this project"
---

# Secure: no key in any commit, no open door

Deleting a key in a new commit does not remove it from the old one. This reads all of them first, then checks the rest.

Target: $ARGUMENTS

`SEC` is `node "${CLAUDE_SKILL_DIR}/files/arcvance/scripts/secure.mjs"`.

**Never show, repeat, copy or ask for the value of a key**, and never try one out. Every command here covers values; so does everything you write. Do not open a `.env` file or print an old commit that holds a key. Someone pastes a key: do not use it, tell them it must now be cancelled.

## Steps

1. **Target.** Nothing given: this project. Only repositories and sites that are theirs, or that they were asked to check: if it is not clear, ask. Ask for the address of the live site if the project has one; with it, `SEC` also looks whether `/.env` or `/.git` is open.
2. **Check.** Start the `arcvance-secure` agent with the target, the site, the full `SEC` command and this skill's path. It reads every commit (all branches, tags and pull requests online, and what is only on this computer), judges what the rules cannot, and returns the folder `<dir>`.
3. **Show it now**, in at most ten lines: the rating with its word; first every open key (what, which file, id, where to cancel it); the next two fixes; what could not be checked; the PDF's path.
4. **An open key comes before everything else.** Walk them through it, one key at a time, in this order: they cancel it at its service and make a new one; the new one goes into the hosting's settings and their own `.env`, typed by them; the code reads it from there; they look in that service's log for use they do not know. Then `SEC mark <id> revoked "<date>"`. A key in a commit that is not online yet only needs to leave that commit before the push.
5. **Ask what to fix** (AskUserQuestion): the most important three (Recommended), all, or nothing, the prompts are enough. Follow `fix-prompts.md` in order, one at a time, and show each change.
6. **Stop the next one.** Offer `SEC guard on`: from then on a commit with a key or a `.env` file is refused on this computer. Suggest GitHub's push protection too, for the whole team.
7. **Check again** with a new `audit`, and show the old and the new rating side by side.

## Needs a separate yes, each time

- Rewriting the history or a force push. It changes every commit, everyone has to clone again, and copies elsewhere stay. A cancelled key is the real fix; say so.
- Changing a GitHub setting, a live server or a package's major version.
- `mark <id> not-a-secret`: only in the owner's own words.

## Say it straight

The rating covers what was read, by fixed rules and one careful look. It is no penetration test and no promise that nobody has the key already. Name what was not checked.

## Agents in this skill

The agents named here (`arcvance-secure`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
