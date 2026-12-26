---
name: arc-reverse
description: Reverse engineer a website, app or folder to learn how a feature works, with evidence. Normally run by /arcvance.
disable-model-invocation: true
---

# Reverse

Learn how a real website, app or folder works, prove it, and write it so our own version can be built from scratch. Write `02-reverse-<target>.md`.

## 1. Fix the question and the target

One target, and one to three exact questions: "What happens between picking a seat and paying?", not "analyse the app". The target is the one your prompt names; without one, the `Top rated:` product in `01-discover.md`. Without questions, take them from the unknowns in `01-discover.md`, and add: what makes users rate it highest, and what they complain about most.

## 2. Check the limits

Fine without further questions: what a public page sends to any visitor, the user's own products and folders, open source, and normal use through the user's own account.

Ask the user first whether they own it or have permission: a company's internal or private system, a leaked or borrowed source folder, a client's product.

Don't do: get around a login, paywall, bot check, licence check or DRM; use keys or other people's data you come across; load-test or probe for weaknesses; really buy or book anything. When a target needs one of these, say what can't be learned this way and continue with what can.

## 3. Choose the route

| Target | Route |
|---|---|
| Website | Website, below |
| Folder with readable source | Read it normally. Start from the manifest and entry points, then follow the one feature. REA adds nothing here |
| Built web or Electron app (a folder of bundles, or an `.asar`) | `analyze_javascript_application` with `detail: "summary"`, then only the files that matter |
| Android `.apk` | `inspect_android_package`, then the focused Android tools |
| Desktop app, installer or binary | `inspect_artifact` with `detail: "summary"`, then `open_binary` |
| Recorded traffic (`.har`) | `inspect_web_network_capture` |
| App-store page (App Store, Google Play) | Not a target: a store page shows only the listing. Take apart the product's own website or web app instead; with neither, `ARC skip reverse "only a store app, no device to open it"` |
| Anything else | Read the `reverse-engineer-anything` skill, if installed, for its routing table |

Tools are `mcp__rea__<name>`. Load the few you need in one ToolSearch call. Without MCP, the same jobs exist as `rea <name-with-dashes>`; there, `--detail summary` also needs `--evidence_output <new file>`. Keep that file in the idea's folder under `evidence/`. If REA is missing, say so, offer `npx rea-agents setup`, and meanwhile do what the browser and public docs allow.

### Website

1. Look first: use the feature as a visitor, and write down each screen, state, timer and message.
2. Passive capture. REA reads a Chrome that has debugging on:
   - the simplest is `capture_browser_scenario` with `browser: {mode: "launch", executable_path: "<Chrome's path>"}`, the `start_url`, and harmless actions. It uses its own temporary profile. Network capture is off by default, so add `capture: {events: ["network"], at_end: ["url", "accessibility"]}`. Click with `{step_id, action: "click", locator: {kind: "role", role: "button", name: "<exact name>"}}`;
   - for a page already open in a debugging browser: `list_browser_targets`, then `inspect_web_page`, then `analyze_web_bundle` for routes and endpoints.
3. Data often comes from a different domain than the page. Find it in the scripts, add it to `allowed_origins`, and capture again before saying that an API doesn't exist.
4. Read results as summaries and open details with `inspect_analysis_view`. Never pour a whole capture into the conversation.

### Evidence ledger and stop rules

Keep a short ledger in `evidence/ledger.md` as you go, one line per claim: question, what was looked at, the tool and its detail level, the result, and `proven`, `partly` or `not reachable`. Do not pour a whole capture into the conversation.

- Start with the cheapest summary and open detail only for what the question needs.
- If a call times out or a tool is missing, do not repeat it unchanged: say what failed, take the next route, and record the gap in the ledger.
- Stop when each question is answered, proven impossible from here, or needs something we may not do. Do not keep digging for completeness.
- When REA is unavailable, work from the browser and public docs, and mark the result as covering less.

## 4. Be exact about what is proven

- `[seen]`: in the page, code or traffic. Say where, such as the file, the request, or the evidence ID.
- `[fact]`: the company's own documents say it.
- `[guess]`: reasoned out.

**The server can't be seen.** Seat locks, pricing, fraud checks and the database live there. You can show that a seat request returns an expiry time; how the server keeps that lock is a guess. Say so.

A name in the code doesn't prove the feature is live. A tool that times out or covers part of the target proves nothing is missing.

## 5. Write a description, not a copy

Describe behaviour in your own words: steps, states, rules, data shapes, timings. Don't paste their code, text, images or design into our product. Ideas and behaviour can guide us; their code and artwork are theirs, and patents and terms of use can still apply, so flag anything that looks distinctive for a lawyer.

## File

Target, version and date · Questions · Answers, each with evidence · Flow diagram (mermaid) · Data and API shapes · Rules and timers · What we can't know · What we would do the same, differently, and why.

Close any REA session you opened. Return each question with its answer and how sure it is.
