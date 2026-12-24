# Handoff

## 2026-12-23 — Tin sáng HS/PH chỉ khi có mới; việc dài bị đứt thì báo lại (chủ máy duyệt "Sửa cả hai")
- Đo thật 19–23/12: 32 tin sáng/ngày, 123/128 lượt chỉ khác ngày tháng.
- `digestHasNews` / `digestNewsKeys` (`_assistant-deadline.ts`): gửi khi có việc mới, đổi hạn, chờ bổ sung, hoặc đổi mốc (còn ≤3 ngày, ngày mai, hôm nay, vừa quá hạn); việc tồn nhắc lại 7 ngày/lần; hết việc thì im. Trạng thái ở `assistantDeadlineDigestState`, chỉ ghi khi tin đã đi (sent/unknown), nên tin bị huỷ hoặc từ chối được gửi lại sáng sau. Chỉ xét ở lượt đầu mỗi sáng (`digestDue`).
- Lần đầu sau deploy chưa có trạng thái nên mọi người nhận một tin nữa, sau đó mới im. Chạy thử trên dữ liệu thật: 32 người, không có bài mới thì 0 tin trong 6 ngày, ngày thứ 7 nhắc một lần.
- Việc dài (`_assistant-zalo-jobs.ts`): `claimGroupJob` chạy ngay sau tin "đang soạn" và lưu người nhờ; `finishGroupJob` ghi `done`; `sweepInterruptedJobs` (lịch zalo-deadline-15m, 6–21h) báo đúng một lần khi việc còn `running` quá 20 phút, không tự soạn lại. Bản ghi cũ hoặc quá 1 ngày → `expired`, không nhắn.
- Deploy 24/12 09:22: **spai-assistant-ph-00072-475**, 100%. Lịch 15 phút chạy 200; 17 bản ghi việc cũ → `expired`, không nhắn ai. Tin sáng 24/12 đã gửi bằng bản cũ; tin lấy mốc là sáng 25/12, từ 26/12 phải giảm rõ (kiểm `assistantDeadlineOutbox` version theo ngày).
- Live 24/12 09:33 nhóm 2HCV (Zalo web trên Edge): đề theo mẫu "[QA] Mẫu đề giữa kì Toán 10" 65 giây, Word + PDF đã gửi, job ghi `done`; bản ghi giả lập đứt 21 phút → bot báo đúng người nhờ một lần, chạy lịch lần nữa không lặp. Bản ghi giả lập đã xoá. Chưa soát nội dung đề.

## 2026-12-18 (chiều) — Thử model rẻ hơn: không đổi
- Chấm bài, 2 bài 22 câu có GV sửa tay: jpt/gpt-6.2-astra 4,325 và 6,625 so với GV 4,33 và 6,55 (≈160 giây). jpt/gpt-6.3-astra (rẻ hơn 70% khi đang giảm giá) bị Vilao cắt UPSTREAM_TIMEOUT sau 3 phút cả 2 lần, rơi xuống deepseek. Giữ 6.2-astra.
- Soạn đề Mã 103 bằng spd/claude-opus-5-5 (nhãn LIKELY, 2,3 sao): 3 câu trắc nghiệm có hai đáp án đúng (7, 8, 9). Không dùng; giữ occ/claude-sonnet-5-5.
- Hai model thử đã đăng ký rồi gỡ khỏi khoá SmartPlan-lane2 (về 18 model). Ví 21.635₫ lúc 15:00 18/12.
- Bộ chấm thử: `scripts/qa/bench/` + `benchmarkGradeSubmission` (chỉ đọc).

