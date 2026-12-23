---
name: arc-design
description: Design the screens, flows and states from the BRD. Normally run by /arcvance.
disable-model-invocation: true
---

# Design

Decide what people see and do, precisely enough to build without guessing, and let them try it before it is built. Write `08-design.md`. Sources: `05-brd.md`, `05-glossary.md`, the choices in `06-stack.md`, the API in `07-system.md` and the journeys in `01-discover.md`.

Read `references/grilling.md` (how to ask) and `references/ui-rules.md` (the priority ladder, tokens and the pre-delivery checklist) in the arcvance skill folder before you start.

## 1. Decide what question the design must answer

A design is a set of answers. Name the open questions first, and pick the right tool for each:

| Question | Tool |
|---|---|
| What should it look and feel like? | A throwaway **UI prototype** with two or three directions in one file |
| Does this flow or rule feel right? (a booking, a marking rule, a hold timer) | A throwaway **logic prototype**: a single HTML file with the state shown after every action |
| Which words, structure, order? | Write the real copy and the screen map, and test it in the prototype |

If the user is away and the question is unclear, choose the branch that fits the main journey and state the assumption at the top.

## 2. Ask: the design tree

Run job `questions` as `grilling.md` says. Look up first: the brand files in the repository, the chosen UI kit's docs, the accessibility rules that apply (WCAG 2.2 AA unless the BRD says otherwise). Then ask, with a recommended option each:

- Is there a brand already: logo, colours, font, an existing product to match?
- Two or three products whose feel they like, and exactly what they like (never copy their look).
- Who is on the screen, how old, with what help (a parent beside the child, a tutor on a laptop, a person in a queue), and on which device?
- How should it feel? Offer two or three concrete directions you describe in a line each.
- The one action each main screen must make easy, taken from the journeys, to be confirmed.
- Tone of the words: how formal, which language level, what is never said (for children and money, this matters).
- What this product must never look like.

Draft first and never ask what the BRD or the stack settled (`grilling.md`). A visual question (layout, density, colour direction, navigation) is shown, not described: build a small option page, `prototype/options-<n>.html`, with each option on the same real screen of this product and real sample data, and ask with it open, its options named as on the page. One page per question; never build one for what a sentence settles.

## 3. Design

1. **Screen map**: every screen, which journey step it serves, and how people move between them (mermaid). A screen that serves no journey goes.
2. **Each screen**: its one main action, what it shows in order of importance, and where the data comes from.
3. **Every state**: loading, empty, error, success, no permission, slow or lost network, plus the domain's own states from the BRD rules. Write the real words shown, in glossary terms.
4. **Look**: colours, type, spacing and corners as exact values in three token layers (primitive, semantic, component) from `ui-rules.md`, for light and dark if needed. Text contrast 4.5:1 or better.
5. **Components**: use the chosen framework's official or recommended kit. List what is used as is, what is changed, and what is custom.
6. **For everyone**: keyboard use, screen reader names, touch targets, text that grows, and meaning never by colour alone. Leave room for longer words in other languages. For children's products: reading level, no dark patterns, no pressure timers unless a rule requires one.

Follow the platform's own guidelines. Take ideas from other products, never their look.

## 4. Prototype it

Build `prototype/index.html` in the idea's folder, one file, made-up data, no persistence, clearly marked "PROTOTYPE: throw away".

- **UI question**: two or three directions of the main journey, switchable with a visible control, each differing in structure and feel, not only colour. Name the directions.
- **Version one is "Smallest useful"**: two directions of the main screen only, on the one option page that asks which to keep. Then build just the chosen one here, for the main journey.
- **Logic question**: the state model with buttons for every action, and the full state printed after each one.
- Open it, click through the main journey and one failure path yourself, and check it prints no errors. Show it to the user and ask which direction to keep and what is wrong with it.
- The owner may not be able to open the file where they are (a phone, a chat away from this computer). So before asking, give each direction as a short walkthrough in words: the main screen top to bottom, what one tap does, how it differs from the others. With a browser tool, add one picture with every direction's main screen beside each other. Put the walkthroughs in `08-design.md` too.
- The prototype is never the product. Fold the validated decision into `08-design.md`, and say in the file which parts the prototype settled. Keep the file only as a reference.

## 5. File

Direction in three lines · Each direction in words (the walkthrough) · What the prototype settled and what it did not · Screen map · Screens with states and text · Look · Components · Accessibility · Open points.

Run the pre-delivery checklist in `ui-rules.md` on the prototype and say which lines failed. Check that every must requirement has a screen or a reason not to, and that every word shown is a glossary word. Then return; Arc Pilot reports it and carries on.
