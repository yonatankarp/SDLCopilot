# Security review: Add a 2-minute end-to-end demo walkthrough to the README

| | |
|---|---|
| Ticket | `t-mxt5m0yz-5dc7` |
| Rounds | 1 |

## Round 1: passed

2026-12-18 20:19:57 UTC · strong (high), opus

I found nothing exploitable; security-wise this is safe to ship. Every change is in test or demo code. The new gh behaviour and the passing plan check only run when E2E_DEMO=1 is set, and only through the demo's Playwright config. The external commands all run through execFileSync or spawnSync with fixed argument lists and no shell (except npx on Windows, whose arguments are fixed too). Nothing touches the real lab's behaviour, its auth, or GitHub.

### Trigger

- docs/development.md: +It records six steps from the e2e server's fake agent and fake `gh`: a new ticket, the spec approved at the gate, the p
- playwright.demo.config.ts: +  outputDir: path.join(os.tmpdir(), "sdlcopilot-demo-results"),
- playwright.demo.config.ts: +    env: { E2E_DIR: path.join(os.tmpdir(), "sdlcopilot-demo"), E2E_PORT: "3495", E2E_DEMO: "1" },
- test/docs/docs.test.ts: +  for (const n of ["demo.mp4", "demo.png"]) assert.ok(fs.statSync(path.join(root, "docs/images", n)).size > 0, n);
- test/docs/docs.test.ts: +  assert.ok(fs.statSync(path.join(root, "docs/images/demo.mp4")).size < 10 * 1024 * 1024);
- test/docs/docs.test.ts: +  assert.ok(!fs.existsSync(path.join(root, "docs/images/board.png")));
- test/docs/docs.test.ts: +  const { segments } = await import("../e2e/record-demo.ts");
- test/e2e/demo.spec.ts: +const dir = path.join(os.tmpdir(), "sdlcopilot-demo");
- test/e2e/demo.spec.ts: +const outDir = path.join(os.tmpdir(), "sdlcopilot-demo-out");
- test/e2e/demo.spec.ts: +  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
- reviewer: It adds a script that runs shell commands (npx playwright, ffmpeg, ffprobe, git rev-parse), writes files to temp and repo paths, and changes the fake gh and token handling in the e2e server.

No findings.
