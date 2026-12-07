# PROGRESS_B

Ngày chạy: 2026-12-04

Kiểm tra cuối: PowerShell file enumeration + `node --test` — 9 pass, 0 fail. Syntax checks pass for all B modules. `server/memory.mjs` is Worker-safe; `node:sqlite` remains local-only.

| Job | State | Test command | Real result |
|---|---|---|---|
| B1 | done | `node --test src/test/class/arena.test.mjs` | 15 khuôn, 10.000 seed/khuôn, exact rational checks, options unique, pass |
| B2 | done | `node --test src/test/class/arena.test.mjs` | 1.000 học sinh giả lập × 20 lượt, tăng/giảm mức, không lặp item trong 12 lượt, pass |
| B3 | done locally | `node --test src/test/class/server.test.mjs` | Worker + memory adapter, SQLite adapter available, role/session/event/state paths pass; D1 thật chưa xác minh |
| B4 | done locally | `node --test src/test/class/server.test.mjs` | forged role, cross-student event, replay, wrong code, oversized body, HTML alias checks pass |
| B5 | done locally | `node --test src/test/class/sync.test.mjs` | 27 clients, outage queue, replay dedupe pass; client defaults 5s batch and 5s poll |
| B6 | measured | `node --test src/test/class/sync.test.mjs` | 12,960 polls + 12,960 maximum event POSTs per 40-minute schedule; free-tier limit chưa xác minh |
| B7 | done locally | `node --test src/test/class/server.test.mjs` | teacher-only session deletion pass; retention purge is implemented in storage adapters |

Không commit, push, deploy, cài package, cloud resource hoặc dữ liệu học sinh thật.
