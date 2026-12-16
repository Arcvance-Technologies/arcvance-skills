---
name: grill
description: Interview me about any plan, idea or decision until we share one understanding. Use /arcvance:grill when you want to stress-test your thinking outside the phases.
argument-hint: "What plan or decision should I grill you on?"
disable-model-invocation: true
---

# Grill

A standalone interview. It works anywhere: before an idea has a name, in the middle of a phase, or on a decision that has nothing to do with software.

Read `${CLAUDE_SKILL_DIR}/../arcvance/references/grilling.md` and follow it exactly: first check what is already known, build the design tree, ask the frontier in rounds as multiple-choice questions with a recommended answer and an Other way out, look up facts yourself, stress-test with scenarios, and stop only when the frontier is empty.

The user's topic: $ARGUMENTS

- If `.arcvance/` exists in this folder, read the active idea's glossary and decision records first, use its words, and write any settled term to `05-glossary.md` and any hard-to-reverse decision to `adr/` as you go. Without `.arcvance/`, keep the notes in the conversation.
- Do not start building, planning or writing the document. When the frontier is empty, say so, restate the shared understanding in six lines or fewer, and ask: **That is right** (recommended), **Something is missing**, plus Other. Do nothing further until they confirm.
- A question the user cannot answer alone is not dropped: offer `/arcvance:questionnaire` to turn it into a document for the person who can.
