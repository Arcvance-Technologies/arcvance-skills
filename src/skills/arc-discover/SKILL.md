---
name: arc-discover
description: Find out whether an idea already exists anywhere in the world, name the top-rated product, and compare how the leaders do it and what users hate. Normally run by /arcvance.
disable-model-invocation: true
---

# Discover

Turn one sentence ("movie reservation") into a clear answer to "does this exist already?", and a picture of how the best products do it and what nobody does well. Write `01-discover.md` for the later phases and `01-discover.html` for people.

## Steps

1. **Intent.** State who has the problem, what they do today, and what success looks like. The request is usually a solution, so name the need behind it. Mark your reading `[guess]`.
2. **Does it exist, anywhere?** Search wide before deep, and write down every search:
   - the request's own words and two or three ways a user would describe the need, in English and in the main languages of the target country and of the largest markets for this kind of product (for example US, UK, EU, India, China, Brazil, South-East Asia);
   - both app stores, Product Hunt, startup databases and funding news, GitHub, and "alternatives to <leader>" pages;
   - the closest matches, even partial: same job for a different customer, or a different job for the same customer.

   Decide **yes** (a product does this job for this customer), **partly** (pieces exist, or it exists for another customer or place) or **no** (nothing found). Then rank the matches by store rating weighted by the number of ratings; a 4.9 from 40 ratings ranks below a 4.6 from 200,000. Write these two lines near the top of the `.md`, each on its own line, because Arc Pilot reads them to choose the next step:

   ```
   Exists: yes
   Top rated: <name> (<url>), <rating> from <count> ratings, <where>
   ```

   Give the product's own website or web app as the url, not its app-store page: the store page cannot be taken apart, so `reverse` would have nothing to open. A product that is only in the stores keeps the store link, and `reverse` is then skipped. With `Exists: no`, give the searches and sources you tried instead of a top-rated line. Say which languages you searched in. "Not found in our search" is never "no one in the world".
3. **Choose 5 to 8 products.** Mix: the global leaders, the leaders in the user's own market, one small product users love, one that failed or shut down, and one from another industry that solves the same problem (airline seats, for cinema seats). Name the **substitutes** too: what people use instead today (a spreadsheet, a WhatsApp group, a paper diary, doing nothing), because that is the real competition. Give the reason for each.
4. **Study each one** from its own site, help centre, pricing page, app store listing, changelog, engineering blog and developer docs:
   - the main journey, step by step, from opening the app to the job being done;
   - the rules: limits, timers, fees, refunds, cancellations;
   - what happens when things go wrong: payment fails, two people want the same seat, the network drops;
   - how it makes money;
   - what users complain about: read recent one to three star reviews, quote them briefly, and count them by theme. Say how many you read;
   - its store rating today, with the number of ratings, and the steps from opening the app to the job being done.
5. **Compare** in one table: features down the side, products across. Use yes, no, partly, or `not found`. An unchecked cell is never a "no".
6. **Sort the features**: *must have* (nearly all have it: users expect it on day one, so the requirements phase takes it as assumed, not asked), *good to have* (some do), *rare* (one or two).
7. **Gaps.** List what users keep complaining about that no studied product fixes, and what all of them do badly, each with its count and source. Don't invent features here: the ideas phase turns these gaps into ideas.
8. **How it probably works inside**: the hard technical parts, such as holding a seat while someone pays. Use engineering blogs and official docs. List what remains unknown and which website, app or folder would answer it. The top-rated product is the default target for `reverse`; name any other that would answer more.

## Report

Make the HTML as `report.md` in the arcvance references describes. A reader who opens only that page must understand whether it exists, who does what, and what users dislike.

## File

`Exists:` and `Top rated:` lines · Summary (five findings) · Intent · Searches made · Products, substitutes and why · Journeys · Comparison table · Must, good, rare · Gaps · Hard parts and unknowns · **What this means for later phases** (suggestions only, each naming the phase it is for and the finding behind it: "requirements: every leader sends a reminder the day before, so take it as assumed") · Sources.

Return the `Exists` and `Top rated` lines, the five findings, the top gaps, and the `reverse` target.
