# Looks that are ready for production

A look is a finished **theme** (`D themes` lists the ten: colours, type, corners, sizes, light and dark, all checked for contrast) and a **structure** (how the screens are arranged). Never invent a palette or a font pair by hand.

## Which theme

By who uses it and for what, not by taste. The client's colour goes in with `--primary` (and `--highlight` for a second one); the tool keeps its hue and makes it readable. Corners with `--radius` only when their brand asks for it.

| Product | Safe | Also fits |
|---|---|---|
| Business software, admin, CRM | meridian | console (used all day), ledger |
| Finance, legal, insurance | ledger | civic, meridian |
| Health, care | clinic | hearth, civic |
| Salon, pets, repairs, food, home | hearth | campus, storefront, atelier |
| Shop, marketplace, delivery | storefront | hearth, pulse |
| Hotel, property, luxury | atelier | storefront |
| Learning, children, community | campus | clinic, hearth |
| Public service, older people | civic | clinic |
| Sport, events, music | pulse | storefront |
| Operations, support, developers | console | meridian |

## Which structure

The three shown together use different themes, main colours of different families (say green, blue and a warm one) **and** different structures. They show the same things (what is offered, prices, free times), so the owner compares looks and not contents. `data-photo` places fill at most a quarter of a picture until real photos are in `design/images/`: grey boxes lose every comparison.

- **Guided**: one decision a screen, steps on top, the main action always in reach. New or rare users.
- **Everything at once**: choices left, a summary that follows right; on a phone a bar with price and button. Booking, buying, quotes.
- **Workspace**: side bar, top bar, a list and its detail. Staff who come every day.
- **Overview first**: what needs attention now, in order, then the rest. Owners and managers.
- **Browse**: large pictures, filters, a page per thing. Shops, property, travel.
- **Conversation**: a thread, answers as buttons. Only when talking is the product.

## What separates professional from homemade

1. **One accent.** The brand colour is for the main action, the chosen thing and links. Backgrounds stay neutral: never a full page or a half screen in a bright colour. At most one `panel`.
2. **Space with a reason.** On a computer the first window is filled with useful things: the summary, the day, the photo, what happens next. No empty half, no 1200 pixel wide form: text at most 65 characters, forms at most 30 rem.
3. **Clear order.** One title, one main action. The next in size is clearly smaller. Labels are quiet, values are strong.
4. **Lines before boxes.** Rows of one list share a card. No card in a card, no row of three equal cards with icons to fill space.
5. **Real content.** Names, prices and dates of this place; one long name, one missing photo. Trust near the action: what it costs, when they can cancel, who to call.
6. **Pictures.** A business people visit needs photographs. Use theirs (`design/images/`) or say in `data-photo` exactly what to take. Never clip art or a drawing in place of a photo.
7. **Type as the theme sets it.** Two families at most, three sizes on most screens. Lettering or novelty fonts only inside a logo.
8. **Nothing machine-made**: no gradients in purple and blue, glass, glow, gradient text, emoji, small label over every title, or slogans.

## Before the owner sees it

Open every picture in `design/pictures/` and answer: Would a paying client accept this from an agency? Is anything cramped, cut off, empty or out of line? Is the main action the first thing seen? Does the computer version use its width? Fix, then draw again. Do this even when the tool finds nothing: it measures, it has no eyes.