## 2026-12-18 — Tin sáng tự theo cấu hình thật
- Lỗi: `ADVICE_MEMBERS_DEFAULT` viết cứng `jpt/gpt-6-luna` nên tin sáng nói "chấm bài đang dùng luna" và gợi ý `ai/gpt-6-luna` (chưa kiểm định) mỗi ngày, dù chấm chính đã là `jpt/gpt-6.2-astra`.
- `adviceMembers(env)` (`_ai-watch.ts`): lấy GRADING_VILAO_MODEL (chính) + GRADING_VILAO_BACKUP_MODELS (dự phòng) + model soạn đề (`LESSON_MODEL_DEFAULT`, trùng `LESSON_DEFAULT_MODEL`), kèm vai trò. `isReliable` thêm `last_test_score ≥ 60` (điểm kiểm định Vilao: 100 thật, 45 đáng ngờ, 10 giả, trống chưa kiểm).
- Số dư ví: Vilao không cho khoá đọc; Claude ghi tay `opsWatch/aiKeys.vilaoBalance` = 24.863₫ lúc 17/12 18:40 (thấy trên console). Ghi lại bằng `?transport=ai-watch&balance=…` hoặc sửa doc đó.
- Xem trước tin 19/12: ví + Gemini hết tiền + gợi ý `so/claude-haiku-5-5` (điểm 80, rẻ 33%) cho dự phòng chấm bài.

## 2026-12-17 (chiều) — Đề có hình, đáp án một lần; tin sáng chỉ việc mới
- Soạn thử live 09:00 theo mẫu Mã 103 (file Drive riêng `[QA] Toan10_CKI_De_so_3_Ma_103.pdf`) lộ lỗi: TikZ in mã thô, hai bảng Đúng/Sai trái nhau kèm lời nháp, sai đáp án (Câu 8 phải A; Câu 4c phần II), chép mẫu. Gốc: prompt web cấm `<thinking>` nên AI nháp ngay trong đáp án.
- `_assistant-zalo-jobs.ts`: `ZALO_EXAM_RULES` (nháp trong <thinking>, đề mới, đáp án ghi một lần, mã đề để trống, hình chỉ kí hiệu toán); `prepareExamFigures` vẽ thử TikZ qua Kroki, thêm `\usetikzlibrary`, hình lỗi → AI sửa một lượt, vẫn lỗi → chỗ trống "thầy cô bổ sung"; `examPdfContent`.
- `_assistant-zalo-artifact.ts`: PDF tải SVG Kroki trước rồi nhúng data URL (trang in không gọi mạng); `layout: 'exam'` đầu đề canh giữa, phương án không kẻ khung, đáp án sang trang mới, số trang.
- `renderWordCore.ts` (dùng chung web): lưới A-D không kẻ khung; dòng đầu đề viết rời canh giữa (trừ profile toan).
- `examTemplateContract.ts`: chặn bảng Đúng/Sai mâu thuẫn và lời nháp trong đáp án.
- Tin sáng: `digestText` không liệt kê việc quá hạn > 7 ngày, chỉ đếm "Có N việc đã quá hạn hơn 1 tuần" (HS và PH); `composeDigest` chỉ gồm số dư vừa nhập ≤72h, kênh dự phòng hỏng, người bán rẻ hơn; rỗng thì không gửi; giống hôm trước thì im tối đa 7 ngày (`lastDigestKey`).
- Test: tsc API đạt; API + renderWordCore + exam 1793 đạt, 8 bỏ qua.
- **Vilao 17/12 (chủ máy cho phép tự vào, đăng nhập congapro60):** bot dùng khoá `SmartPlan-lane2` (đuôi b2f6) cho cả chấm bài, chat, soạn đề. Đã đăng ký `occ/claude-opus-5-5` (Vilao Official, nhãn REAL). Đã thử rồi gỡ `so/claude-sonnet-5-5` (nhận 7.756 token, trả 1 token, vẫn tính tiền). Không dùng `acc/` (nhãn FAKE). Đã gỡ: `opc/deepseek-v4.1-flash`, `spd/gemini-4-carbon`, `gem/gemini-4-hydrogen` (chờ xác nhận tăng giá, worker từ chối mọi lượt), `drst/deepseek-…-1017`, `chib/gemini-3.8-flash` (ngừng hoạt động). Giữ `cnt/glm-5.3-flash` (nhãn giả) trên khoá nhưng code không còn dùng. Ví còn ₫24.863 (chi khoảng ₫9.111/7 ngày qua khoá này).
- **Live 18/12 09:04 (rev 00070-77t) ĐẠT:** đề theo mẫu Mã 103 qua link Drive riêng, 221 giây, Word 29,5 KB + PDF 8 trang (đề 4 + đáp án 4). Claude tự giải lại cả 12 câu phần I, 16 ý phần II, 4 bài tự luận: đúng hết; số liệu mới; hình miền nghiệm và hình hai tàu vẽ đúng; không còn bảng đáp án trùng hay lời nháp.
- 18/12: luật "nháp trong <thinking>" làm Claude 5.5 suy luận ngầm hết 32k token, trả rỗng (`finish=length`, không content) — đã bỏ, chỉ yêu cầu tự kiểm tra trước khi viết. Hết trần token thì không đổi sang Opus (chỉ tốn tiền). `readSseText` đọc cả `reasoning_content`, ghi `events/keys/finish` khi rỗng.
- Code: soạn đề/giáo án ghim `occ/claude-sonnet-5-5` (tên trần có lúc bị Vilao chuyển sang người bán lỗi); dự phòng `occ/claude-opus-5-5` khi quá tải hoặc trả rỗng; giải bài qua ảnh: grading model → spd/gemini-3.8-flash-high → jpt/gpt-6-luna (bỏ chib, cnt/glm).
- `lessonInvoke`: sau 3 lần lỗi tạm, chuyển sang người bán dự phòng cùng model `LESSON_FALLBACK_MODELS` (acc, aish claude-sonnet-5-5; đổi được qua env `LESSON_VILAO_FALLBACKS`).
- `lessonInvoke`: lỗi tạm 429/5xx thử lại tối đa 3 lần (đợi 4 giây, rồi 8 giây), log kèm lý do Vilao trả. Live 17/12 17:56 gặp 503 rồi 429 với claude-sonnet-5-5 trong khi kênh chấm bài vẫn tốt.
- Hàng đợi `nang`: slot mồ côi khi PID bị Windows cấp lại cho tiến trình khác (gặp 17/12, đã gỡ tay). Chưa sửa nang.mjs.

