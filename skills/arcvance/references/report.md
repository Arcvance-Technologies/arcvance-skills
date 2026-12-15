# HTML report

People review the HTML; later phases read the short `.md`. You write only data. The script draws the page, the charts and the tables, so never write HTML or chart code.

1. Write `<file>.data.json` beside your `.md`, for example `03-market.data.json`.
2. Run `node <scripts folder>/report.mjs <file>.data.json <file>.html`. It lists anything wrong; fix the data, never the rule.
3. Both files must tell the same story with the same numbers.

```json
{
  "kind": "market", "lang": "en", "title": "Movie reservation: market", "subtitle": "India first", "date": "2026-01-31",
  "summary": ["Three to six findings, the hardest truth first"],
  "tiles": [{ "label": "Tickets sold, India", "value": "900M", "note": "2025", "src": ["a"] }],
  "charts": [
    { "id": "users", "type": "bar", "title": "...", "takeaway": "What the reader should learn", "unit": "Million people, 2025", "suffix": "M",
      "rows": [{ "label": "India", "value": 120, "basis": "fact", "src": ["a"], "note": "" }, { "label": "UAE", "value": null, "note": "looked in ..." }] },
    { "id": "growth", "type": "line", "unit": "...", "x": [2023, 2024, 2025], "series": [{ "label": "India", "values": [1, 2, null], "basis": "fact", "src": ["a"] }] },
    { "id": "share", "type": "stacked", "parts": ["A", "B"], "rows": [{ "label": "India", "values": [60, 25], "basis": "guess", "note": "how" }] },
    { "id": "sale", "type": "waterfall", "unit": "Rupees", "prefix": "₹", "start": { "label": "Customer pays", "value": 300, "basis": "fact", "src": ["a"] }, "minus": [{ "label": "Cinema", "value": 250, "basis": "guess", "note": "how" }] },
    { "id": "size", "type": "product", "unit": "Rupees a year", "prefix": "₹", "factors": ["Customers", "Purchases a year", "Kept per sale"], "cases": [{ "label": "Low", "values": [1000, 4, 12], "basis": "guess", "note": "how" }] },
    { "id": "countries", "type": "table", "columns": ["Country", "Leader", "Main law"], "rows": [["India", "...", "..."]] },
    { "id": "payments", "type": "stacked", "title": "How people pay", "missing": "Looked at ...; nothing reliable" }
  ],
  "sources": [{ "id": "a", "title": "...", "url": "https://...", "read": "2026-01-31" }]
}
```

Two more types, for discover:

```json
{ "id": "features", "type": "matrix", "columns": ["App A", "App B"], "rows": [{ "label": "Seat map", "values": ["yes", null], "src": ["a"] }] }
{ "id": "ideas", "type": "scatter", "points": [{ "label": "Split payment", "value": 5, "effort": 2, "note": "the gap it fills", "src": ["a"] }] }
```

Every chart needs `title` and `takeaway`.

| Report | Required charts |
|---|---|
| discover | `features` matrix, features by app · `ratings` bar, store rating by app · `complaints` bar, reviews counted by theme · `journey` bar, steps from opening to done, by app · `ideas` scatter, extra features |
| market | `users` bar by country · `revenue` bar by country · `growth` line over years · `share` stacked, leaders by country · `payments` stacked by country · `sale` waterfall, money per sale · `size` product, three cases · `countries` table |

Add more when they help: fees by app, revenue by company, users by age or device. At least one for each question the reader is likely to ask.

- `null` means not found, never zero. No data at all for a required chart: use `missing` and say where you looked.
- `basis`: `fact` needs a source; `seen` and `guess` need a note or source. Estimates are drawn striped.
- One unit per chart: same currency, same year. Convert, and put the rate and its date in the note.
- `lang`: `en`, `hi` or `gu` for the fixed words on the page. Your own text is in the document language.
