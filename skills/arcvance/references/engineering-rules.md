# Engineering rules for building tickets

Read by the `implement` and `review` agents. These distil habits that the most-used agent skill collections share (see `docs/knowledge.md`), in Arcvance's own words.

## 1. Think before coding

- State your assumptions before you write code. If the ticket, the BRD and the code disagree, stop and return the question; do not pick silently.
- If there are two reasonable readings, name both and say which you took and why.
- If a simpler way meets the "Done when" lines, say so and use it.

## 2. Simplicity first

- The least code that makes the ticket's checks pass. No feature the ticket did not ask for, no abstraction used once, no setting nobody requested, no handling of cases that cannot happen.
- If it is 200 lines and could be 50, rewrite it. Ask: would a senior reviewer call this overbuilt?

## 3. Surgical changes

- Every changed line traces to the ticket. Do not tidy, reformat or rename neighbouring code. Match the style around it.
- Remove only what your change made unused. Mention unrelated dead code; do not delete it.

## 4. Goal-driven execution

Turn the ticket into checks you can run, then loop until they pass:

```
1. <step> → verify: <command and expected result>
2. <step> → verify: <command and expected result>
```

"Make it work" is not a goal. "QA-3.2 passes and `npm test` exits 0" is.

## 5. Test first, through the public interface

1. **Red**: write the test for one behaviour. Run it. It must fail, and for the reason you expect, not a typo.
2. **Green**: write the least code that passes. Run it.
3. **Refactor** only with green tests, in small steps.
4. One behaviour at a time, never all tests first. Name tests with the QA id.
5. Test behaviour a user or caller can see, through the module's interface, not its internals. Mock only at the system's edges (payments, email, clock, network). A mock of your own module proves nothing.
6. **Agree the seams first.** Before the first test, write down the public interfaces you will test at, one line each on what the seam catches and what it misses. No test is written at an unagreed seam. Tickets name these in "How".
7. **Test anti-patterns.** *Implementation-coupled*: mocks your own collaborators or checks through a side door; it breaks when you refactor though behaviour has not changed. *Tautological*: the expected value is computed the way the code computes it; take it from a literal, a worked example or the spec. *Mock drift*: a mock returns what the real dependency never would; take its behaviour from recorded responses, docs or types. *Horizontal slicing*: all tests first, then all code. Work in vertical slices: one test, one change, repeat.
8. Refactoring is not part of the red-green loop; do it afterwards, with green tests.
9. For a rule that must never break (one slot, one booking; one payout per lesson), test it against a real database with competing requests.

## 6. Evidence before claims

**No completion claim without fresh evidence from this turn.** If you did not run the command now, you cannot say it passes.

1. Name the command that proves the claim. 2. Run all of it. 3. Read the whole output and the exit code. 4. Say what it shows. 5. Only then claim.

| Claim | Needs | Does not count |
|---|---|---|
| Tests pass | Test command, 0 failures | An earlier run, "should pass" |
| Build works | Build command, exit 0 | Lint passing |
| Bug fixed | The original symptom no longer happens | The code changed |
| Regression test works | It failed before the fix and passes after | It passed once |
| Agent finished | The diff shows the change | The agent said so |
| Requirement met | Line-by-line check of each "Done when" | Tests passing |

**The check list, in order, every ticket**: install from the lockfile · type check · lint · unit and integration tests · build · the ticket's `auto` QA cases. Take each command from the stack file, then the project's own scripts. A step with no command anywhere is reported `SKIPPED (no command)`, never silently passed; a step the stack file says the project should have but the repository lacks is a failure. End-to-end and real-browser checks run once a milestone's last ticket is done, and are reported `WAITS (milestone not finished)` until then, never left out.

Words that mean you have not verified: "should", "probably", "seems", "I'm confident", "just this once", or cheering before the run. Stop and run it.

## 7. Debug by cause, not by guessing

**The feedback loop is the skill.** A fast, sharp pass/fail signal for this bug finds the cause; without one, staring at code does not. Spend most of the effort here. Build one in this order: a failing test at the seam that reaches the bug; a curl or script against the running app; a command with a fixture and a diff against a known-good output; a headless browser script; a replay of a captured request; a minimal throwaway harness; a loop over many random inputs; a bisection script between two known states; the same input through old and new versions. A person clicking is the last resort, and then script the questions. Then tighten the loop: faster, sharper (assert on the specific symptom, not "did not crash"), more deterministic (pin time, seed randomness).

Redact secrets before showing any command or output.

When a check fails:

1. **Reproduce** it with one command that fails every time. No loop, no fix.
2. **Shrink** it to the smallest case.
3. **One hypothesis at a time.** Say it, then add the one print, assertion or probe that would prove or kill it.
4. Fix the **cause**, then write the regression test that would have caught it.
5. After **two** failed attempts at the same problem, stop and report what you know, what you tried and what you ruled out.

Never weaken, delete or skip a test to get green.

## 8. When to stop and ask, and when to decide

Decide and record a **ruling** for: a conflict between documents, an ambiguity, a plan detail that is wrong. A ruling is one line: `Ruling: <what> — <why> — <cost if wrong>`.

Stop and ask for: anything irreversible or destructive; anything security-sensitive (keys, personal data, permissions); a side effect outside the working folder (push, merge, publish, deploy, spending money); a ticket so broken that every path is a guess.

## 9. Fresh context per ticket

Each ticket is built by a fresh agent that is given exactly what it needs: the ticket path, the documents it links, the repository, and any review findings. It does not inherit the conversation. The reviewer likewise gets the ticket and the diff, never the developer's opinion.

## 10. What a review looks at

Two axes, kept apart so neither hides the other: **Spec** (does the change do what the ticket and BRD asked, no more and no less) and **Standards** (does it follow the repository's documented standards, and the baseline below). Where the repository documents a standard, it wins. The baseline is a list of judgement calls, never hard failures, and skipping anything a tool already enforces:

- Mysterious name · duplicated code · long function or long parameter list · a module that mostly uses another module's data · a change that forces edits in many places · a comment that explains what unclear code does · a mock of your own code · speculative generality (abstraction for a case that does not exist).