## 2026-12-17 — Sửa bộ kiểm tra đề (bản 00061 chặn nhầm đề hợp lệ)
- Nhánh Codex `codex/zalo-exam-quality-20261215` (87ac525) đã gộp vào `feat/shared-bot`. Deploy từ `feat/shared-bot`.
- `src/lib/examTemplateContract.ts`: 00061 chặn cả đề đúng mẫu ("3,0 điểm", "**PHẦN I**", "## PHẦN I", lời giải "Câu 1. Cho…" bị coi là đáp án C). Nay bỏ định dạng Markdown trước khi so; chia `issues` (chặn: thiếu phần/câu/đáp án, một câu nhiều đáp án) và `warnings` (vẫn gửi, kèm "Cần soát thêm"). `applyExamRequest`: thời gian, số câu giáo viên yêu cầu đứng trên mẫu.
- Đề vẫn lỗi sau 2 lượt AI: bot nêu đúng lỗi, không báo "dịch vụ AI gặp lỗi".
- Link Drive riêng: `readAttachment` nhận `GoogleTokens` (async generator), thử tài khoản người gửi rồi tới chủ bot cho tới khi mở được file. Chỉ giáo viên.

## 2026-12-15 — Chất lượng đề theo mẫu + hướng dẫn chấm
- So sánh trực tiếp mẫu Toán 10 mã 103 và hướng dẫn chấm: mẫu có header thí sinh, 90 phút, 12 MCQ/3 điểm, 4 Đúng-Sai/4 điểm, 4 bài tự luận/3 điểm, hình/đồ thị, đáp án và rubric từng bước.
- `src/lib/examTemplateContract.ts`: đọc hợp đồng cấu trúc từ text mẫu, ghép đề mẫu + hướng dẫn chấm gửi trong cùng cửa sổ 15 phút, kiểm số phần/câu/điểm/header/hình/đáp án mâu thuẫn.
- `src/lib/examPrompt.ts`: đưa hợp đồng + hướng dẫn chấm vào prompt; buộc tái tạo hình bằng TikZ hoặc placeholder, không bỏ hình.
- `api/_assistant-zalo-jobs.ts`: validate bản nháp, retry một lần nếu lệch mẫu, không gửi bản còn thiếu cấu trúc; Word/PDF dùng cùng markdown đã chuẩn hóa, không biến A-D thành bullet riêng ở PDF.
- `api/_assistant-zalo-group.ts`: hai file đề mẫu và hướng dẫn chấm gửi liên tiếp được ghép thay vì file sau ghi đè file trước.
- Kiểm chứng: focused exam `62/62`; full API `153 passed, 1 skipped`, `1750 passed, 8 skipped`; API typecheck đạt; frontend build đạt với cảnh báo XLSX/bundle có sẵn.
- Chưa deploy/gửi Zalo. PDF chỉ trích text, nên hình gốc không được giữ pixel-perfect; prompt yêu cầu dựng lại TikZ/placeholder và validator chặn khi thiếu.

