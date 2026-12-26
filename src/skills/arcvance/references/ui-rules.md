# UI rules for the design phase

A priority ladder, so effort goes where users are hurt most. Work from 1 down; do not polish at 7 while 1 to 3 are broken. (Shape borrowed from the UI/UX design skills in `docs/knowledge.md`.)

| # | Area | Must have | Avoid |
|---|---|---|---|
| 1 | **Accessibility** (critical) | Text contrast 4.5:1, large text 3:1; visible focus; everything usable by keyboard; names for icon buttons and images; meaning never by colour alone | Removing focus outlines; icon-only buttons with no label; colour-only errors |
| 2 | **Touch and feedback** (critical) | Targets at least 44 by 44 px, 8 px apart; every action shows a result within 100 ms; loading state for anything over 300 ms | Hover-only actions; instant silent changes; tiny close buttons |
| 3 | **Speed** | Reserve space for images so the layout does not jump; lazy-load below the fold; modern image formats | Layout shifts; blocking spinners over the whole page |
| 4 | **Style fits the product** | One direction chosen from the user's answers and applied everywhere; one icon set | Mixing flat and heavy 3D by chance; emoji as icons |
| 5 | **Layout** | Mobile first; no sideways scrolling; readable line length (45 to 75 characters) | Fixed pixel widths; disabling zoom |
| 6 | **Type and colour** | Body 16 px or more, line height about 1.5; colours as named roles (background, text, accent, danger), not raw hex in components | Text under 12 px; grey on grey |
| 7 | **Motion** | Short, purposeful (150 to 300 ms), shows cause and effect; respects reduced motion | One duration everywhere; animating size on every frame |
| 8 | **Forms** | A visible label per field; error next to the field, in words that say how to fix it; helper text; one task per screen where possible | Placeholder as the only label; errors only at the top |
| 9 | **Navigation** | Predictable back; at most five main destinations; the current place is shown; deep links work | Overloaded menus; dead ends |
| 10 | **Charts and data** | Legend, direct labels, a table alternative, accessible colours | Colour as the only difference between series |

## Tokens, in three layers

1. **Primitive**: raw values (a blue, a 4 px step).
2. **Semantic**: roles that point at primitives (`text`, `surface`, `accent`, `danger`).
3. **Component**: a button reads semantic tokens only.

Screens use only semantic and component tokens, so a theme or dark mode is a change in one place. They live in `design/screens/tokens.css`, which the project's theme is made from.

## Every screen has its states

Loading · empty · error · success · no permission · offline or slow · plus the product's own states from the BRD rules. Each has real words in glossary terms.

## Children and families

Reading level to match the youngest user; no countdown pressure unless a rule needs one; no streak shaming; no dark patterns around payment; the adult who pays always sees what is bought, from whom and for how much before confirming.

## Pre-delivery checklist (run it on the drawn screens)

- [ ] Every must requirement and every journey step has a screen
- [ ] Every screen has its states with real words
- [ ] Contrast, focus, keyboard and labels checked on the screens themselves
- [ ] Touch targets 44 px; works at 320 px wide; no sideways scroll
- [ ] No raw colours in components; one icon set; no emoji as icons
- [ ] Forms have visible labels and errors beside the field
- [ ] Reduced motion respected
- [ ] The failure path of the main journey was clicked through, not only the happy path
