# Intent: Tests first for item-by-item builds

| | |
|---|---|
| Ticket | `t-my63aqz0-d3ca` |
| Created | 2026-12-27 16:55:48 UTC |
| Branch | `agent/tests-first-for-item-by-item-builds-d3ca` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#238: Tests first for item-by-item builds
https://github.com/yonatankarp/SDLCopilot/issues/238

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
Extends the test step to builds done one item per run, which the first part skips.

**What changes**
- Before each item's build run, a test step writes the tests the plan names for that item's acceptance criteria.
- The lab proves those tests fail on the branch as it is then (earlier items committed), commits them, and builds the item with those files protected.
- The same send-back limit, Needs-you and auto-approve rules, shared-command handling, after check and record apply, per item.
- An item with no named tests skips the step for that item.
- An item's check never runs a later item's tests, so it doesn't fail on them.

**Acceptance criteria**
- Given a three-item plan, each item's test step runs right before that item's build run, and its commit comes before that item's commit.
- Item 2's red check runs on the branch with item 1 committed.
- A test for item 3 that is written before item 1 is built doesn't exist: tests are written per item, not up front.
- An item with no tests is skipped and noted.
- `tasks.md` and the Tests first section of `verification.md` show each item's tests with their before and after results.
- Protection: item 2's build run asks before changing an existing line of item 1's or item 2's committed test files.

---
Split from yonatankarp/SDLCopilot#47 (https://github.com/yonatankarp/SDLCopilot/issues/47) by SDLCopilot: that issue was too big for one ticket.
</issue>