## 2026-12-15 — Tìm lại link qua Drive, thử live đề kèm PDF
- **Giới hạn nền tảng (đã kiểm):** docs bot.zapps.me (build-bot-interaction-with-group): trong nhóm bot CHỈ nhận tin @bot hoặc trả lời bot; không có API đọc lịch sử, tin ghim, không có tuỳ chọn nhận mọi tin. Log Cloud Run 30 ngày: 0 sự kiện no-mention.
- `findReply` (`_assistant-zalo-group.ts`): trí nhớ nhóm → thư mục được phép → `searchSharedDrive` (`_assistant-google-workspace.ts`): Drive của chủ bot, CHỈ file `visibility` chia sẻ bằng link; lượt khớp đủ từ + lượt khớp bất kỳ, xếp theo tỉ lệ từ khoá, thưởng khớp nguyên cụm và thư mục khi hỏi "thư mục", bỏ mục kém mục đầu ≥0,5. `findQuery`/`findKeywords` (`_assistant-zalo-memory.ts`) bỏ nhãn/câu lệnh; `scoreMemory` so nguyên từ, tên người gửi không cộng điểm.
- Thử live 2HCV (Zalo PC + trình duyệt tích hợp): mail/lịch → tin riêng ĐẠT; "tìm lại link thư mục phiếu cuối tuần 26-27" → #1 đúng link đang ghim ĐẠT (rev 00058). Đề theo mẫu "[QA] Mẫu đề giữa kì Toán 10" → nhận đủ Word 12,7 KB + PDF 228 KB 4 trang, công thức KaTeX đúng ĐẠT.
- **Chủ máy chốt 15/12:** tra Drive "tìm lại link" mở cho MỌI người trong nhóm (kể cả HS/PH), đã được cảnh báo rủi ro lộ file chia sẻ link trong trường. Không tự giới hạn lại.
- Sửa sau thử (chạy lại live 07:52 đạt tiêu đề PDF sạch và lời nhận việc có PDF; tên đề/tên file sửa thêm ở rev sau, chỉ test đơn vị): `examTopic` làm gọn tên đề (bỏ "[QA] soạn … theo mẫu"); bỏ `**` bọc dòng heading trong đề; lời nhận việc đề/giáo án nhắc cả PDF.

