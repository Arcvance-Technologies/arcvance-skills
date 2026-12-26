---
name: arc-design
description: Show the owner three themes to pick from, then one screen at a time, each with their yes, before anything is built. Normally run by /arcvance.
disable-model-invocation: true
---

# Design

Work like a designer sitting beside the client: **three themes, they pick one. One screen, they like it. Then the next screen.** Never show more at once. The build is compared with exactly those screens.

Sources: `05-brd.md`, `05-glossary.md`, the choices in `06-stack.md`, the API in `07-system.md`, the journeys in `01-discover.md`. Read `references/grilling.md` and `references/ui-rules.md` in the arcvance skill folder, and [styles.md](references/styles.md) and [kit.md](references/kit.md) here, before you start.

`D` is `node "<skills folder>/arcvance/scripts/design.mjs"`, typed in full. It checks the pages, takes the pictures and makes the PDFs. It refuses pale text (light and dark), small buttons, sideways scrolling, own colours or text sizes and dead links: fix what it names. Don't read its code; it says what is wrong.

One card a round in `round.md`, then return. The tool refuses a screen before the one ahead of it has its yes.

## Step 1: three themes and colours

No questions first: the pictures are the question. Look up the logo, colours, font, and who holds the screen and where.

1. Write `design/design.json` (below) with all screens, in the order people meet them. Every must requirement has a screen, or a reason in `none`.
2. Take **three directions** from `styles.md`: a finished theme, main colour and structure each, all different.
3. `D theme <idea>/design A hearth` puts the theme and the components in `options/A`. The client's colour (`--primary "#1f5b43"`) goes in the one you recommend; `"brand"` with the rule only if no other colour is allowed. Draw the first real screen (`samples`: one) in each, `options/A/S1.html`, from the parts in `kit.md`.
4. `D options <idea>/design` makes `design-options.pdf` and a picture. Look at every picture as "Before the owner sees it" in `styles.md` says.
5. Card `Q-design-look`: an option per letter, "A: <name>", its colours, feel and what it gives up in two short sentences, your recommendation first. Say in `why`: their colour or logo goes into any, and they can mix.

A mix ("B with the colours of A") or none: draw it, run `D options` again, card `Q-design-look-2`.

**An existing product** keeps its look: its tokens from the code, and where they come from in `"look"`. Skip this step and draw with its own components, not the kit.

## Step 2: one screen, a yes, the next screen

First put the letter in `chosen`; `D theme <idea>/design screens` puts the theme there. Then for S1, S2 and on, **one per round**:

1. Draw `screens/S1.html` and the states people will meet in it, `screens/S1.empty.html`: loading, empty, error, success, no permission, slow network, and its own from the BRD rules.
2. `D screen <idea>/design S1` makes `design-S1.pdf` and a picture. Look at them.
3. Card `Q-design-S1`: "S1 <name>: do you like it?" with **Yes, next screen** (recommended; on the last one **Yes, that is all**) and **Change something**. Return. Don't draw S2 yet.
4. A yes: the next screen. A change: make it, run `D screen` again, card `Q-design-S1-2`. What they said about one screen counts for all that follow.

After the last yes: follow the main journey through its links once. `D screens <idea>/design` makes `design-screens.pdf` with all of them, and `design/theme/` for the build. If a later change touched approved screens, it asks for one more yes (`Q-design-screens`). Then `frontier empty`.

Not sure, ask the client: carry on with your recommendation; they get the PDF to send.

## How to draw

- One HTML file per screen or state, written directly, from the parts in `kit.md`. Pictures: the client's own files, or `data-photo` with what to take.
- **Buildable as drawn**: only what the chosen kit and stack can do. Anything special is named in `08-design.md`.
- Another component library than shadcn/ui in `06-stack.md`: the same theme goes in through `tokens.json`; name in `08-design.md` which part of theirs replaces which.
- Real words in glossary terms, and real-looking data of this product. Wrap data that changes in `data-sample`; every other word must be the same in the build.
- `data-main` on the one main action. A screen that is only read: `data-no-main` on `<body>`.
- Links between screens are real (`href="S2.html"`), so the folder can be clicked through.
- Works from 320 pixels wide. For children: `ui-rules.md`.

```json
{ "product": "Groomly", "devices": ["phone", "desktop"], "samples": ["S1"], "recommend": "B", "because": "why it fits these people", "chosen": "",
  "directions": [{ "id": "A", "name": "Calm counter", "theme": "hearth", "style": "Guided, one step at a time", "feel": "one sentence", "good": "for whom, when", "less": "what it gives up" }],
  "screens": [{ "id": "S1", "name": "Home", "who": "Pet owner", "does": "Finds a free time", "covers": ["F1"], "goes": ["S2"], "states": [{ "id": "empty", "name": "No free time" }] }],
  "none": { "F9": "runs at night, nobody sees it" } }
```

`devices`: the main one first; `"main": "desktop"` on a screen used mostly on another one, so its states are drawn there. `opens` on a screen reached from outside, such as an email. No screens at all (an API): only `product` and `noScreens` with the reason.

A rule that must be felt (a hold timer, a price that changes): also a throwaway `prototype/<rule>.html`, a button per action and the state after each.

## Job write: `08-design.md`

Short, because the screens say the rest: the look in three lines and why it was picked · screen map (mermaid) · per screen the rules a picture cannot show (what loads first, limits, keyboard order, where data comes from) · components: used as they are, changed, own · accessibility · what is special to build · open points. Run the checklist in `ui-rules.md` and name the lines that failed.
