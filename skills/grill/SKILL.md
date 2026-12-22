---
name: grill
description: Interview me about any plan, idea or decision until we share one understanding. Use /arcvance-skills:grill when you want to stress-test your thinking outside the phases.
argument-hint: "What plan or decision should I grill you on?"
disable-model-invocation: true
---

# Grill

A standalone interview. It works anywhere: before an idea has a name, in the middle of a phase, or on a decision that has nothing to do with software.

The thinking happens in the `arcvance-skills:grill` agent; you ask. Start it with the topic, this folder, the skills folder `${CLAUDE_SKILL_DIR}/..` and the answers so far, and with the `modelThink` of `.arcvance/me.json` as its `model` when that is set. It looks up the facts, builds the design tree and returns one round of question cards (`${CLAUDE_SKILL_DIR}/../arcvance/references/grilling.md`). Ask each round in AskUserQuestion: the recommended option first, **Not sure**, and the tool's **Other**. Send the answers back to the same agent with SendMessage, and repeat until it returns `frontier empty`.

The user's topic: $ARGUMENTS

- If `.arcvance/` exists in this folder, read the active idea's glossary and decision records first, use its words, and write any settled term to `05-glossary.md` and any hard-to-reverse decision to `adr/` as you go. Without `.arcvance/`, keep the notes in the conversation.
- Do not start building, planning or writing the document. When the frontier is empty, say so, restate the shared understanding in six lines or fewer, and ask: **That is right** (recommended), **Something is missing**, plus Other. Do nothing further until they confirm.
- A question the user cannot answer alone is not dropped: offer `/arcvance-skills:questionnaire` to turn it into a document for the person who can.