## 2026-12-14 (Codex continuation) — companion files, PPTX metadata, group context truthfulness
- Tiếp tục từ `feat/shared-bot@546282d` sau khi Claude hết hạn mức ở bước nghiệm thu live. Không deploy hoặc gửi tin Zalo trong lượt này.
- `api/_assistant-zalo-jobs.ts`: gửi Word và PDF độc lập, lỗi Word không chặn PDF; lời báo sau job phản ánh đúng từng file đã gửi. Regression ở `api/__tests__/assistant-zalo-jobs.test.ts`.
- `api/_assistant-zalo-artifact.ts` + `_assistant-zalo-jobs.ts`: PPTX có artifact format/MIME riêng, slide job không còn khai báo nhầm `docx`. Regression ở `api/__tests__/assistant-zalo-artifact.test.ts`.
- `api/_assistant-ph-hs-chat.ts`: nêu rõ bot chỉ thấy tin được tag/trả lời và vài lượt gần đây, không đọc toàn bộ lịch sử nhóm. Regression trong `assistant-zalo-group-reply.test.ts`.
- Mẫu QA từ phiên Claude được lưu trong `qa_artifacts/zalo-office-20261212/` gồm giáo án Word/PDF, slide PPTX, đề Word/PDF và 5 transcript phân loại. Đây là artifact kiểm thử, chưa phải bằng chứng deploy mới.
- Kiểm tra tại worktree: focused artifacts/jobs `10/10`, group reply `23/23`, API typecheck `tsc --noEmit -p tsconfig.api.json` đạt; full API suite `152 passed, 1 skipped`, `1745 passed, 8 skipped` qua `nang`; frontend `npm run build` đạt, chỉ còn cảnh báo bundle/XLSX có sẵn.
- Claude review + fast-forward vào `feat/shared-bot`, deploy 00053. **Thử live 14/12 19:11–19:24 trên Zalo PC (nhóm 2HCV):** mail và lịch hỏi trong nhóm → nhóm chỉ nhận thông báo, tin riêng nhận đủ danh sách việc mail và lịch 15/12 (8 mục) ĐẠT. "Tìm lại link" lỗi 2 lần rồi sửa: (1) `findQuery` bỏ nhãn [QA], câu lệnh, chữ link/drive/folder; (2) `scoreMemory` so nguyên từ, từ trùng tên người gửi không cộng điểm (trước đó trả nhầm "Mẫu đề giữa kì Toán 10"). Deploy **00055-d68**, thử lại báo đúng "chưa tìm thấy". Link folder đề HK1 chỉ được ghim, chưa từng tag bot nên trí nhớ không có (đúng giới hạn Zalo). Chưa thử live: đề/giáo án kèm PDF.

## 2026-12-14 (tối) — Đề kiểm tra theo mẫu qua Zalo
- GV gửi file đề mẫu (Word/PDF) kèm "@bot soạn đề … theo mẫu này", hoặc gửi file trước rồi tag trong 15 phút → job 'exam' (chỉ GV): `buildExamGeneratePrompt` (tách nguyên văn từ examUtils sang `src/lib/examPrompt.ts`, web dùng lại) + `createDocumentSkeleton` → AI (Sonnet streaming) → `preprocessExamMarkdown` → Word `renderWordNodeBuffer`, đáp án sau "## ĐÁP ÁN".
- Câu hỏi kèm file chỉ tốn lượt phân loại khi có chữ đề/mẫu/soạn/form.
- Thử thật 14/12: giáo án Word 363 s, slide 22 trang 431 s gửi vào 2HCV; lịch/mail/tìm file chat riêng chạy với Google trường (đủ quyền đọc).

## 2026-12-14 (chiều) — Drive/Lịch/Gmail + trí nhớ nhóm + model soạn bài
- OAuth xin thêm drive.readonly, calendar.readonly, gmail.readonly (include_granted_scopes); credential lưu `scopes`. Đã bật Calendar API, Gmail API (project smartplan-ai-14200). Chủ máy PHẢI kết nối Google lại.
- `_assistant-google-workspace.ts` (searchDrive giới hạn thư mục + 2 tầng con, upcomingEvents, searchMail). Nhóm: "@bot cho phép thư mục <link>" (GV) → `assistantZaloGroupMeta.driveFolders`; tìm Drive bằng credential chủ bot (ZALO_BOT_OWNER_UID hoặc OPS_ALERT_FIREBASE_UID).
- `_assistant-zalo-memory.ts`: nhớ mọi link/file bot nhận + "@bot ghi nhớ …" (assistantZaloGroupMemory); ý định find/remember/calendar/gmail. Lịch/Gmail chỉ chat riêng GV: lệnh "lịch [n]", "mail <từ khoá>", "drive|tìm file <từ khoá>" (`_assistant-zalo-teacher-google.ts`).
- Soạn giáo án/slide: model mặc định claude-sonnet-5-5 (LESSON_VILAO_MODEL), streaming, max_tokens 32000. gpt-6.2-astra quá chậm (>10 phút/phần) → lỗi "AI empty" lần thử 14/12 12:28.

