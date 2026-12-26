# The components

`D theme` puts `tokens.css`, `kit.css` and `kit.js` beside the pages. A screen is these parts with your words. Write own CSS only to arrange a page (a few lines in `<style>`, sizes and colours as `var(--…)`), never to restyle a part.

```html
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pick a time · Paws & Co</title>
<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="kit.css"></head><body> … <script src="kit.js"></script></body></html>
```

**Website**: `<header class="site-header"><div class="container"><a class="brand" href="S1.html"><i data-icon="paw-print"></i>Name</a><nav class="site-nav end">…</nav><a class="btn sm">…</a></div></header>` · `<main class="container section">` (`narrow` for a form) · `.hero` (words, then one `.media`) · `.section-title` `.lead` · `.site-footer`
**App**: `<div class="shell"><aside class="sidebar"><a class="brand">…</a><a aria-current="page"><i data-icon="calendar"></i>Today</a><span class="group">…</span><div class="foot">…</div></aside><div class="main"><div class="topbar"><h1 class="h2">Today</h1>…</div><div class="content">…</div></div></div>` and for the phone `<nav class="tabbar">` with three to five links (icon, word).
**Arrange**: `.split` (main part, then a `.sticky` summary; `--side` its width) · `.grid` (`--min` the narrowest column) · `.stack` · `.row` `.between` `.end` `.grow` `.nowrap` (`--gap`) · `.only-phone` `.only-wide`

| Part | Write |
|---|---|
| Button | `btn`, with `secondary` `outline` `ghost` `danger` `highlight`, `sm` `lg` `block` `icon` (needs `aria-label`); `aria-busy="true"` while it works; `disabled` |
| Segments, tabs | `btn-group` or `tabs`, the current one `aria-current="true"` |
| Field | `<div class="field"><label for="n">Name</label><input class="input" id="n"><p class="help">…</p></div>`; wrong: `aria-invalid="true"` and `<p class="error"><i data-icon="circle-alert"></i>What to do</p>`; with an icon: `input-group` |
| Choice | `check` (box or radio), `switch`, `choice` (a radio as a card: icon `tile`, words, price) |
| Card | `card`, `card-head`, `pad`, `card-foot`; `raised` for the one that matters; `panel` in the brand colour, once a page |
| Facts | `<dl class="facts"><div><dt>When</dt><dd>…</dd></div><div class="total">…</div></dl>` |
| List, table | `list` with `avatar` or `tile`, `grow`, `badge`; `table-wrap` > `table`, numbers `class="r"` |
| State of a thing | `badge` with `success` `warning` `danger` `info` `primary` `highlight`, and `dot` |
| Message | `alert` with `success` `warning` `danger`; `toast`; nothing there: `empty` (tile, h2, one sentence, a button); loading: `skeleton` in the shape of the content |
| Numbers | `stat` (`<span>` label, `<b>` value, `up` or `down`), `progress`, `price` |
| Dates | `days` > `day` (`Sat <b>26</b>`), `slots` > `slot`; chosen `aria-pressed="true"`, taken `disabled` |
| A day as a board | `<div class="board" style="--people:2;--hours:9"><div class="corner"></div><div class="who">Farhan</div>…<div class="hours"><span style="--h:0">10:00</span>…</div><div class="lane"><a class="event now" style="--from:0;--to:6"><b>Bruno</b>Full groom</a><i class="now-line" style="--at:7"></i></div>…</div>` (quarters of an hour from the first) |
| Steps, progress of an order | `steps` (`done`, `aria-current`), `timeline` |
| Over the page | `overlay` > `dialog`, drawn open in a state of its own; `menu` |
| Main action on a phone | `action-bar` at the end of the page: price or choice, then the button |
| Photo | `<div class="media" style="--ratio:4/3" data-photo="A groomer drying a spaniel, daylight">`; with a real file, `<img src="images/x.jpg" alt="…">` inside |

Icons, `<i data-icon="calendar"></i>`: Lucide names. The common ones are in `kit.js`; the tool names any that is not.
