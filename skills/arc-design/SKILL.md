---
name: arc-design
description: Design the screens, flows and states from the BRD. Normally run by /arcvance.
disable-model-invocation: true
---

# Design

Decide what people see and do, precisely enough to build without guessing. Write `08-design.md`. Sources: `05-brd.md` sections 3 to 8, the API in `07-system.md`, and the journeys in `01-discover.md`.

## Ask

1. Is there a brand already: logo, colours, font, an existing product to match?
2. Two or three products whose feel they like, and what exactly they like.
3. How should it feel: choose between two or three concrete directions you describe.
4. Where are people when they use it: on a phone in a queue, at a desk, at a counter?

## Design

1. **Screen map**: every screen, which journey step it serves, and how people move between them (mermaid). A screen that serves no journey goes.
2. **Each screen**: its one main action, what it shows in order of importance, and where the data comes from.
3. **Every state**: loading, empty, error, success, no permission, slow or lost network, plus the domain's own, such as the seat that was just taken and the hold that ran out. Write the real words shown.
4. **Look**: colours, type, spacing and corners as exact values, for light and dark if needed. Keep text contrast at 4.5:1 or better.
5. **Components**: use the chosen framework's official or recommended kit. List what is used as is, what is changed, and what is custom.
6. **For everyone**: keyboard use, screen reader names, touch targets, text that grows. Never show meaning by colour alone, which matters on a seat map. Leave room for longer words in other languages, and check that the font supports them.

Follow the platform's own guidelines. Take ideas from other products, never their look.

## Show it

Offer a clickable HTML prototype of the main journey with made-up data, saved as `prototype/index.html` in the idea's folder. It is thrown away later, so keep it to one file. Words alone rarely get an honest opinion.

## File

Direction in three lines · Screen map · Screens with states and text · Look · Components · Accessibility · Open points.

Check that every must requirement has a screen or a reason not to. Then ask for approval.
