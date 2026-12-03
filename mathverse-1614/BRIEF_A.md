# Brief A - the full-game class
Goal: finish jobs A1-A8 of KE_HOACH_LOP_FULL_GAME.md in one continuous run.
Owner, verbatim: "lên kế hoạch chi tiết cjho từng công việc xong cho các luồng bật 6.2 astra utra rồi tia sét mà chạy dài hơi cho xong đi. Đặt làm mục tiêu ý, để nó chạy 1 mạch"
Work only in C:\Users\ADMIN\Downloads\smart-lesson-plan-ai\.wt\mv-class\mathverse-1614 (branch claude/mathverse-full-class). The plan is the specification; it includes proposals Claude made on the owner's behalf. From src, `node patch3.mjs` then `node build.mjs out.html` reproduces ../index.html apart from line endings. Stream B works in parallel in the same folder.
Task:
1. Baseline: after a build, run test/v14.mjs, rl.mjs, ed.mjs, clk.mjs, m9.mjs from src.
2. Do A1 to A8 in order with the exact interfaces in section 5. Use test doubles until arena.mjs or sync.mjs exist; never write those files. When they appear, use them and rerun.
3. Put the new flow behind ?mode=class. Modes A and B keep today's behaviour.
4. Browser tests in test/class/ with the existing harness: stuck twice, teacher desk, peer help (accept, decline, expire, failed check), arena gate pass and fail, minute-32 stop, E04 hidden until collected, reload, 26 simulated students, CSV. Look at screenshots: student 390x844 and 320x568, teacher 390x844, projector 1366x768; fix what looks bad.
5. Keep PROGRESS_A.md: job, state, test command, real result.
May change: src/** and PROGRESS_A.md. Must not change: src/class/arena.mjs, src/class/sync.mjs, src/test/class/arena* and sync*, server/**, PROGRESS_B.md, index.html, the plan, the briefs, anything outside mathverse-1614.
Constraints: no commit, push, deploy, spending, real student data or package install. Text shown to people is plain Vietnamese. No hint or answer before the student asks or the teacher clicks. No ranking by speed. Heavy commands through nang, browser suites one at a time, ports 9300-9399 and 8900-8999. Never close processes you did not start. Never claim a test you did not run. Routine choices: decide and note them. If the current state differs from this brief, stop and report.
Done when: A1-A8 work; new tests pass; the five old suites pass; no page JavaScript errors; ?mode=class contacts no public broker; PROGRESS_A.md is accurate.
Reply: send_to_claude_session once, cwd C:\Users\ADMIN\Downloads\smart-lesson-plan-ai, task local_7837aeaf-a85a-4052-8801-4702001d5e57, when done, blocked or unsure; no receipt message; if sending fails, end with the report. Format: DONE or BLOCKED; jobs; test commands with real counts; files; gaps; choices.
