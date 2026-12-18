# Approvals: Add a 2-minute end-to-end demo walkthrough to the README

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-18 15:40:03 UTC | AskUserQuestion | `What format should the README demo take? A committed GIF plays inline and can be regenerated from the repo. GitHub only plays an MP4 inline if it's uploaded by hand as a user attachment, which breaks the 'retake with one command' goal. / Where should the demo sit relative to the existing board scree` | answered ({"What format should the README demo take? A committed GIF plays inline and can be regenerated from the repo. GitHub only plays an MP4 inline if it's uploaded by hand as a user attachment, which breaks the 'retake with one command' goal.":"Video + poster image","Where should the demo sit relative to) |
| 2026-12-18 17:28:05 UTC | Bash | `npm run demo 2>&1 \| tail -30` | approved |
| 2026-12-18 17:33:48 UTC | Bash | `sed -i 's/getByLabel("What happens", { exact: true })/getByLabel("What happens")/; s/getByLabel("What should happen", { exact: true })/getByLabel("What should happen")/' test/e2e/demo.spec.ts; grep -n 'getByLabel("Title' test/e2e/lab.spec.ts \| head -3; npm run demo 2>&1 \| tail -30` | expired |
| 2026-12-18 20:14:51 UTC | Bash | `npm run demo 2>&1 \| tail -30` | approved |
| 2026-12-18 20:15:25 UTC | Bash | `cat /var/folders/z6/qvbh9dlx2_s98lt4__4fwg9m0000gn/T/sdlcopilot-demo-results/demo-demo-walkthrough/error-context.md \| head -70; sed -n 62,84p test/e2e/demo.spec.ts` | approved |
| 2026-12-18 20:16:44 UTC | Bash | `sed -i '' 's\|  await dialog.getByLabel("Spec first").setChecked(false);\\n\|\|; /getByLabel("Spec first").setChecked(false);/a\\   await dialog.getByLabel("Auto-approve").setChecked(true); ' test/e2e/demo.spec.ts; sed -n 33,42p test/e2e/demo.spec.ts; npm run demo 2>&1 \| tail -30` | approved |
