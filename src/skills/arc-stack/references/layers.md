# Stack layers: what to ask, and what a good pick weighs

Ask only the layers the product needs; prune the rest with a one-line reason ("no uploads in any requirement"). A good pick weighs, in this order: the hard limits in the BRD (existing systems, laws, data location, deadline, budget), the quality targets and expected usage, the accounts and vendors the owner already has, how easy it is to hire for and leave, then the monthly cost. The simplest choice that meets all of them wins. Name the reasons in the recommendation, and the requirement or usage number behind each: "PostgreSQL, because bookings, staff and payments are related records (F2, F5), the data must stay in India (R7), and it runs free beside the app".

Every option on a card names the product and its current version from the official page, its monthly cost at launch, its licence, and one line on why or why not. Never recall a version or price.

| Layer | Question | Big? | It covers | Usual first pick, unless a reason says otherwise |
|---|---|---|---|---|
| Hosting | Where should it run? | big | the server or platform, the region, who owns the account and pays | one small server or managed platform in the country the data must stay in |
| Shape | One app or several services? | big | a single app, an app with separate modules, or separate services | one app with clear modules and one database, until a number or a team forces a split |
| Database | Which database should it use? | big | the main data store, chosen by how the data is read and written | one relational database |
| Backend | Which backend language and framework? | big | where the rules and the API live | the framework the frontend already brings, if it carries a backend; otherwise one widely used, long-supported framework |
| Frontend | Which frontend framework? | big | the screens for web | a widely used framework with an official UI kit |
| Mobile | Which way to build the mobile app? | big | store apps, a web app that installs, or none | only when the BRD needs a phone feature a web app can't do |
| Data access | How should the code talk to the database? | small | the code layer between app and database (an ORM or query builder), migrations | what the framework's docs recommend |
| Sign-in | How should people sign in? | big | passwords, codes by email or phone, Google or company sign-in, roles | a maintained library or service, never home-made password storage |
| Files | Where should uploaded files be kept? | small | photos and documents | object storage in the same region; the server disk only for a single small server with backups |
| Background jobs | How should scheduled and background jobs run? | small | reminders, imports, reports | a queue in the same database, until the numbers need more |
| Search and cache | Is a separate search or cache needed? | small | fast search, heavy pages | none: the database does it, until a target says otherwise |
| Messages | Which service sends email, SMS or push? | small | sending, delivery reports, cost per message, local rules (for example India's DLT registration for SMS) | a provider with a free tier and a local sender route |
| Payments | Which payment provider? | big | cards, UPI and wallets, refunds, payouts, fees | the provider that supports the BRD's payment methods and payouts in the first country, with the lowest fee for them |
| Backups and monitoring | How should it be backed up and watched? | small | nightly backups, a restore test, uptime and error alerts | automatic nightly database backups kept 30 days, a tested restore, a free uptime check and error reporting |
| Delivery and tests | How should changes be tested and shipped? | small | automatic tests on every change, staging, how a release goes out | tests run on every push; one staging copy; releases by a tagged commit |

Layers that come as one (Next.js serves both screens and API) share one card. An existing codebase, account or contract settles its layer: say what it is and where you read it, and ask only if changing it is on the table, with the cost of moving named.

**Client-owned choices** (an account in their name, anything with a monthly bill, where data lives) offer **Not sure, ask the client** with your pick as the suggestion; the stack carries on with the suggestion, marked assumed.

**Technical future sweep**: before the first round, sweep only technical futures, never product ones (those are in the BRD's section 15): ten times the users, a second region, an app beside the web, a heavy import, an outside system to connect. Each with how likely, when, the cost now in days to keep the door open, the cost later without it, and a verdict, as `grilling.md` describes.