## 2026-12-14 — Bot nhóm: hiểu ý + giáo án chất lượng web
- f308c7a (bản 00042-jgt): `_assistant-zalo-intent.ts` phân loại ý định bằng AI (ảnh, file, giáo án, slide, đề theo mẫu, hỏi lại kèm gợi ý), dùng lịch sử nhóm; regex cũ là đường nhanh.
- Giáo án: `_assistant-zalo-lesson.ts` chạy đúng chuỗi web (mẫu Ban Toán, runMultiAgentPipeline, validateToanLesson + sửa), Word bằng `src/utils/renderWordCore` (`renderWordNodeBuffer`, styleProfile toan), PDF bằng form trường. Tác tử nhận bộ gọi AI qua context (`ai` cho web, `invoke` cho máy chủ). `VISUAL_AIDS_PROMPT`/`buildMathRestrictions` tách sang `src/prompts/lessonCreatorShared.ts` (nguyên văn). Ảnh aiimg → chú thích.
- Việc dài: `_assistant-zalo-jobs.ts` báo "đang soạn", nhả hàng chờ rồi chạy trong cùng request (trần 900s), chống chạy trùng bằng `assistantZaloGroupJobs` create(). Chỉ Zalo vai giáo viên. Model: LESSON_VILAO_MODEL hoặc GRADING_VILAO_MODEL, khoá GRADING_VILAO_API_KEY.
- `braceNaryOperands` chuyển sang `src/utils/braceNaryOperands.ts`, dùng cho cả Word web.
- Slide (14/12): `_assistant-zalo-slides.ts` theo chuẩn chủ máy (`tasks/chuan-slide-toan-tu-chatgpt-2026-12-14.md`, Tiêu chuẩn V1.0 mục 9–11): 9 kiểu slide, tách câu hỏi/đáp án, nhãn QUAN SÁT/GHI VỞ/LÀM VÀO VỞ/ĐỐI CHIẾU, 3 mục tiêu "Em có thể", HTML+KaTeX chụp 1920×1080 → PPTX 13.33" có Speaker Notes. Lõi slide của web tách sang `src/lib/slideDeck.ts` (web dùng lại, hành vi giữ nguyên).
- CHƯA: đề theo mẫu (đang trả lời "đang hoàn thiện"); chưa thử giáo án/slide thật trong nhóm.

## 2026-12-11 (chiều) — Công thức chuẩn + lời giải dạng ảnh + ảnh AI
- Nhóm: AI viết mọi công thức bằng LaTeX (`GROUP_MATH_RULE`), câu trả lời giữ LaTeX tới bước gửi. `needsMathImage`: công thức đứng riêng dòng / ≥3 công thức / phân số, căn, tích phân, góc, vectơ → MỘT ảnh KaTeX (kèm hình vẽ nếu là bài hình, `isGeometryProblem` bật vẽ hình); còn lại gửi chữ Unicode. Ảnh lỗi → chữ.
- Word: equation thật; `braceNaryOperands` (render-word-core, dùng chung web) sửa ∫/∑ mất thân khi đổi sang OMML. PDF: KaTeX dựng phía máy chủ (`documentHtml`). `prepareDocument`: $$ thành đoạn riêng, tiêu đề # không lặp.
- Ảnh AI: "@bot tạo ảnh/vẽ tranh…" → Vilao gpt-image-2 (khoá GRADING_VILAO_API_KEY, ~90₫/ảnh), tối đa 5 ảnh/nhóm/ngày (`assistantZaloGroupMeta.aiImageDay/aiImageCount`). Hình Toán không đi đường này.
- Google OAuth đã kết nối 11/12 (1 credential). Chưa thử sửa Docs/Sheets thật.

