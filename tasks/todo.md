# Plan: Vẽ hình không gian cho chat Zalo (render ảnh + sendPhoto) — HOÀN THÀNH ✅

> Chốt bởi chủ dự án 28/10: phương án render ảnh + sendPhoto (không dùng link GeoGebra).
> Đã triển khai, test, deploy, xác minh thật. Commit `3b74f10`, deploy `euxzkqes0`.

## Review — kết quả thực tế (28/10)
- **Full gate**: API suite 1124/1124 pass (+28 ca mới), tsc 0 lỗi (2 config), build OK.
- **Deploy**: `euxzkqes0` READY, alias `zalo-test` trỏ đúng.
- **Xác minh thật qua webhook**: câu hỏi chóp → AI sinh khối geometry → Storage có đúng
  1 object `geometry/<classId>/*.png` ~20KB (đọc qua firebase-admin read-only);
  câu hỏi thường → KHÔNG có object nào. 2 request AI `status.success` (Vilao usage).
- **Còn lại**: cần chủ dự án mở Zalo xác nhận ảnh hiển thị đẹp phía HS (máy tôi không
  đọc được Zalo). Câu hỏi độ khó của model khi chọn shape — theo dõi thêm trong tuần.

## Nền đã có (đã khảo sát, không phải suy đoán)
- `api/export-lesson.ts:306` — puppeteer-core + @sparticuz/chromium đã chạy được trong serverless Vercel.
- `api/vercel.json` — `api/assistant.ts` maxDuration 90s (đủ: AI 3-5s + chromium 5-10s + upload).
- Zalo `sendPhoto` (docs): nhận `chat_id` + `photo` (URL công khai) + `caption` ≤2000 ký tự.
- Upload Storage + token URL: pattern sẵn ở `api/_assistant-ph-hs-photo.ts:342-347` (save buffer → firebaseStorageDownloadTokens → URL công khai).
- `getAdminStorage()` sẵn ở `api/_exam-core.ts:64`.

## Thiết kế v1

### 1. Hợp đồng AI → hình
- Prompt chat (MATH_FORMAT_RULE mở rộng): khi câu hỏi có hình học ĐÁNG vẽ (chóp, lăng trụ, hộp, trụ, nón, cầu...),
  AI thêm MỘT khối ```geometry {...}``` cuối câu trả lời, JSON theo DSL:
  `{"shape":"pyramid","apex":"S","base":{"type":"square","name":"ABCD","side":"a"},"edges":[{"label":"SA","value":"a√2"}],"note":"SA ⊥ (ABCD)"}`
- Parser tách khối geometry khỏi text; KHÔNG parse được → gửi text như hiện tại (fallback an toàn, không vỡ luồng cũ).

### 2. Renderer SVG thuần Node — `api/_assistant-geometry-svg.ts`
- v1 hỗ trợ: pyramid (đáy vuông/tam giác, SA⊥đáy), lăng trụ đứng, hộp chữ nhật/lập phương, hình trụ, hình nón, hình cầu.
- Chiếu isometric đơn giản, nhãn điểm chữ in đậm, cạnh che nét đứt. KHÔNG cần thư viện ngoài.

### 3. SVG → PNG bằng chromium — `api/_assistant-geometry-render.ts`
- Dynamic import `@sparticuz/chromium` + puppeteer-core CHỈ khi có hình (tin nhắn thường không chịu chi phí cold start).
- `page.setContent(svgHtml)` → `page.screenshot({type:'png'})`. Trang ~600x480.

### 4. Upload + gửi
- Lưu `geometry/{classId}/{uuid}.png` (copy pattern token URL của photo.ts).
- `sendPhoto` với caption = lời giải đã qua `withWebPortalLink` (giữ nguyên chuỗi hiện tại, cắt về ≤2000).
- sendPhoto lỗi → fallback `sendStyled` text như hiện tại (HS vẫn nhận lời giải, chỉ thiếu hình).
- Ảnh upload lỗi → fallback text. Mọi nhánh lỗi KHÔNG làm bot im lặng.

### 5. Vị trí nối
- `api/_assistant-zalo-bot.ts` nhánh chat AI: sau `answerParentQuestion` → parse geometry → nếu có: render + sendPhoto; không có: gửi text như cũ.

