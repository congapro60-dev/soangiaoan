# PROGRESS_B

Ngày chạy: 2026-12-07

Kiểm tra cuối: `node --test src/test/class/` — 21 pass, 0 fail; `node --test src/test/class/repro-b-loi.mjs` — 4 pass, 0 fail. Browser suites riêng chưa chạy lại trong vòng này. `server/memory.mjs` là Worker-safe; `node:sqlite` chỉ local.

| Job | State | Test command | Real result |
|---|---|---|---|
| B1 | done | `node --test src/test/class/arena.test.mjs` | 15 khuôn, 10.000 seed/khuôn, exact rational checks, options unique, pass |
| B2 | done | `node --test src/test/class/arena.test.mjs` | 1.000 học sinh giả lập × 20 lượt, tăng/giảm mức, không lặp item trong 12 lượt, pass |
| B3 | done locally | `node --test src/test/class/server.test.mjs src/test/class/repro-b-loi.mjs` | memory + SQLite Worker storage, persistent session/attempts, strict room sequence, `pid`/device proof pass; D1 thật chưa xác minh |
| B4 | done locally | `node --test src/test/class/server.test.mjs src/test/class/repro-b-loi.mjs` | forged pid, cross-student read, wrong code, replay, oversized body, HTML alias checks pass |
| B5 | done locally | `node --test src/test/class/sync.test.mjs` | 27 clients, 60-second outage, event/help ACK loss and retry dedupe pass; idle 8s, active 4s |
| B6 | measured | `node --test src/test/class/sync.test.mjs` | Actual attempts: 10,179 state + 1,042 events + 30 board + 14 help, 755 deduped event rows. Theoretical idle 8,100 or active 16,200 state polls per 40 minutes; free-tier limit chưa xác minh |
| B7 | done locally | `node --test src/test/class/server.test.mjs` | teacher-only session deletion pass; retention purge is implemented in storage adapters |

Không commit, push, deploy, cài package, cloud resource hoặc dữ liệu học sinh thật.

## Round 2 defect evidence

The four regression names below were reported as failing on base `a1d5356` by the supplied repro. The converted `node:test` cases now pass on this worktree.

| Defect | Regression test | Passing command |
|---|---|---|
| Same-millisecond batches lose the later event | `B2.1 teacher receives later batch when both batches share a millisecond` | `node --test src/test/class/repro-b-loi.mjs` |
| Client-supplied sequence hides an event | `B2.2 storage replaces an offline device sequence with the next room sequence` | `node --test src/test/class/repro-b-loi.mjs` |
| Student can claim another student's identity | `B2.3 independent enrollments receive distinct identities and a device key restores its owner` | `node --test src/test/class/repro-b-loi.mjs` |
| Worker restart forgets valid sessions | `B2.4 a fresh Worker accepts the stored teacher session` | `node --test src/test/class/repro-b-loi.mjs` |

## Round 2 board and CORS evidence

| Rule | Test evidence |
|---|---|
| Student board hides another requester's alias and limits helper codes to visible requests | `help board exposes skill-only requests and enforces pair and helper limits` |
| Accept requires latest stored skill level `ind` or `retry` | Same server test, ineligible student gets HTTP 409 |
| Student cannot mark `done`; server settles `done`/`failed` from answer event and credits only on `done` | Same server test plus `client board/help uses server public fields and helper eligibility` |
| Board reads the per-pid skill table rather than rescanning events | Server test replaces `listEvents` with a throwing function before board read |
| CORS preflight, allowed POST reflection, denied origin, and local arbitrary-port defaults | `class server answers CORS preflight and only reflects configured origins`; `local server defaults allow localhost origins on arbitrary ports` |