## 2026-12-11 — Bot nhóm đợt 2–3 (841a151, revision spai-assistant-ph-00042-xet, traffic theo LATEST)
- Tạo Word/Excel/PDF/ảnh hình học (`_assistant-zalo-artifact.ts`, Chromium @sparticuz + thư viện/font trong Dockerfile). Câu hỏi trước - file sau (`_assistant-zalo-followup.ts`).
- Google Docs/Sheets: OAuth trong Cài đặt (`_assistant-google-oauth.ts`), sửa có xem trước + mã xác nhận (`_assistant-google-edit.ts`), chỉ Zalo vai giáo viên. Secret `smartplan-zalo-oauth-client-secret`, `smartplan-zalo-oauth-encryption-key`; client id + redirect trong cloudrun-env.json.
- CHƯA: chủ tài khoản trường cấp quyền Google (dừng ở màn "Google hasn't verified this app"); chưa nghiệm thu lại link/PDF/hình trên Zalo sau bản sửa.

## 2026-12-10 — Bot nhóm Zalo: hàng chờ FIFO (1ef2b14, revision spai-assistant-ph-00032-2kj)
- Nhóm: chỉ trả lời khi @Bot Cuong Vu; hàng chờ Firestore `assistantZaloGroupQueues` (+ tràn `assistantZaloGroupQueueItems`), chống trùng message_id, lease xử lý 5 phút / gửi 30 giây, nhớ 6 lượt/24 giờ. Bỏ giới hạn 15 giây.
- Trả lời mở đầu `@Tên người hỏi` (chữ, không phải mention thật: API Zalo chưa có). Câu điểm/bài nộp/PIN chuyển chat riêng. Kết quả gửi không rõ thì không gửi lại.
- Lịch zalo-deadline-15m quét hàng chờ còn dở. Không gửi sticker; file đính kèm/tin trích dẫn file trong nhóm chưa đọc được.
- QA live 10/12 12:37 nhóm 2HCV: 1 tin tag thật, bot trả "@Cường Vũ 2 + 2 = 4…", webhook 200 trong 7,7 giây.

## 2026-12-04 — Tin sáng gọn
- Tin học sinh: hạn trong 3 ngày tới, bài chờ bổ sung, 3 việc quá hạn gần nhất; còn lại "Còn N việc khác".
- Tin chủ máy: kênh dự phòng (deepseek, Gemini) hỏng chỉ thành một dòng trong tóm tắt sáng, trừ khi kênh chính cũng hỏng. Giá theo jpt/gpt-6-luna; bỏ số dư ví nhập quá 72 giờ.

