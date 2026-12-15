---
name: arc-discover
description: Study how the top apps do a feature, compare them, and find what they all miss. Normally run by /arcvance.
disable-model-invocation: true
---

# Discover

Turn one sentence ("movie reservation") into a clear picture of how the best products do it and what nobody does well. Write `01-discover.md` for the later phases and `01-discover.html` for people.

## Steps

1. **Intent.** State who has the problem, what they do today, and what success looks like. The request is usually a solution, so name the need behind it. Mark your reading `[guess]`.
2. **Choose 5 to 8 products.** Mix: the global leaders, the leaders in the user's own market, one small product users love, one that failed or shut down, and one from another industry that solves the same problem (airline seats, for cinema seats). Give the reason for each.
3. **Study each one** from its own site, help centre, pricing page, app store listing, changelog, engineering blog and developer docs:
   - the main journey, step by step, from opening the app to the job being done;
   - the rules: limits, timers, fees, refunds, cancellations;
   - what happens when things go wrong: payment fails, two people want the same seat, the network drops;
   - how it makes money;
   - what users complain about: read recent one to three star reviews, quote them briefly, and count them by theme. Say how many you read;
   - its store rating today, with the number of ratings, and the steps from opening the app to the job being done.
4. **Compare** in one table: features down the side, products across. Use yes, no, partly, or `not found`. An unchecked cell is never a "no".
5. **Sort the features**: *must have* (nearly all have it), *good to have* (some do), *rare* (one or two).
6. **Extra features.** Suggest 5 to 8 that none of the studied products has, or that all do badly. For each:
   - the complaint or gap it comes from, with its source;
   - who wants it, and why they would care;
   - why the others probably don't do it. There is often a good reason, so look for it;
   - value to users and effort, each from 1 to 5, and the cheapest way to test it.

   An idea with no evidence behind it goes in a separate "untested ideas" list. Say "none of the products we studied", never "no one in the world".
7. **How it probably works inside**: the hard technical parts, such as holding a seat while someone pays. Use engineering blogs and official docs. List what remains unknown and which website, app or folder would answer it. These are the candidates for `reverse`.

## Report

Make the HTML as `report.md` in the arcvance references describes. A reader who opens only that page must understand who does what, what users dislike, and which extra features are worth it.

## File

Summary (five findings) · Intent · Products and why · Journeys · Comparison table · Must, good, rare · Extra features, best first · Hard parts and unknowns · Sources.

Return the five findings, the top three extra features, and the `reverse` candidates.