## Test plan (viết TRƯỚC khi sửa code — TDD)
- `assistant-geometry-svg.test.ts`: mỗi shape v1 sinh SVG có nhãn đúng điểm, cạnh che dash; DSL sai → trả null (không throw).
- `assistant-geometry-parse.test.ts`: tách khối geometry khỏi reply; khối hỏng/JSON sai → text thuần; reply không có khối → null.
- `assistant-geometry-caption.test.ts`: caption ≤2000, chứa link lớp ĐÚNG (dùng lại `withWebPortalLink`), hint cuối.
- Nhánh zalo-bot: có hình → gọi sendPhoto; sendPhoto throw → fallback sendStyled text.

## Chấp nhận xong khi
1. Test mới + full API suite pass (trừ 4 fail v832 có sẵn), tsc 0 lỗi, build OK.
2. Deploy + bắn câu hỏi hình chóp thật qua webhook → HS (dual-role owner) NHẬN ĐƯỢC ẢNH trong Zalo + caption đúng lớp.
3. Câu hỏi KHÔNG hình học (ví dụ điểm số) → hành vi như cũ, không ảnh hưởng.

## Không làm trong v1 (nêu rõ để tránh phình)
- Không vẽ hình phức tạp (mặt phẳng trong Oxyz, góc nhị diện, đường tròn phương vị...).
- Không cache ảnh theo câu hỏi.
- Không vẽ cho luồng menu/notify — chỉ nhánh chat AI.

## 2026-11-10 — Bổ sung nhắc BTVN ngoài Columbus
- [x] Tái lập thiếu chế độ không dùng Sheet bằng regression test.
- [x] Giữ allowlist Sheet; chỉ thêm cấu hình server-only đọc BTVN.
- [x] Gate API 1455 đạt/8 bỏ qua; hai TypeScript và build đạt.
- [x] Baseline 2 lớp/4 HS, chạy lặp lại đạt; không gửi, không cấp Sheet.
- Phát hành sau commit; biên bản: %TEMP%/zalo-release-qa-20261110.md.

## 2026-11-11 — Sửa đúng phạm vi mục 11
- [x] Mục 11 chỉ việc chưa hoàn thành trên Sheet + link file gốc đã duyệt.
- [x] Bản tin sáng chia nguồn; hướng dẫn đặt lệnh trong ngoặc kép.
- [x] API 1459 đạt/8 bỏ qua; focused cuối 281 đạt; hai TypeScript/build/review đạt.
- Phát hành sau commit; biên bản: %TEMP%/zalo-sheet-only-qa-20261111.md.

# Plan: Bot Zalo phases 1-3 continuation

- [x] Verify current link patch with focused test
- [x] Add phase-2 Word, Excel, PDF and geometry image routing using existing generators
- [ ] Add phase-3 online document editing with authenticated identity and confirmation
- [x] Add regression tests for changed paths
- [x] Run API typecheck and production build
- [x] Deploy reviewed bot snapshot and verify Cloud Run traffic
- [ ] Verify real Zalo group workflow

## Review
- Deployed Cloud Run `spai-assistant-ph-00039-yox`, receiving 100% traffic. Live Zalo test delivered Word; initial image request failed. Later revision fixes Chromium libraries and fonts; production PDF and image rendering in the same container passed. Zalo image delivery remains unverified.
- API suite: 1652 passed, 8 skipped; latest group queue/reply/geometry/follow-up tests: 41 passed.
- Build passed with existing XLSX export and bundle-size warnings; PDF and geometry images need Cloud Run and live Zalo verification.
- Google Docs/Sheets writes require an authenticated server-side identity and a per-user confirmation flow. Browser OAuth alone does not provide group bot credentials.
- File-before-question and question-before-file handling are implemented locally; delivery of unmentioned files by Zalo is unverified. The 15-minute expiry is enforced on read, without configured automatic Firestore deletion.
- Deployment approved by user on 2026-12-10. No code push in this work session. Prior revision before changes: `spai-assistant-ph-00033-nnl`.


## 2026-12-11 — [Zalo 00042-xet] Bot nhóm và kết nối Google

