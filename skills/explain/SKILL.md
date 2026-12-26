---
name: explain
description: "Stop, that did not land. Re-explain the last message in simple words with the project's own terms. Use /explain when something was too technical or unclear."
argument-hint: "What should I explain again? (optional)"
effort: low
disable-model-invocation: true
---

# Explain again

The user did not understand where things have got to. Re-pitch it: $ARGUMENTS

Start the `arcvance-explain` agent with the text that did not land (your last message, word for word), what the user asked, and the idea's folder if there is one. Show what it returns. It follows these steps:

1. Say in one line what the thing is for and what question or decision it is about, as context for someone who just walked in.
2. Explain in short sentences of plain English words. One idea per sentence. No jargon: if a technical word is needed, say it once and explain it in a few words.
3. Use only the terms in `05-glossary.md` when it exists. If you used a word that is not there, define it.
4. Give one concrete example from the user's own product.
5. End with what they need to decide, if anything, as a multiple-choice question with a recommended answer and an Other way out.

Do not repeat the same text more simply by deleting words. Re-think it.

## Agents in this skill

The agents named here (`arcvance-explain`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
