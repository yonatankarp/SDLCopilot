# Review: UI: the new-ticket dialog asks only what it needs

| | |
|---|---|
| Ticket | `t-mxlhe0wd-4c56` |
| Rounds | 3 |

## Round 1: 1 blocking, sent back to the build

2026-12-13 06:58:52 UTC · strong (high), opus

The change does what the plan says. The add-repo field moved into the repo menu, the issue select became a link that opens a picker and leaves a chip, the models sit behind a closed "More", and the built-in placeholders are neutral. Every test the plan names is in the diff. One error case is open: reopening the dialog keeps a linked issue on purpose, but if the issue reload then fails (or the repo comes back as not on GitHub), the link stays in a hidden field. The ticket would be linked to that issue with no chip on screen, which goes against R7.

### Acceptance criteria

- ✓ **AC1**: index.html: order is repo-row, #issue-row (issues.js inserts it after #repo-row), #pick, title, #fields, #models (summary "More"), then the foot with Spec first (gates.js) beside Create. #repo-add starts hidden and the issue list is hidden. forms.js sets `$("models").open = false` on open. Checked by e2e "the dialog asks only what it needs".
- ✓ **AC2**: repos.js: renderRepos appends "Add a repo…" (value ADD) to f.repo only. The capture-phase change listener calls openAdd(), which focuses f.github. The clone handler calls fetchRepos(repo.path), closeAdd, then dispatches change, which saves the repo, loads its forms and reloads issues. localStorage keeps the repo for the next open. The plan has this checked by hand (the e2e server can't clone).
- ✓ **AC3**: repos.js: the change listener resets f.repo.value to `current` and calls stopPropagation, so formsFor and issues.js never run. #clone-cancel and the Escape keydown (with preventDefault and stopPropagation) call closeAdd. Checked by the e2e "Add a repo…" test.
- ✓ **AC4**: repos.js clone handler: on error it calls report(err) and keeps the field text. `finally` re-enables Add and Cancel and sets the label back to "Add". The e2e test fills "not a repo!" and expects the value kept and Add enabled.
- ✓ **AC5**: repos.js: the placeholder option reads "No repositories yet", "Add a repo…" is always appended, and the hint says `choose "Add a repo…" in the menu, or set REPO_ROOTS.` Checked by hand, as the plan says.
- ✓ **AC6**: issues.js load(): the row stays hidden when there is no `github` and while the fetch runs. With no issues, the link is disabled and reads "No open issues". Checked by hand, as the plan says.
- ✓ **AC7**: issues.js: the list click handler hides the list, fetches the issue, sets issue.value, sets the chip text to `From #n title`, and dispatches prefill. The changed e2e "from an issue" test checks the chip and `issue` "5" in the POST.
- ✓ **AC8**: issues.js: unlink() runs from the chip's ✕, from #pick button clicks and from repo changes. It clears issue.value and leaves the fields alone. The e2e "unlinking an issue…" test checks the text is kept, the link is back after choosing Feature, and the POST has no `issue`.
- ✓ **AC9**: issues.js: the keydown Escape handler on the list calls preventDefault and stopPropagation, hides the list and focuses the link. Checked at the start of the e2e "unlinking…" test.
- ✓ **AC10**: models.js: the line that rewrote the summary is gone. forms.js closes #models on open. The e2e "More: the models you choose go with the ticket" test checks the chosen tier is in the POST, and that More is closed and labelled "More" on reopen.
- ✓ **AC11**: templates/intent/feature.yml and bug.yml (and the matching .github copies) have neutral placeholders. forms.js fieldEl still uses a.placeholder as written. Unit test "the lab's built-in forms have no example placeholders".
- ✓ **AC12**: Spec first is unchanged (gates.js checkbox, sent by options()). The existing e2e tests that untick Spec first still apply.
- ✓ **AC13**: test/e2e/lab.spec.ts is updated for the new dialog (the issue test uses the link and picker). The e2e suite has to pass in CI, since the agreed checks don't run Playwright.

### Planned tests

- ✓ **test/features/issues/issues.test.ts: "the lab's built-in forms have no example placeholders"**: Added. For feature and bug it asserts doesNotMatch /subtract|add\(/i on templates/intent/*.yml.
- ✓ **test/e2e/lab.spec.ts: changed "from an issue…"**: Clicks "Start from an issue" then "#5 Fix: add() subtracts", expects the chip text, and asserts `postDataJSON().issue` is "5". The other assertions are kept.
- ✓ **test/e2e/lab.spec.ts: "the dialog asks only what it needs"**: Expects the add field and the issue list hidden, the link visible, #models not open with summary "More", and the y order Repository < link < Blank < Title < Create.
- ✓ **test/e2e/lab.spec.ts: "Add a repo…: Cancel and Esc go back…"**: Covers focus, Cancel, Escape (dialog still visible, demo still selected), and a failed add that keeps "not a repo!" with Add enabled.
- ✓ **test/e2e/lab.spec.ts: "unlinking an issue keeps the text, and a new form unlinks it"**: Covers Esc on the picker, ✕ keeping the text, Feature unlinking, then Bug with Spec first unticked, and the POST with no `issue`.
- ✓ **test/e2e/lab.spec.ts: "More: the models you choose go with the ticket"**: Opens More, picks the last spec tier, creates a Blank ticket, asserts models.spec.tier, and checks that More is closed and labelled "More" on reopen.
- ✓ **test/features/issues/issues.test.ts: existing .github ↔ templates equality test**: Not changed. Both pairs of YAML files were edited the same way, so it still holds.

### Blocking

- **A failed issue reload can leave a hidden issue link that still goes with the ticket** (`public/js/features/issues.js`): Unlike before, `load()` no longer clears the linked issue. When you reopen the dialog, `load()` hides the whole `#issue-row` (chip included) and then fetches `/api/issues`. If that fetch fails, the `catch` only calls `report(err)`. The `!github` and `f.repo.value !== repo` early returns also leave things as they are. In all three cases `issue.value` keeps the old number while the row stays hidden. `options()` in forms.js sends every non-empty `[data-option]` field, so the next ticket is linked to that issue (it gets a comment and "Closes") even though no chip is shown. R7 says that after a failed load the dialog stays without an issue link. Fix: call `unlink()` in the `catch` (and on the `!github` return), or keep the chip visible whenever `issue.value` is set.

### Suggestions

- **If the repo list fails to reload after a successful clone, the add field stays open** (`public/js/features/tickets/repos.js`): In `$("clone").onclick`, if `fetchRepos(repo.path)` throws after the POST worked, the `catch` reports the error and the field stays open with the text. Pressing Add again would try to clone a repo that is already there. This is a rare case. Closing the field once the POST has succeeded, whatever happens to the reload, would be more robust.

## Round 2: passed

2026-12-13 07:00:26 UTC · strong (high), opus

The change follows the plan step by step. "Add a repo…" is now an entry in the repo menu, guarded by a capture-phase change listener. The issue select is replaced by a link that opens a picker and leaves a chip. The models sit behind a "More" that is closed each time the dialog opens, and the built-in placeholders are neutral. Every test the plan names is there, and none of them was weakened. I found one small race to suggest fixing, and nothing that blocks.

### Acceptance criteria

- ✓ **AC1**: index.html sets the order repo-row (with issue-row inserted after it), pick, title, fields, `<details id=models><summary>More`, foot. `#repo-add` starts hidden, and the issue list starts hidden. forms.js sets `$("models").open = false` on open. models.js no longer rewrites the summary. Checked by the e2e test "the dialog asks only what it needs".
- ✓ **AC2**: repos.js: renderRepos adds a final `Add a repo…` option to f.repo only. openAdd hides the select, shows #repo-add and focuses the field. On a successful clone it saves to localStorage, runs `fetchRepos(repo.path)` and closeAdd, then dispatches change, which loads the forms and issues. The plan leaves this to a manual check, since there is no network clone in e2e.
- ✓ **AC3**: The capture-phase change listener stops propagation for ADD and restores `current`. Cancel and Escape (with preventDefault and stopPropagation) call closeAdd. Covered by the e2e test "Add a repo…: Cancel and Esc…".
- ✓ **AC4**: The clone onclick reports the error, and the field isn't cleared on failure. `finally` re-enables Add and Cancel and resets the label. The same e2e test checks the kept value and that Add is enabled.
- ✓ **AC5**: With no repos, renderRepos shows "No repositories yet" plus `Add a repo…`. fetchRepos sets the hint to `choose "Add a repo…" in the menu, or set REPO_ROOTS.` Checked by hand, per the plan.
- ✓ **AC6**: issues.js load() keeps the row hidden when there is no `github` and while the fetch is pending. With zero issues it sets `link.disabled = true` and the text "No open issues". Checked by hand, per the plan.
- ✓ **AC7**: The list click handler hides the list, fetches the issue, sets issue.value, shows the chip `From #n title` with ✕, and dispatches prefill. The changed e2e test "from an issue…" checks the chip and that `issue` is "5" in the POST.
- ✓ **AC8**: unlinkButton calls unlink(), which clears issue.value, hides the chip and shows the link. The pick-click and repo-change listeners also call unlink(). The e2e test "unlinking an issue…" checks that the text stays and that `issue` is undefined in the POST.
- ✓ **AC9**: The list keydown handler for Escape calls preventDefault and stopPropagation, hides the list and focuses the link. Checked in the "unlinking" e2e test.
- ✓ **AC10**: #models keeps model-rows inside the details. The summary is fixed as "More" and the details are closed on open. The e2e test "More: the models you choose go with the ticket" checks spec tier in the POST and the reopened state.
- ✓ **AC11**: The placeholders in templates/intent/feature.yml and bug.yml are neutral. fieldEl still uses `a.placeholder` unchanged for repo forms. Unit test "the lab's built-in forms have no example placeholders".
- ✓ **AC12**: The footer checkbox handling in options() is unchanged. The existing tests that untick Spec first still exist, and the new unlinking test also unticks it.
- ✓ **AC13**: The issue e2e test was updated for the link, picker and chip. Other ticket-creating tests use helpers the plan says still work. The e2e suite has to pass in CI, as the plan notes.

### Planned tests

- ✓ **test/features/issues/issues.test.ts: "the lab's built-in forms have no example placeholders"**: Added. It asserts that the feature and bug templates don't match /subtract|add\(/i.
- ✓ **test/e2e/lab.spec.ts: changed "from an issue…"**: It clicks the link and then the #5 button, expects the chip text, and checks `postDataJSON().issue === "5"`. The other assertions are kept.
- ✓ **test/e2e/lab.spec.ts: "the dialog asks only what it needs"**: It checks the hidden GitHub field and list, the visible link, a closed #models with the summary "More", and the y-order of Repository < link < Blank < Title < Create.
- ✓ **test/e2e/lab.spec.ts: "Add a repo…: Cancel and Esc go back…"**: It checks focus, Cancel, Escape keeping the dialog open, and a failed add that keeps "not a repo!" with Add enabled.
- ✓ **test/e2e/lab.spec.ts: "unlinking an issue keeps the text, and a new form unlinks it"**: It covers Escape on the list, ✕ keeping the text, Feature unlinking, and the Bug POST without `issue`.
- ✓ **test/e2e/lab.spec.ts: "More: the models you choose go with the ticket"**: It opens More, picks the last spec tier, checks it in the POST, then reopens and expects More closed with the text "More".
- ✓ **test/e2e/lab.spec.ts: axe test runs unchanged**: Not modified in the diff.
- ✓ **test/e2e/screenshots.spec.ts: no change**: Not modified, as the plan says.

### Suggestions

- **An issue fetch that finishes after a repo change can link the old repo's issue** (`public/js/features/issues.js`): In the list click handler, `issue.value = n`, the chip and `prefill` are applied after `await api(...)` without checking that `f.repo.value` is still the repo the request was made for. If you change the repo while `/api/issues/n` is in flight, the change listener unlinks first. The late response then links issue #n and pre-fills its text into a ticket for the new repo. The old select avoided this, because `load()` emptied it and the number went with it. Fix: save `const repo = f.repo.value` before the await and return if it has changed afterwards. This is the same guard `load()` already uses.
- **The lab's own issue templates were reworded, against a spec non-goal** (`.github/ISSUE_TEMPLATE/bug.yml`): The spec lists rewording `.github/ISSUE_TEMPLATE` as a non-goal. The plan overrides this on purpose, so that the existing equality test between `.github` and `templates/intent` keeps passing. The plan gives a reason, so this doesn't block. It is still worth saying in the PR that the spec was overridden here.

## Round 1: passed

2026-12-13 07:06:52 UTC · strong (high), opus

The change does what the spec and plan ask. Adding a repo now lives in the repo menu, with capture-phase filtering so "Add a repo…" doesn't count as choosing a repo. The issue select is now a link that opens a keyboard-usable picker and leaves a removable chip. Models sit behind a "More" disclosure that closes each time the dialog opens, and the built-in forms have neutral placeholders. Every test the plan names is in the diff and checks what the plan says. AC2, AC5 and AC6 are checked by hand, as the plan says, and the code for them is correct. The one problem is a small race when picking an issue, which I've marked as a suggestion.

### Acceptance criteria

- ✓ **AC1**: index.html order: repo-row, issue-row (inserted after repo-row by issues.js), #pick, title, #fields, #models, foot (Spec first is prepended by gates.js). #repo-add starts hidden; the issue select is gone; the summary reads 'More' (models.js no longer rewrites it). e2e 'the dialog asks only what it needs'.
- ✓ **AC2**: repos.js renderRepos adds 'Add a repo…' as the last option, on f.repo only. openAdd hides the select and focuses f.github. The clone onclick runs fetchRepos(repo.path), then closeAdd, then dispatches change, which saves the repo to localStorage and loads its forms and issues. Checked by hand, as the plan says.
- ✓ **AC3**: The capture-phase change listener calls stopPropagation, restores `current` and opens the field. #clone-cancel and Escape (with preventDefault and stopPropagation) call closeAdd. e2e 'Add a repo…: Cancel and Esc…'.
- ✓ **AC4**: The clone onclick reports the error, leaves the input untouched, and re-enables both buttons in finally. e2e checks the field value 'not a repo!' and that Add is enabled.
- ✓ **AC5**: renderRepos shows 'No repositories yet' and still appends 'Add a repo…'. fetchRepos sets the hint to `choose "Add a repo…" in the menu, or set REPO_ROOTS`. Checked by hand, as the plan says.
- ✓ **AC6**: issues.js load(): the row stays hidden when the repo isn't on GitHub or while loading. With no issues, link.disabled is true and the text reads 'No open issues'. Checked by hand, as the plan says.
- ✓ **AC7**: The list click handler hides the list, fetches the issue, sets issue.value, sets the chip label to 'From #n title', and dispatches the same prefill event. The changed e2e test 'from an issue…' checks the chip and that the POST has issue '5'.
- ✓ **AC8**: unlink() runs from the chip's ✕, from a #pick button click and from a repo change, and leaves the filled-in fields alone. e2e 'unlinking an issue keeps the text…' checks that the text stays and that the POST has no issue.
- ✓ **AC9**: The list's keydown Escape handler calls preventDefault and stopPropagation, hides the list and focuses the link. Covered in the e2e unlinking test.
- ✓ **AC10**: forms.js sets $('models').open = false on new-open, and the summary is a static 'More'. e2e 'More: the models you choose go with the ticket'.
- ✓ **AC11**: templates/intent/feature.yml and bug.yml have neutral placeholders. fieldEl still uses a.placeholder for repo forms. Unit test 'the lab's built-in forms have no example placeholders'.
- ✓ **AC12**: The Spec first checkbox (gates.js) and options() are unchanged. The existing e2e tests that untick it still run, and the new unlinking test also unticks it.
- ✓ **AC13**: The ticket-creating e2e tests, including 'from an issue', are updated to the new controls. The plan leaves the e2e run to CI or the human.

### Planned tests

- ✓ **test/features/issues/issues.test.ts: the lab's built-in forms have no example placeholders**: Added. It asserts that templates/intent/{feature,bug}.yml don't match /subtract|add\(/i.
- ✓ **test/e2e/lab.spec.ts: from an issue… (changed)**: It now clicks the link, then '#5 Fix: add() subtracts', expects the chip text, and adds expect(issue).toBe('5'). The other assertions are kept.
- ✓ **test/e2e/lab.spec.ts: the dialog asks only what it needs**: Checks that the GitHub field and the issue list are hidden, the link is visible, #models is closed with summary 'More', and the y-order Repository < link < Blank < Title < Create.
- ✓ **test/e2e/lab.spec.ts: Add a repo…: Cancel and Esc go back… a failed add keeps what you typed**: Covers focus, Cancel, Escape with the dialog still visible, and a failed add with the alert accepted, the value kept and Add enabled.
- ✓ **test/e2e/lab.spec.ts: unlinking an issue keeps the text, and a new form unlinks it**: Covers Escape on the picker, ✕ keeping the text, Feature unlinking the issue, and a Bug create whose POST has no issue.
- ✓ **test/e2e/lab.spec.ts: More: the models you choose go with the ticket**: Sets spec tier to the last option's value, checks models.spec.tier in the POST, and checks that 'More' is closed on reopen.
- ✓ **test/e2e/screenshots.spec.ts (no change)**: Not changed, as the plan says.

### Suggestions

- **An issue picked just before a repo change can end up linked to the new repo** (`public/js/features/issues.js`): The list's click handler awaits `/api/issues/${n}?repo=…` and then sets `issue.value = n` and shows the chip, without checking that the repo is still the same. If you pick an issue and switch repos before the request returns, the repo change unlinks first. The late reply then links #n again, and the ticket for the new repo goes out with another repo's issue number. Before this change, `load()` emptied the select, so the late reply could only prefill the form. Fix: keep `const repo = f.repo.value` before the await and return early if `f.repo.value !== repo` afterwards, the same check `load()` already uses.
- **Creating a ticket while the add-repo field is open leaves it open** (`public/js/features/tickets/forms.js`): The Create button can still be pressed while `#repo-add` is showing. After `f.reset()` the menu stays hidden and the add field stays open, now empty. You could listen for `reset` in repos.js and call `closeAdd({ clear: true })` (or just hide `#repo-add` and show `f.repo`), so the dialog goes back to its normal state.
