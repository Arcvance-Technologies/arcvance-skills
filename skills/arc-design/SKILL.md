---
name: arc-design
description: Show the owner looks to pick from and every screen as pictures, before anything is built. Normally run by /arcvance.
disable-model-invocation: true
---

# Design

Nothing is built that the owner has not seen. They pick a look from pictures, then see every screen, then say yes. The build is compared with exactly those screens, so nobody does the work twice.

Sources: `05-brd.md`, `05-glossary.md`, the choices in `06-stack.md`, the API in `07-system.md`, the journeys in `01-discover.md`. Read `references/grilling.md` and `references/ui-rules.md` in the arcvance skill folder, and [styles.md](references/styles.md) and [kit.md](references/kit.md) here, before you start.

`D` is `node "<skills folder>/arcvance/scripts/design.mjs"`, typed in full. It checks the pages, takes the pictures and makes the PDFs. It refuses pale text (light and dark), small buttons, sideways scrolling, own colours or text sizes and dead links: fix what it names. Don't read its code; it says what is wrong.

## Round 1: ask only what pictures cannot show

Job `questions`, as `grilling.md` says. First look up the logo, colours and font in the repository, the chosen UI kit, and WCAG 2.2 AA. Then ask, drafts first, at most four cards:

- A brand already (logo, colours, font, a product to match)?
- Who holds the screen, where, and on which device most?
- Two or three products whose feel they like, and what they like (never copy their look). What must it never look like?
- The one action each main screen must make easy, from the journeys, to confirm.

## Round 2: pick a look

1. Write `design/design.json` (below) with all screens. Every must requirement has a screen, or a reason in `none`.
2. Take **three directions** from `styles.md`: a finished theme and a structure each, both different. "Smallest useful": two.
3. `D theme <idea>/design A hearth` (with the client's colour: `--primary "#1f5b43"`) puts the theme and the components in `options/A`. Draw the same one to three main screens (`samples`) in each, `options/A/S1.html`, from the parts in `kit.md`.
4. `D options <idea>/design` makes `design-options.pdf` and one picture for a chat. Look at every picture and go through "Before the owner sees it" in `styles.md`.
5. Return the card `Q-design-look`: an option per letter, "A: <name>", what it is like and gives up in its description, your recommendation first. Name the PDF and the picture in your return.

A mix ("B with the colours of A") or none: draw it, run `D options` again, card `Q-design-look-2`.

**An existing product** keeps its look: take its tokens from the code and write where they come from in `"look"`. Then skip this round, unless the layout itself is open, and draw with its own components instead of the kit.

## Round 3: every screen

1. Put the letter in `chosen`. `D theme <idea>/design screens` puts the chosen theme there. Draw **every** screen, `screens/S1.html`, and every state people will meet, `screens/S1.empty.html`: loading, empty, error, success, no permission, slow network, and the product's own from the BRD rules.
2. `D screens <idea>/design` makes `design-screens.pdf`, each screen on each device, and `design/theme/`: the same theme for Tailwind and shadcn/ui, and as `tokens.json`. Look at every picture again. Follow the main journey through its links once.
3. Return the card `Q-design-screens`: "Is this what you want?" with **Yes, build these** (recommended) and **Change something**. For a change: do it, run `D screens` again, card `Q-design-screens-2`. Only a yes to the newest pictures counts.
4. Then `frontier empty`.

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
{ "product": "Groomly", "devices": ["phone", "desktop"], "samples": ["S1", "S2"], "recommend": "B", "because": "why it fits these people", "chosen": "",
  "directions": [{ "id": "A", "name": "Calm counter", "theme": "hearth", "style": "Guided, one step at a time", "feel": "one sentence", "good": "for whom, when", "less": "what it gives up" }],
  "screens": [{ "id": "S1", "name": "Home", "who": "Pet owner", "does": "Finds a free time", "covers": ["F1"], "goes": ["S2"], "states": [{ "id": "empty", "name": "No free time" }] }],
  "none": { "F9": "runs at night, nobody sees it" } }
```

`devices`: the main one first; `"main": "desktop"` on a screen used mostly on another one, so its states are drawn there. `opens` on a screen reached from outside, such as an email. No screens at all (an API): only `product` and `noScreens` with the reason.

A rule that must be felt (a hold timer, a price that changes): also a throwaway `prototype/<rule>.html`, a button per action and the state after each.

## Job write: `08-design.md`

Short, because the screens say the rest: the look in three lines and why it was picked · screen map (mermaid) · per screen the rules a picture cannot show (what loads first, limits, keyboard order, where data comes from) · components: used as they are, changed, own · accessibility · what is special to build · open points. Run the checklist in `ui-rules.md` and name the lines that failed.
