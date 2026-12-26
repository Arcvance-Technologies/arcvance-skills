---
name: questionnaire
description: "Turn a decision I cannot answer alone into a questionnaire for someone else to fill in, such as a lawyer, a tutor, a client or a developer. Use /questionnaire."
argument-hint: "What do you need to find out, and from whom?"
effort: low
disable-model-invocation: true
---

# Questionnaire

Some questions only another person can answer: the rules for vetting tutors, what a client's system really does, whether a licence allows a use. This skill writes the document you hand to that person. The user's note: $ARGUMENTS

**Grill the send, not the subject.** Ask the user only about the send, which they can always answer. Use multiple-choice questions with a recommended answer and an Other way out (see `${CLAUDE_SKILL_DIR}/files/arcvance/references/grilling.md`).

1. **Who is it going to?** Their role, what they know that the user does not, how they relate to the user. This fixes the tone and how much context the document needs.
2. **What do you need back?** The decisions or facts the user cannot settle alone. Done when there is a concrete list.
3. **Look up what you can first.** Do not ask the recipient anything an official page answers. Put what you found in the context paragraph with its link.
4. **Write it** with the `arcvance-questionnaire` agent: give it the recipient, the list and the folder. It writes `questionnaire-<slug>.md` in the idea's folder (or the current folder): purpose and the decision riding on it, who it is from and to, one paragraph of context, how to answer (partial answers and "I don't know" are useful), then questions in themes, most important first. Each question is one idea with an answer line beneath and, only if it could be misread, one line on why it matters. End with "Anything else we should know?"

The agent records each open question in the BRD's open-questions section with the recipient as its owner. Report the path it returns.

## Agents in this skill

The agents named here (`arcvance-questionnaire`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
