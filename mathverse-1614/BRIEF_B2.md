# Brief B2 - fix the class server (round 2)
Goal: the four server defects below are fixed and proven by tests; then add the help board stream A needs.
Owner, verbatim (07/12): "Giao làm lại". Base commit a1d5356 on branch claude/mathverse-full-class, folder C:\Users\ADMIN\Downloads\smart-lesson-plan-ai\.wt\mv-class\mathverse-1614.

Claude's review of round 1: arena.mjs is accepted. `node src/test/class/repro-b-loi.mjs` reproduces four defects in server/worker.mjs (output on 07/12 at a1d5356):
1. Two batches stored in the same millisecond: the teacher's next poll returns nothing (`seq = now()+i`, cursor `seq > after`). Events are lost.
2. The server keeps a client-supplied `seq`, so an event can land behind the teacher's cursor and is never read.
3. Anyone holding the student code joins with another student's `sid` and reads that student's events.
4. `sessions` and `attempts` live in memory. A new Worker instance (restart, another isolate) rejects every valid token with 403. The join rate limit is also per instance.

Task:
1. Turn repro-b-loi.mjs into node:test cases that fail on a1d5356. Then fix:
   - The server assigns `seq` from a per-room counter inside storage, strictly increasing, atomic for the SQLite adapter (one transaction). Ignore any client `seq`.
   - Student identity: the first join with alias returns a server-made `pid` and a device key; only the key rejoins that `pid`. A second device cannot claim an existing `pid`. Events take `pid` from the token, never from the body. Keep `sid` as the lesson session id the teacher starts.
   - Store sessions (token hash only), revocations and join attempts in storage, so a fresh createWorker over the same storage accepts valid tokens and keeps the limit.
2. Add `GET /rooms/:id/board` for every role: open help requests and available helpers, by `pid`, alias and skill code only, no answers, no event bodies. Add `POST /rooms/:id/help` (request, accept, decline, done, failed) with the states of src/class/help.mjs, at most 4 open pairs and 3 helps per helper. Update sync.mjs with `board()` and `help(action)`.
3. Polling: idle clients every 8 s, active ones every 4 s; measure requests per 40-minute lesson for 27 clients again.
4. Keep PROGRESS_B.md: for each fix, the failing test name before and the passing run after.

May change: server/**, src/class/sync.mjs, src/test/class/sync*, server*, repro-b-loi.mjs, PROGRESS_B.md. Not arena.mjs unless a test proves a bug. Nothing else.
Constraints: no commit, push, deploy, cloud resource, package install, spending, real student data. D1 and free-tier numbers stay "chưa xác minh" unless you cite the published page. Heavy commands through nang, ports 9400-9499. Never claim a test you did not run. If the current state differs from this brief, stop and report.
Done when: the four defects have tests that failed before and pass now; board and help routes work for 27 simulated clients through a 60-second outage; `node --test src/test/class/` all pass; PROGRESS_B.md is accurate.
Reply: send_to_claude_session once, cwd C:\Users\ADMIN\Downloads\smart-lesson-plan-ai, task local_7837aeaf-a85a-4052-8801-4702001d5e57, when done, blocked or unsure. No receipt. Format: DONE or BLOCKED; fixes with test names; commands with real counts; files; gaps.
