# The data and API contract

Tickets change a design halfway when the tables, roles and API were never written down in one place. The system phase writes them once, here, and every ticket builds against them. A ticket that needs a change to the contract stops and says so; the change goes through `ARC reopen system`, so every ticket that uses it is rechecked.

`07-system.md` must carry these three sections; the state tool refuses `done system` without them.

## Data model

One block per table, in glossary words, enough to create it without guessing:

```
booking                         a customer's appointment with one stylist (F2, R1)
  id            uuid, key
  branch_id     -> branch.id, required
  stylist_id    -> staff.id, required
  customer_id   -> customer.id, required
  starts_at     timestamp with time zone, required
  ends_at       timestamp with time zone, required, after starts_at
  status        booked | done | cancelled | no_show, default booked
  rule          no two bookings of one stylist overlap (R1): enforced by the database
  kept          7 years for tax (R9), then deleted
```

- Every field: type, required or not, default, and the rule or requirement behind it.
- Every business rule that must never break (one slot, one booking) is enforced by the database, not only by code, and says how.
- How long each kind of personal data is kept, from the BRD's section 10.
- Indexes only for the queries the screens make, named with the screen.

## API

One line per operation the screens and outside systems need:

| Operation | Input | Output | Errors | Who may call | Covers |
|---|---|---|---|---|---|
| `POST /bookings` | stylist, customer, start | the booking | 409 slot taken, 422 outside opening hours | receptionist, customer (own only) | F2, R1 |

- Errors are named with what the user sees ("This time was just taken").
- Paging, sorting and filtering as the screens need them, and nothing more.
- Once someone outside the project depends on it, the API gets a version.

## Permissions

Every role against every action, allow or deny, with the rule behind it. `arc-security` tests every cell of this table against the running product.

| Role | See own branch bookings | See other branches | Refund a payment | Change prices | Export customer data |
|---|---|---|---|---|---|
| Owner | allow | allow | allow | allow | allow |
| Branch manager | allow | deny | allow (own branch) | deny | deny |
| Stylist | own bookings only | deny | deny | deny | deny |
| Customer | own bookings only | deny | deny | deny | own data only |

- "Own only" and "own branch" say how ownership is checked (the booking's customer id is the signed-in user's).
- Every action in the API table appears in this table.
