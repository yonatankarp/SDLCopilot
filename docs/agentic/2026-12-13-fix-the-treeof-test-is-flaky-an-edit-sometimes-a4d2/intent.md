# Intent: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue5hj-a4d2` |
| Created | 2026-12-13 12:51:06 UTC |
| Branch | `agent/fix-the-treeof-test-is-flaky-an-edit-sometimes-a4d2` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

`treeOf: changes with tracked and new files…` in `test/features/checks/checks.test.ts` fails now and then at "an edit counts". It cost ticket #67 a check-fix round: the fix agent re-ran it 6 times and changed nothing.

Likely cause, from reading the code: `treeOf` (`src/features/checks/index.ts`) copies the real git index to a throwaway one for a head start. The copy gets a fresh mtime, which defeats git's "racy git" check. The test rewrites `math.js` with content of the same size (`a - b` → `a + b`), possibly within the same timestamp the index recorded for it. Git then trusts the cached stat and doesn't rehash the file, so the tree id doesn't change.

The same can happen outside the test: a fix that changes a file by the same number of bytes, quickly enough, could be judged "no file changed" and stop the fix rounds.

## What should happen

`treeOf` always sees a changed file. The test passes reliably (e.g. 200 runs in a loop).

## Steps to reproduce

1. `for i in $(seq 1 50); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done`
2. Some runs report a failure at "an edit counts".

## How often

Sometimes

## Constraints

Keep the head start (it's what makes treeOf fast on big repos) unless dropping it is the only reliable fix: e.g. keep the copied index's original mtime (`fs.utimesSync`), or refresh it (`git update-index --really-refresh`).

From GitHub issue yonatankarp/SDLCopilot#73: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree
https://github.com/yonatankarp/SDLCopilot/issues/73