- [x] Cloud Run phục vụ 100% lưu lượng ở spai-assistant-ph-00042-xet. Đã thay khóa OAuth bị lộ, vô hiệu khóa cũ và lưu khóa mới trong Secret Manager.
- [x] Đã thêm đúng tên miền bot vào Firebase Auth và referrer HTTPS vào khóa trình duyệt. Yêu cầu Firebase từ tên miền bot chuyển từ HTTP 403 sang 200. Đã mở được cửa sổ đăng nhập Google.
- [x] Trong 2HCV đã nhận tệp Word và kiểm tra nội dung. Link Wikipedia có chi tiết từ nguồn nhưng câu trả lời ban đầu tự mâu thuẫn. Đã sửa lời nhắc. PDF tiếng Việt và ảnh hình học đã được kiểm tra phía máy chủ.
- [ ] Chủ tài khoản trường cấp quyền Docs và Sheets trong Cài đặt của bot. Kiểm tra Firestore theo email trường chưa thấy kết nối. Sau khi cấp quyền, xác minh bản ghi hoạt động và luồng xác nhận chỉnh sửa.
- [ ] Kiểm chứng kết quả đọc link và nhận ảnh hình học trong Zalo sau bản sửa. Ba tin nhắn thử được duyệt đã gửi.
# Codex continuation — Zalo office handoff 2026-12-14

- [x] Đọc phiên Claude và xác nhận commit/code hiện tại
- [x] Tái lập lỗi PPTX metadata và gửi PDF phụ thuộc Word
- [x] Sửa gửi companion độc lập và nêu rõ giới hạn lịch sử nhóm
- [x] Thêm regression tests và mẫu QA có provenance
- [x] Chạy `nang npm run lint:api`
- [x] Chạy related Vitest và full API suite qua `nang` (`152 passed, 1 skipped`; `1745 passed, 8 skipped`)
- [x] Commit `a2b87cc`, push nhánh `codex/zalo-office-20261212`
- [x] Chạy frontend `npm run build` qua `nang` (pass; cảnh báo bundle/XLSX pre-existing)

## Review

- Claude đã deploy revision `00051-cj6` trước khi hết hạn mức. Lượt này chỉ sửa code trên nhánh riêng, chưa deploy và chưa gửi Zalo.
- Live Gmail/Lịch trong nhóm chưa được xác minh vì Claude dừng giữa thao tác trình duyệt. Code hiện gửi kết quả riêng cho giáo viên đã liên kết.

# 2026-12-15 — Exam quality from supplied template + marking guide

- [x] Đọc và đối chiếu PDF đề mẫu + hướng dẫn chấm
- [x] Tạo hợp đồng cấu trúc, ghép hai file trong cửa sổ nhớ 15 phút
- [x] Sửa prompt, validator, retry, giữ phương án A-D khi xuất PDF
- [x] Thêm regression tests
- [x] API typecheck, full API suite, frontend build
- [ ] Deploy/live Zalo QA — chủ ý chưa làm trong phạm vi này

## Review

- Mẫu mục tiêu được ghi nhận: A4/4 trang, 90 phút, 12 MCQ/3 điểm, 4 Đúng-Sai/4 điểm, 4 bài tự luận/3 điểm, đáp án + rubric chi tiết.
- Giới hạn còn lại: PDF text-only không khôi phục ảnh gốc pixel-perfect; bot dựng hình mới hoặc placeholder, không giả vờ giữ nguyên ảnh.

# 2026-12-15 — Sửa đọc link Drive riêng trong nhóm

- [x] Tái lập lỗi bot dùng sai UID OAuth khi đọc link riêng
- [x] Dùng OAuth có Drive scope của giáo viên/owner, giữ gate role teacher
- [x] Đổi phản hồi lỗi, không yêu cầu bật công khai
- [x] Thêm regression cho callback OAuth và phản hồi
- [x] Chạy lint:api, full API suite, commit/push

## Review

- Link công khai vẫn giữ đường đọc cũ.
- Link riêng chỉ được gọi từ actor `teacher`; chọn credential có `drive.readonly`, ưu tiên owner khi giáo viên chưa nối Google riêng.
- Lint đạt. Full suite: 5447 đạt, 4 fail hash fixture có sẵn, 8 skip.
- Chưa deploy/live QA bản sửa.
