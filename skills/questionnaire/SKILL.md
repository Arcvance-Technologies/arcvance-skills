---
name: questionnaire
description: Turn a decision I cannot answer alone into a questionnaire for someone else to fill in, such as a lawyer, a tutor, a client or a developer. Use /arcvance-skills:questionnaire.
argument-hint: "What do you need to find out, and from whom?"
effort: low
disable-model-invocation: true
---

# Questionnaire

Some questions only another person can answer: the rules for vetting tutors, what a client's system really does, whether a licence allows a use. This skill writes the document you hand to that person. The user's note: $ARGUMENTS

**Grill the send, not the subject.** Ask the user only about the send, which they can always answer. Use multiple-choice questions with a recommended answer and an Other way out (see `${CLAUDE_SKILL_DIR}/../arcvance/references/grilling.md`).

1. **Who is it going to?** Their role, what they know that the user does not, how they relate to the user. This fixes the tone and how much context the document needs.
2. **What do you need back?** The decisions or facts the user cannot settle alone. Done when there is a concrete list.
3. **Look up what you can first.** Do not ask the recipient anything an official page answers. Put what you found in the context paragraph with its link.
4. **Write it** with the `arcvance-skills:questionnaire` agent: give it the recipient, the list and the folder. It writes `questionnaire-<slug>.md` in the idea's folder (or the current folder): purpose and the decision riding on it, who it is from and to, one paragraph of context, how to answer (partial answers and "I don't know" are useful), then questions in themes, most important first. Each question is one idea with an answer line beneath and, only if it could be misread, one line on why it matters. End with "Anything else we should know?"

The agent records each open question in the BRD's open-questions section with the recipient as its owner. Report the path it returns.
