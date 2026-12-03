# Brief B - arena and local class server
Goal: finish jobs B1-B7 of KE_HOACH_LOP_FULL_GAME.md in one continuous run.
Owner, verbatim: "lên kế hoạch chi tiết cjho từng công việc xong cho các luồng bật 6.2 astra utra rồi tia sét mà chạy dài hơi cho xong đi. Đặt làm mục tiêu ý, để nó chạy 1 mạch"
Work only in C:\Users\ADMIN\Downloads\smart-lesson-plan-ai\.wt\mv-class\mathverse-1614 (branch claude/mathverse-full-class). The plan is the specification. src/lesson.mjs shows question shapes and math notation. Stream A works in parallel in the same folder and imports your modules.
Task:
1. Publish src/class/arena.mjs first with the exact interface in section 5. Then B1, B2.
2. Publish src/class/sync.mjs and server/ for B3-B5, then B6, B7. Cloudflare Worker with D1, local only. With no local emulator installed, write the Worker against a small storage interface, test with Node's built-in sqlite (or an equivalent already present), and state that D1 itself is unverified.
3. Check every arena answer independently with exact fractions, not the same code path. No wrong answer, duplicate option, division by zero, or undefined logarithm except in condition questions meant to be undefined.
4. Attack your own server: forged role, another student's events, replay, old session, guessed code, oversized body, XSS text in an alias.
5. Keep PROGRESS_B.md: job, state, test command, real result.
May change: src/class/arena.mjs, src/class/sync.mjs, src/test/class/arena* and sync*, server/**, PROGRESS_B.md. Nothing else.
Constraints: no commit, push, deploy, cloud resource, account, spending, real student data or package install. No real names or photos in tables. Text shown to people is plain Vietnamese. Cite a published source for any free-tier number or write "chưa xác minh". Heavy commands through nang, ports 9400-9499. Never close processes you did not start. Never claim a test you did not run. Routine choices: decide and note them. If the current state differs from this brief, stop and report.
Done when: B1-B7 work locally; node --test for your files passes; 27 simulated clients with a 60-second outage lose and duplicate no event; request and write counts for a 40-minute lesson are measured; PROGRESS_B.md and server/README.md are accurate.
Reply: same channel and format as Brief A.
