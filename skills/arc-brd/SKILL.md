---
name: arc-brd
description: Plan an idea and write its Business Requirements Document after asking what matters. Normally run by /arcvance.
disable-model-invocation: true
---

# BRD

Write the document everyone agrees on before any technology is chosen. Write `05-brd.md`. Sources: the files before it, and the user's answers.

## Ask

Draft silently first, then ask only where the draft has a hole that changes the product. Usual holes, most important first:

1. Who uses it, and which of them matters most at launch? Think of every side: customer, partner, staff, admin.
2. Which extra features from discover go in the first version? Recommend one or two, not all.
3. First country, languages and currencies.
4. Where it runs: web, Android, iPhone, counter device.
5. The business rules of this domain. For reservations: how long a seat is held, cancellation and refund, limits per person, group booking, what happens on a double payment.
6. Who supplies the content or stock, and how it gets in.
7. Deadline and budget.
8. What would make them call it a success after three months.

Ask in rounds of up to four and stop when the remaining gaps have safe defaults. Record those as assumptions.

## Write

```markdown
# <Name>: Business Requirements
Version · Date · Status: draft

## 1. Summary            what, for whom, why, in half a page
## 2. Goals              each with a number and a date
## 3. Users              each with what they need most
## 4. Scope              first version / later / not doing, each with a reason
## 5. Journeys           J1, J2...: numbered steps, then what happens when it goes wrong
## 6. Requirements
| ID | Requirement | Priority | Done when | From |      IDs are F1, F2...; priority is must, should or could
## 7. Business rules     R1, R2...: exact numbers, no "reasonable time"
## 8. Quality            speed, availability, users at once, privacy, accessibility, languages
## 9. Money              how it earns, prices, fees, refunds
## 10. Laws and data     personal data held, why, how long
## 11. Plan              milestones, smallest useful version first
## 12. Risks             including the verdict's doubts, each with an answer
## 13. Assumptions and open questions   each with an owner
```

- **From** points to where a requirement came from: a discover finding, a market fact, or the user. A requirement with no origin is cut or asked about.
- **Done when** is something a person can check by using the product.
- Priorities are must, should, could. If more than about 60% is must, push back and cut.
- No technology names, except where the user has a real limit, such as an existing system.

## Check, then hand over

Does every journey have its failure path? Does every must have a check? Does anything contradict? Fix, then show the user the scope, the rules and the open questions rather than the whole file, and ask for approval. Once approved, set the status to approved. A later change raises the version and adds a line on what changed.