## 2026-12-03 — Bot chấm bằng luna (revision spai-assistant-ph-00027-d8x)
- Chuỗi: jpt/gpt-6-luna (không gửi reasoning_effort), spd/gemini-3.7-flash-high, spd/gemini-3.8-flash-high, Gemini. Giải ảnh giữ smartplan-grade qua IMAGE_SOLVE_VILAO_MODEL. Env ở cloudrun-env.json.
- Đo 15 bài: luna trả 15/15; luna hay chấm thấp hơn GV. Chưa có bài nào chấm trên bot thật. API test 1571 đạt, 1 hỏng khi chạy chung (student-workspace), chạy riêng đạt.
- Chưa sửa: bảng giá ghi mọi vilao/* 400/1600₫, luna thật 200/400₫.

## 2026-11-22 — Bot chạy Cloud Run, chấm ảnh, model chấm
- Hosting: Vercel khoá từ 14/11. Bot = Cloud Run `spai-assistant-ph` (asia-east1, project smartplan-ai-14200), deploy `python scripts/cloudrun-deploy.py`; env thường ở `cloudrun-env.json` (gitignore), secret ở Secret Manager tiền tố `BOT_`.
- b3a8ede: `server/background.ts` = waitUntil cho Cloud Run; route assistant/deadline-digest giữ phản hồi tới khi chấm/báo xong (≤280s). Gốc lỗi "Chưa tải đủ ảnh" 18/11.
- Ảnh nộp lưu `sentAt` (giờ Zalo) và sắp theo đó; 5e2e826: câu "Upstream…" của nhà cung cấp → chuyển lớp dự phòng; 21a7a92: chữ "(error)/(graded)", "(0.0MB)".
- Model chấm: `GRADING_VILAO_MODEL=spd/gemini-3.8-flash-high` (chib/gemini-3.8-flash không khả dụng). Bot revision 00009-8kl; web `giaoandewey-00007-ssg`.
- Test: API 1543 pass/8 skip; tsc 0. QA thật trên Zalo 19/11: hết "Chưa tải đủ ảnh", thứ tự ảnh đúng.
- Chưa có: Cloud Scheduler gọi `/api/deadline-digest` lúc 07:00 VN (chỉ GitHub poller vài giờ/lần); Antigravity trong chuỗi chấm (403 chưa rõ, giao Codex).

## 2026-11-05 — Zalo menu hint duplication
- Branch: preview/zalo-live-test.
- User approved push of the menu fix. Push target: origin/preview/zalo-live-test. No manual deployment requested.
- Root cause: fitZaloList already appends MENU_HINT; menuSectionText appended it again.
- Fix: api/_assistant-ph-hs-menu.ts returns body unchanged when it ends with MENU_HINT.
- Regression: api/__tests__/assistant-ph-hs-menu.test.ts checks sections 1–8 for student and parent: exactly one hint, at end.
- Red test reproduced duplicate (2 instead of 1) before fix.
- Verification: API suite 1267 passed, 8 skipped; API TypeScript exit 0; npm run build exit 0.
- Existing unrelated modification: scripts/zalo-webhook-sync.cjs; left untouched.
- Remaining: review/commit/PR/deploy with approval; verify on live Zalo after release.

## 26/11/2026 — Bot chung: tính tiền AI cho giáo viên chủ lớp (nhánh feat/shared-bot, 940aab3, revision spai-assistant-ph-00012-xqw)
- Hỏi đáp chữ + giải ảnh đề chạy trong `runForClassTeacher` (`api/_assistant-ph-hs-billing.ts`): khoá Vilao riêng của GV, hoặc trừ ví (đã đồng ý / nhóm chủ dự án), không thì báo `AI_CHAT_REPLIES.teacherOff`.
- Bot đã mở cho mọi lớp từ trước (không có ZALO_BOT_ALLOWED_USER_IDS; liên kết bằng mã lớp + PIN).
- CHẶN: gói Basic Zalo Bot = 50 người dùng/bot, 3.000 tin/tháng (bot.zaloplatforms.com). Bot chung cho mọi GV chưa mở rộng được; chờ chủ máy chọn hướng.
- Còn chạy khoá chủ dự án không tính phí: AI trong nhóm Zalo (không gắn lớp).

## 2026-12-07 — Grading chain aligned with approved web target

- Commit fdc0eec pushed to feat/shared-bot.
- Cloud Run revision spai-assistant-ph-00030-f2n is live with 100% traffic.
- Chain jpt/gpt-6.2-astra → occ/claude-haiku-5-5 → jpt/gpt-6-luna → vilao/deepseek-v4.1-flash, then Gemini if configured.
- Vilao calls omit reasoning_effort. Vilao tiers use 300s caps with image scaling. DeepSeek uses 240s and flags teacher review.
- Image solving remains smartplan-grade. Q&A remains deepseek-v4.1-flash.
- Verification after deploy: revision and model env match. No real grading log observed yet on revision spai-assistant-ph-00030-f2n, so first-model runtime evidence remains open.
