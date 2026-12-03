
    // =========================================================================
    // 1. PORTRAIT ART & MATH RENDERING HELPERS (TEXTBOOK-PERFECT!)
    // =========================================================================
    const ART = {
      napier: "data:image/jpeg;base64,@@IMG4@@",
      apprentice: "data:image/jpeg;base64,@@IMG5@@",
      briggs: "data:image/jpeg;base64,@@IMG6@@"
    };
    // Verified Wikimedia Commons public-domain historical portraits (with offline ART fallback)
    const HISTORICAL_PORTRAITS = {
      1: { url: 'https://upload.wikimedia.org/wikipedia/commons/e/e3/John_Napier.jpg', fallback: ART.napier, caption: 'Chân dung John Napier (thế kỷ 17, Wikimedia Commons)' },
      2: { url: 'https://upload.wikimedia.org/wikipedia/commons/7/7f/Jost_B%C3%BCrgi_Portr%C3%A4t.jpg', fallback: ART.apprentice, caption: 'Chân dung Jost Bürgi (Wikimedia Commons)' },
      3: { url: 'https://upload.wikimedia.org/wikipedia/commons/0/04/Henry-Briggs.jpg', fallback: ART.briggs, caption: 'Chân dung Henry Briggs (khắc đồng 1738, Wikimedia Commons)' },
      4: { url: ART.apprentice, fallback: ART.apprentice, caption: 'Minh họa học giả Hà Lan (chưa có chân dung thật của Vlacq lưu truyền)' },
      5: { url: 'https://upload.wikimedia.org/wikipedia/commons/e/ec/Wenceslas_Hollar_-_William_Oughtred.jpg', fallback: ART.napier, caption: 'Chân dung William Oughtred (Wenceslas Hollar, 1646, Wikimedia Commons)' }
    };
    function getScholarPortrait(stId) {
      return HISTORICAL_PORTRAITS[stId] || { url: ART.napier, fallback: ART.napier, caption: '' };
    }


    const mPow = (a, x) => `<span class="m-pow"><span class="m-base">${a}</span><span class="m-sup m-exp">${x}</span></span>`;
    const mLog = (a, b) => `<span class="m-log"><span>log</span><span class="m-sub m-base">${a}</span><span class="m-val">${b}</span></span>`;
    const mFrac = (n, d) => `<span class="m-frac"><span>${n}</span><span>${d}</span></span>`;

    // =========================================================================
    // 2. STATIONS, PROGRESSIVE MAIN QUESTS & ADAPTIVE DIFFERENTIATION
    // =========================================================================
    
    const I18N = {
      vi: {
        must: 'Em có thể hiểu khái niệm lôgarit.',
        should: 'Em có thể tính được giá trị một số lôgarit đơn giản.',
        could: 'Em có thể kiểm tra điều kiện có nghĩa và vận dụng định nghĩa vào các bài tập nâng cao hơn.',
        mustTag: '🌶️ Must (Cần đạt)', shouldTag: '🌶️🌶️ Should (Nên đạt)', couldTag: '🌶️🌶️🌶️ Could (Mở rộng)',
        s1Prompt: 'Phép nhân nào dưới đây tính nhanh được bằng cách cộng số mũ?',
        s1Drive: 'Nếu gặp 2ˣ = 10 (khi x không phải số nguyên), làm thế nào để biểu diễn và tìm được số mũ x? Hôm nay chúng ta học bài:',
        s1LessonTitle: 'KHÁI NIỆM LÔGARIT (Toán 11 KNTT – Bài 19, Mục 1)',
        s1GoalAsk: 'Theo em, sau tiết học hôm nay em có thể làm được điều gì? (Gõ 1 dòng ngắn rồi bấm Gửi)',
        s1GoalPh: 'Em có thể...',
        btnSendGoal: 'Gửi mục tiêu của em',
        notebookCue: '✍️ Ghi vào vở',
        hintBtn: '💡 Gợi ý',
        timeoutMsg: '⏰ Hết thời gian chặng này! Em xem nhanh tóm tắt lõi bên dưới để đi tiếp cùng lớp (không bị kẹt bài nhé).'
      },
      en: {
        must: 'I can understand the concept of a logarithm (khái niệm lôgarit).',
        should: 'I can evaluate basic logarithms (tính giá trị lôgarit đơn giản).',
        could: 'I can check logarithm domain conditions (điều kiện có nghĩa) and apply the definition to harder problems.',
        mustTag: '🌶️ Must', shouldTag: '🌶️🌶️ Should', couldTag: '🌶️🌶️🌶️ Could',
        s1Prompt: 'Which expression below can be computed quickly by ADDING exponents (cộng số mũ)?',
        s1Drive: 'What if we have 2ˣ = 10 (where x is NOT an integer)? How do we represent and find x? Today we learn:',
        s1LessonTitle: 'CONCEPT OF LOGARITHMS (Khái niệm Lôgarit – Grade 11)',
        s1GoalAsk: 'What do YOU want to be able to do by the end of this lesson? (Write 1 short "I can..." line)',
        s1GoalPh: 'I can...',
        btnSendGoal: 'Submit my goal',
        notebookCue: '✍️ Copy to Notebook (Ghi vở)',
        hintBtn: '💡 Hint',
        timeoutMsg: '⏰ Time is up for this station! Review the 2-line core summary below and move on so you stay on pace.'
      }
    };
    const T = (k) => (I18N[state.lang] && I18N[state.lang][k]) || I18N.vi[k] || k;

    const STATIONS = [
      { id: 1, icon: '📜', name: 'Bàn Hồ Sơ 1614', stepLabel: 'Bước 1 & 2 • 0–5 phút', shortSub: 'Khởi động & Mục tiêu', color: '#f59e0b', pos: { x: -22.1, z: 12.8 },
        npc: { id: 'npc1', name: 'John Napier', role: 'Chủ trì Dự án 1614', taskShort: 'Giao hồ sơ 1614', robe: '#991b1b', hat: 'scholar', x: -19.7, z: 12.2, faceAngle: 0.9 } },
      { id: 2, icon: '🧪', name: 'Phòng Thí Nghiệm Số Mũ', stepLabel: 'Bước 3A • 5–15 phút', shortSub: 'Quy luật & Giới hạn', color: '#38bdf8', pos: { x: -20.4, z: -14.5 },
        npc: { id: 'npc2', name: 'Jost Bürgi', role: 'Thợ đồng hồ & Nhà toán học', taskShort: 'Giao thí nghiệm 2ˣ', robe: '#0284c7', hat: 'cap', x: -18.0, z: -12.6, faceAngle: 2.3 } },
      { id: 3, icon: '🔭', name: 'Đài Hỗn Thiên Nghi', stepLabel: 'Bước 3B • 15–22 phút', shortSub: 'Đặt tên & Chuẩn hóa SGK', color: '#c084fc', pos: { x: 0, z: -3.4 },
        npc: { id: 'npc3', name: 'GS. Henry Briggs', role: 'Hội đồng Chuẩn hóa', taskShort: 'Chuẩn hóa Logarit', robe: '#6d28d9', hat: 'scholar', x: 4.9, z: 1.5, faceAngle: -0.4 } },
      { id: 4, icon: '⚖️', name: 'Giảng Đường Phân Hóa', stepLabel: 'Bước 4 • 22–35 phút', shortSub: 'Luyện tập theo năng lực', color: '#10b981', pos: { x: 20.4, z: -14.5 },
        npc: { id: 'npc4', name: 'Adriaan Vlacq', role: 'Nhà xuất bản bảng số', taskShort: 'Giao bài theo năng lực', robe: '#059669', hat: 'cap', x: 18.0, z: -12.6, faceAngle: -2.3 } },
      { id: 5, icon: '🏛️', name: 'Hội Trường Công Bố', stepLabel: 'Bước 5 • 35–40 phút', shortSub: 'Hội đồng & Vé rời', color: '#f43f5e', pos: { x: 22.1, z: 12.8 },
        npc: { id: 'npc5', name: 'William Oughtred', role: 'Chủ tịch Hội Đồng Công Bố', taskShort: 'Nhận công bố Lab', robe: '#b45309', hat: 'scholar', x: 19.7, z: 12.2, faceAngle: -0.9 } }
    ];

    const LAB_ROLES = [
      { id: 'observer', name: 'Người phát hiện dữ kiện', icon: '🔭', perm: 'Thao tác bảng ghép số mũ & tìm quy luật' },
      { id: 'challenger', name: 'Người đặt giả thuyết & Phản biện', icon: '💡', perm: 'Đề xuất ký hiệu, viết dạng mũ & phản biện Đúng/Sai' },
      { id: 'verifier', name: 'Người kiểm chứng (Giữ khóa Máy tính)', icon: '🧮', perm: 'Giữ quyền mở khóa Máy tính sau khi cả Lab chốt dự đoán' },
      { id: 'scribe', name: 'Thư ký & Người trình bày', icon: '🎤', perm: 'Tổng hợp Biên bản & trình bày trước Hội đồng Công bố' }
    ];
    function normalizeRoleId(roleId) {
      const id = roleId === 'presenter' ? 'scribe' : roleId === 'hypothesizer' ? 'challenger' : roleId;
      return LAB_ROLES.some(r => r.id === id) ? id : 'observer';
    }
    function escapeHtml(value) {
      return String(value ?? '').replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
    }

    const DOC_PROPS = [
      { id: 'doc1', x: -22.1, z: 9.5, label: 'Đọc Hồ sơ 1614', title: '📜 Hồ sơ 1614 — Bảng số của Napier',
        body: `<p>Năm <b>1614</b>, tại Edinburgh, John Napier công bố một bảng số kỳ diệu: nó biến phép <b>nhân</b> hai số lớn thành phép <b>cộng</b> hai số nhỏ — ý tưởng cốt lõi của lôgarit.</p><p><b>Câu hỏi mở của Viện:</b> tìm số mũ <i>x</i> sao cho <b>2ˣ = 10</b>. Không có số nguyên nào thỏa mãn… vậy <i>x</i> là số gì?</p><p>👉 Hãy quan sát bảng lũy thừa 2ˣ ở Trạm 2 để tự tìm ra cách "đặt tên" cho số mũ đó.</p>` },
      { id: 'doc2', x: 5.6, z: -3.4, label: 'Xem Khung chuẩn SGK', title: '📖 Khung chuẩn SGK — Mục 1: Khái niệm lôgarit',
        body: `<p><b>Định nghĩa:</b> Cho 0 &lt; a ≠ 1 và M &gt; 0. Số α thỏa mãn a<sup>α</sup> = M được gọi là <b>lôgarit cơ số a của M</b>, kí hiệu α = log<sub>a</sub>M.</p><p><b>4 tính chất:</b> log<sub>a</sub>1 = 0 • log<sub>a</sub>a = 1 • a<sup>log<sub>a</sub>M</sup> = M • log<sub>a</sub>a<sup>α</sup> = α.</p><p><b>Ví dụ:</b> log<sub>2</sub>8 = 3 vì 2³ = 8; log<sub>3</sub>(1/27) = −3 vì 3<sup>−3</sup> = 1/27.</p><p>⚠️ Không có lôgarit của số âm và số 0.</p>` },
      { id: 'place1', board: true, x: -10.5, z: 26.5, label: 'Đọc giới thiệu Lâu đài Merchiston', title: '🏰 Lâu đài Merchiston — Edinburgh', boardTitle: 'LÂU ĐÀI MERCHISTON', boardSub: 'Edinburgh • 1614', boardStation: 'Địa danh lịch sử • Nơi Napier làm việc',
        body: `<p><b>Lâu đài Merchiston</b> là tòa tháp cổ ở phía nam Edinburgh, Scotland — được xây dựng từ <b>thế kỷ 15</b> và là nhà của dòng họ Napier.</p><p><b>John Napier sinh năm 1550 tại đây</b> và dành phần lớn cuộc đời tại Merchiston để nghiên cứu toán học, thiên văn và chế tạo máy móc. Năm <b>1614</b>, ông công bố lôgarit trong cuốn <i>Mirifici Logarithmorum Canonis Descriptio</i>. Mùa hè <b>1615</b>, Henry Briggs từ London lên Merchiston thăm ông — mở đầu cho lôgarit thập phân.</p><p>Ngày nay, tòa tháp Merchiston nằm trong khuôn viên <b>Đại học Edinburgh Napier</b> — trường đại học mang tên ông.</p><p>📌 <i>Edinburgh năm 1614 là thủ đô Scotland; từ năm 1603, Scotland và Anh chung một vị vua (James VI của Scotland đồng thời là James I của Anh).</i></p>` },
      { id: 'bio1', board: true, x: -28.6, z: 16.5, label: 'Đọc tiểu sử John Napier', title: '🔭 John Napier (1550–1617) — Nhân vật có thật', boardTitle: 'JOHN NAPIER', boardSub: '1550 – 1617 • Nhân vật có thật', boardStation: 'Trạm 1 • Bàn Hồ Sơ 1614',
        body: `<p><b>John Napier</b> là nhà toán học người Scotland, sống tại lâu đài <b>Merchiston</b> gần Edinburgh.</p><p>Năm <b>1614</b>, ông xuất bản cuốn <i>Mirifici Logarithmorum Canonis Descriptio</i> ("Mô tả bảng lôgarit kỳ diệu") — công trình giới thiệu <b>lôgarit</b> với thế giới, biến phép nhân thành phép cộng và giúp các nhà thiên văn tính toán nhanh hơn rất nhiều.</p><p>Ông cũng phát minh <b>"xương Napier"</b> — bộ que hỗ trợ phép nhân, tiền thân của máy tính cơ học.</p><p>📌 <i>Lưu ý lịch sử: năm 1614 chưa có đài thiên văn ở Edinburgh (Đài Thiên văn Hoàng gia hình thành cuối thế kỷ 18 – thế kỷ 19) — Napier làm việc ngay tại Lâu đài Merchiston, chính là bối cảnh của game.</i></p>` },
      { id: 'bio2', board: true, x: -26.9, z: -19.1, label: 'Đọc tiểu sử Jost Bürgi', title: '🧪 Jost Bürgi (1552–1632) — Nhân vật có thật', boardTitle: 'JOST BÜRGI', boardSub: '1552 – 1632 • Nhân vật có thật', boardStation: 'Trạm 2 • Phòng Thí Nghiệm Số Mũ',
        body: `<p><b>Jost Bürgi</b> là thợ chế tạo đồng hồ và nhà toán học người Thụy Sĩ, làm việc tại triều đình Kassel (Đức) và Praha.</p><p>Độc lập với Napier, ông tự xây dựng <b>bảng lôgarit</b> của riêng mình (tính khoảng 1603–1611, xuất bản năm <b>1620</b> tại Praha) dựa trên cấp số nhân với công bội 1,0001 — một trong những bảng số chính xác nhất thời bấy giờ.</p><p>📌 <i>Lưu ý lịch sử: Bürgi làm việc ở Kassel/Praha chứ không ở Edinburgh — game mời ông tới Merchiston như một học giả khách mời (tình tiết hư cấu).</i></p>` },
      { id: 'bio3', board: true, x: -6, z: -32.4, label: 'Đọc tiểu sử Henry Briggs', title: '📐 Henry Briggs (1561–1630) — Nhân vật có thật', boardTitle: 'HENRY BRIGGS', boardSub: '1561 – 1630 • Nhân vật có thật', boardStation: 'Trạm 3 • Đài Hỗn Thiên Nghi',
        body: `<p><b>Henry Briggs</b> là nhà toán học người Anh, giảng dạy tại <b>Gresham College</b> (London), sau trở thành Giáo sư Savilian tại <b>Oxford</b> (1619).</p><p>Ông sang Edinburgh thăm Napier vào năm <b>1615 và 1616</b>, rồi đề xuất <b>lôgarit cơ số 10</b> (lôgarit thập phân) — dạng lôgarit quen thuộc trong SGK của em (log₁₀, viết gọn là log).</p><p>Năm <b>1624</b>, ông xuất bản <i>Arithmetica Logarithmica</i> với bảng lôgarit 14 chữ số thập phân — công trình chuẩn hóa lôgarit cho nhiều thế kỷ sau.</p><p>📌 <i>Lưu ý lịch sử: Briggs đến Edinburgh lần đầu năm 1615, nên hình ảnh ông ở Viện năm 1614 là chi tiết hư cấu của game.</i></p>` },
      { id: 'bio4', board: true, x: 26.9, z: -19.1, label: 'Đọc tiểu sử Adriaan Vlacq', title: '⚖️ Adriaan Vlacq (1600–1667) — Nhân vật có thật', boardTitle: 'ADRIAAN VLACQ', boardSub: '1600 – 1667 • Nhân vật có thật', boardStation: 'Trạm 4 • Giảng Đường Phân Hóa',
        body: `<p><b>Adriaan Vlacq</b> là nhà xuất bản và nhà toán học người Hà Lan (Gouda, sau này là Den Haag).</p><p>Năm <b>1628</b>, ông xuất bản <i>Arithmetica Logarithmica</i> — <b>hoàn thiện bảng lôgarit thập phân</b> của Briggs bằng cách tính thêm các số từ 20.000 đến 90.000, giúp bảng số trở nên đầy đủ và dùng được rộng rãi trong thiên văn, hàng hải.</p><p>📌 <i>Lưu ý lịch sử: Vlacq công bố bảng số năm 1628, sau mốc 1614 của game — ông xuất hiện ở đây như nhân vật tượng trưng cho khâu "luyện tập & hoàn thiện bảng số".</i></p>` },
      { id: 'bio5', board: true, x: 28.6, z: 16.5, label: 'Đọc tiểu sử William Oughtred', title: '🏛️ William Oughtred (1574–1660) — Nhân vật có thật', boardTitle: 'WILLIAM OUGHTRED', boardSub: '1574 – 1660 • Nhân vật có thật', boardStation: 'Trạm 5 • Hội Đồng Công Bố',
        body: `<p><b>William Oughtred</b> là nhà toán học người Anh, mục sư tại Albury (Surrey).</p><p>Ông là người phát minh <b>thước logarit (slide rule)</b> khoảng năm 1622 — dụng cụ tính toán dựa trên lôgarit được dùng suốt hơn 300 năm, cho đến khi máy tính điện tử ra đời. Ông cũng giới thiệu ký hiệu nhân "×" và các ký hiệu sin, cos trong cuốn <i>Clavis Mathematicae</i> (1631).</p><p>📌 <i>Lưu ý lịch sử: vai "Chủ tịch Hội Đồng" là hình thức hư cấu của game — năm 1614 chưa có hội đồng chuẩn hóa; việc chuẩn hóa diễn ra qua các ấn phẩm của Briggs (1624), Vlacq (1628)…</i></p>` },
      { id: 'doc3', x: 22.1, z: 9.5, label: 'Đọc Biên bản Hội đồng', title: '🏛️ Biên bản Hội đồng Công bố',
        body: `<p>Mỗi Phòng Lab cử đại diện trình bày <b>câu bẫy lôgarit</b> của nhóm trước Hội đồng; cả lớp phản biện Đúng/Sai kèm lí do.</p><p>Cuối tiết, mỗi học giả nộp <b>Vé rời</b> gồm 3 câu chốt. Hoàn thành vé rời sẽ nhận <b>Mã khóa Tiết 2</b> trong Phiếu Tiến Bộ cá nhân.</p><p>🏆 Danh hiệu tư duy tối đa: 7. Hãy kiểm tra lại mục tiêu [M][S][C] của mình trước khi rời Viện!</p>` }
    ];

    const MAIN_QUESTS = [
      { id: 'mq1', stationId: 1, title: 'Gặp John Napier nhận hồ sơ 1614', check: () => state.completedStations[1] },
      { id: 'mq2', stationId: 2, title: 'Gặp Jost Bürgi làm thí nghiệm bảng 2ˣ', check: () => state.completedStations[2] },
      { id: 'mq3', stationId: 3, title: 'Gặp GS. Henry Briggs chuẩn hóa Logarit', check: () => state.completedStations[3] },
      { id: 'mq4', stationId: 4, tab: 'focus', title: 'Gặp Adriaan Vlacq luyện tập Phân hóa', check: () => state.completedStations[4] },
      { id: 'mq5', stationId: 5, title: 'Gặp William Oughtred công bố Lab & Vé rời', check: () => state.completedStations[5] }
    ];

    const BADGES = [
      { id: 'observer', name: 'Người quan sát', desc: 'Phát hiện quy luật cộng chỉ số cơ số 2', icon: '🔭' },
      { id: 'hypothesizer', name: 'Người đặt giả thuyết', desc: 'Tự đề xuất ký hiệu hoặc ước lượng khoảng', icon: '💡' },
      { id: 'verifier', name: 'Người kiểm chứng', desc: 'Tuân thủ Dự đoán → Dạng mũ → Kiểm chứng', icon: '🧪' },
      { id: 'prover', name: 'Người chứng minh', desc: 'Giải thích cơ chế biến nhân thành cộng', icon: '📐' },
      { id: 'generalizer', name: 'Người khái quát', desc: 'Chuẩn hóa định nghĩa & điều kiện logarit', icon: '✨' },
      { id: 'corrector', name: 'Người sửa sai', desc: 'Hoàn thành thử thách phản biện Đúng/Sai', icon: '🛡️' },
      { id: 'communicator', name: 'Người truyền đạt', desc: 'Gửi thẻ giao tiếp liên văn hóa', icon: '🌍' },
      { id: 'researcher', name: 'Nhà nghiên cứu mở rộng', desc: 'Hoàn thành 6 thử thách mở rộng sau Tiết 1', icon: '🚀' }
    ];

    const FOCUS_TASKS = [
      {
        id: 'f1',
        exprHtml: mLog('4', '8'),
        expPlaceholder: 'Viết dạng mũ a^x = b',
        guessPlaceholder: 'Dự đoán x...',
        base: 4, val: 8, answer: '3/2', acceptedAns: ['1.5', '3/2', '1,5'],
        hints: ['Tầng 1: Viết dạng mũ tương đương của log₄8 = x.', 'Tầng 2: Đưa hai vế về cùng cơ số 2 rồi so sánh số mũ (làm ra vở).', 'Tầng 3: Ví dụ mẫu: log₈4 = x ⇔ 8ˣ = 4 ⇔ 2³ˣ = 2² ⇔ x = 2/3. Em làm tương tự ra vở.']
      },
      {
        id: 'f2',
        exprHtml: mLog('3', mFrac('1', '27')),
        expPlaceholder: 'Viết dạng mũ a^x = b',
        guessPlaceholder: 'Dự đoán x...',
        base: 3, val: 1/27, answer: '-3', acceptedAns: ['-3'],
        hints: ['Tầng 1: Viết dạng mũ tương đương của log₃(1/27) = x.', 'Tầng 2: Viết 1/27 thành lũy thừa cơ số 3 (nhớ 1/aⁿ = a⁻ⁿ).', 'Tầng 3: Ví dụ mẫu: log₅(1/25) = x ⇔ 5ˣ = 1/25 = 5⁻² ⇔ x = −2. Em làm tương tự ra vở.']
      },
      {
        id: 'f3',
        exprHtml: mLog('25', '5'),
        expPlaceholder: 'Viết dạng mũ a^x = b',
        guessPlaceholder: 'Dự đoán x...',
        base: 25, val: 5, answer: '1/2', acceptedAns: ['0.5', '1/2', '0,5'],
        hints: ['Tầng 1: Viết dạng mũ tương đương của log₂₅5 = x.', 'Tầng 2: 5 là căn bậc hai của 25 — viết 5 thành lũy thừa của 25.', 'Tầng 3: Ví dụ mẫu: log₁₆2 = x ⇔ 16ˣ = 2 ⇔ 2⁴ˣ = 2¹ ⇔ x = 1/4. Em làm tương tự ra vở.']
      }
    ];

    const state = {
      mode: 'login',
      cameraMode: 3,
      questTab: 'main',
      questPanelCollapsed: false,
      soundOn: true,
      lang: 'vi',
      stationDurations: { 1: 300, 2: 600, 3: 420, 4: 780, 5: 300 },
      stationTimers: { 1: 300, 2: 600, 3: 420, 4: 780, 5: 300 },
      stationTimedOut: {},
      mscAchieved: { m: false, s: false, c: false },
      mscShown: { m: false, s: false, c: false },
      s2Hints: { q1: 0, q2: 0, q3: 0 },
      s3CondHint: 0,
      s4PropSolved: false,
      s5CouldPlusDone: false,
      tvBoardOpen: false, tvAutoSlide: true, lastAutoTvPhase: '', classPlanMode: 'B', autoPauseEnabled: false, autoPausedCp1: false, autoPausedCp2: false, currentPauseCp: 0, cp1TargetSec: 14 * 60, cp2TargetSec: 32 * 60, mySignal: 'green', s2SliderX: -2,
      tvTrapReveal: false, tvMistakeReveal: false, showFrames: true,
      tvStdStep: 0,
      reminderDismissed: {},
      playerName: '',
      timerSeconds: 40 * 60,
      timerRunning: false,
      teacherPaused: false, roomCode: '', syncRole: null, syncConnected: false, remotePaused: false, peers: {}, extDone: {}, extHints: {}, extFb: {}, hintsEnabled: true, timerStartAt: null,
      teacherHintsEnabled: true,
      tvSlide: 'deck', tvDeckIdx: 0, tvDeckStep: 0, tvFullscreen: false,
      unlockedStations: { 1: true, 2: true, 3: true, 4: true, 5: true },
      completedStations: { 1: false, 2: false, 3: false, 4: false, 5: false },
      activeModalStation: null,
      activeInputEl: null,
      liveLabs: {},
      practiceTab: 'focus',
      badges: {},
      researchPoints: 0,
      wrongAttempts: 0,

      // ADAPTIVE DIFFERENTIATION STATE (only unlocked based on real performance!)
      adaptiveTier: 'locked', // 'locked' | 'support' | 'core' | 'advanced'
      manualOverrideAllTabs: false,

      myLab: null,
      season: 'winter',
      timePreset: 'auto',
      labMissions: {
        observer: { done: false, by: '', text: '' },
        challenger: { done: false, by: '', text: '' },
        verifier: { done: false, by: '', text: '' },
        scribe: { done: false, by: '', text: '' }
      },
      soloMode: false,
      labRules: ['Tự nghĩ 1 phút trước khi hỏi bạn', 'Không bấm máy trước khi chốt dạng mũ'],
      customLabRule: '',
      peerTraps: [
        { lab: 'Lab Edinburgh #1', stmt: 'log₁(5) = 5 vì 1⁵ = 5 — Đúng hay Sai?', answer: 'Sai', explain: 'Cơ số a phải khác 1 (a ≠ 1).', sample: true }
      ],
      myTrapSubmitted: false,
      studentSignals: [],
      selfEval: { m1: 'vung', m2: 'vung', m3: 'can_on', gapNote: '', whatLearned: '', whyUseful: '', howLearned: '' },
      availableLabs: [
        { id: 'lab_a', name: 'Lab Edinburgh #1', members: [{ name: 'Gia Huy', roleId: 'observer' }, { name: 'Thảo Vy', roleId: 'verifier' }] },
        { id: 'lab_b', name: 'Lab Briggs #2', members: [{ name: 'Đức Khôi', roleId: 'challenger' }] }
      ],
      chatLog: [
        { sender: 'John Napier', text: 'Chào mừng tới Lâu đài Merchiston, Edinburgh năm 1614!' }
      ],

      s1Done: false, s1Tries: 0, s1WallHit: false, s1aDone: false, s1bDone: false, s1GoalDone: false, s1GoalsPicked: [], s1CustomGoal: '', s2Pair1Done: false, s2LimitsDone: { q1: false, q2: false, q3: false },
      s3ProposedName: '', s3ProposedDone: false, s3PropDraft: '', s3ConvBase: 2, s3ConvExp: 3, s3CondDone: false, s3Tf: { t1: false, t2: false, t3: false },
      s4BasicSolved: {}, s4BasicHintLevel: {},
      s4FocusState: {
        f1: { expForm: '', guess: '', calcUnlocked: false, solved: false, hintLevel: 0 },
        f2: { expForm: '', guess: '', calcUnlocked: false, solved: false, hintLevel: 0 },
        f3: { expForm: '', guess: '', calcUnlocked: false, solved: false, hintLevel: 0 }
      },
      s4AdvEstDone: false, s4AdvProofText: '', s4AdvProofDone: false,
      s4DebateSolved: {}, s4InterculturalMsg: '', s4InterculturalDone: false,
      s5ExitSolved: false, s5Ex1: '', s5Ex2: '', s5Ex3: '', s5ExChecked: false, s5Mode: 'A', s5BStmt: '', s5BSol: '', s5PeerChecks: { cond: false, exp: false, lang: false },
      dcLog: [{ time: '00:00', text: 'Khởi tạo sổ nhật ký minh bạch Công dân số.' }]
    };

    function normalizeLabState() {
      if (state.myLab && Array.isArray(state.myLab.members)) {
        state.myLab.members = state.myLab.members.map(member => ({
          ...member,
          roleId: normalizeRoleId(member.roleId)
        }));
      }
      const next = {
        observer: { done: false, by: '', text: '' },
        challenger: { done: false, by: '', text: '' },
        verifier: { done: false, by: '', text: '' },
        scribe: { done: false, by: '', text: '' }
      };
      Object.entries(state.labMissions || {}).forEach(([roleId, mission]) => {
        const id = normalizeRoleId(roleId);
        if (mission && (!next[id].done || mission.done)) next[id] = { ...next[id], ...mission };
      });
      state.labMissions = next;
    }

    // =========================================================================
    // 3. WEB AUDIO SYNTHESIZER
    // =========================================================================
    let audioCtx = null;
    function playNote(freq, dur, type = 'triangle', gainVal = 0.05, delay = 0) {
      if (!state.soundOn) return;
      try {
        if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
        if (!audioCtx) return;
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
        osc.type = type; osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);
        gain.gain.setValueAtTime(0.001, audioCtx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(gainVal, audioCtx.currentTime + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + delay + dur);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + delay); osc.stop(audioCtx.currentTime + delay + dur + 0.02);
      } catch (e) {}
    }
    function sfxClick() { playNote(587.33, 0.08, 'sine', 0.04); }
    function sfxSuccess() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playNote(f, 0.2, 'triangle', 0.055, i * 0.07)); }
    function sfxBadge() { [587.33, 739.99, 880, 1174.66].forEach((f, i) => playNote(f, 0.26, 'sine', 0.065, i * 0.085)); }
    function sfxError() { playNote(233, 0.14, 'sawtooth', 0.035, 0); playNote(196, 0.2, 'sawtooth', 0.035, 0.1); }

    // =========================================================================
    // 4. CUSTOM GLSL SHADERS (INSPIRED BY IMG_2151 PLANETARY ATMOSPHERE & NEBULA!)
    // =========================================================================
    function createPlanetShaderMaterial() {
      return new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewPos;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vNormal;
          varying vec3 vViewPos;
          varying vec2 vUv;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            vec3 lightDir = normalize(vec3(0.65, 0.45, 0.6));
            float diff = max(dot(vNormal, lightDir), 0.08);
            vec2 uv = vec2(vUv.x + uTime * 0.018, vUv.y);
            float bands = sin(uv.y * 22.0 + noise(uv * 8.0) * 2.5) * 0.5 + 0.5;
            vec3 colA = vec3(0.14, 0.32, 0.58);
            vec3 colB = vec3(0.82, 0.46, 0.24);
            vec3 colC = vec3(0.95, 0.85, 0.65);
            vec3 base = mix(colA, mix(colB, colC, bands), smoothstep(0.2, 0.8, noise(uv * 5.0)));
            vec3 viewDir = normalize(vViewPos);
            float fresnel = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 2.8);
            vec3 rim = vec3(0.38, 0.78, 1.0) * fresnel * 1.15;
            gl_FragColor = vec4(base * diff + rim, 1.0);
          }
        `
      });
    }

    function createNebulaDomeShaderMaterial() {
      return new THREE.ShaderMaterial({
        side: THREE.BackSide,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uHorizon: { value: new THREE.Color(0x1a3354) },
          uMid: { value: new THREE.Color(0x0d1738) },
          uZenith: { value: new THREE.Color(0x040817) },
          uCloudCol: { value: new THREE.Color(0x3a425e) },
          uSunDir: { value: new THREE.Vector3(-0.38, 0.55, -0.75).normalize() },
          uSunColor: { value: new THREE.Color(0xf5e6b3) },
          uStarAlpha: { value: 1.0 }
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() { vWorldPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uHorizon;
          uniform vec3 uMid;
          uniform vec3 uZenith;
          uniform vec3 uCloudCol;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uStarAlpha;
          varying vec3 vWorldPos;
          float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise2(vec2 p) {
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x),
                       mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
          }
          float fbm(vec2 p) {
            float v = 0.0, a = 0.55;
            for (int i = 0; i < 2; i++) { v += a * noise2(p); p = p * 2.03 + vec2(19.7, 7.3); a *= 0.5; }
            return v;
          }
          void main() {
            vec3 d = normalize(vWorldPos);
            float h = clamp(d.y, 0.0, 1.0);
            vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.35, h));
            col = mix(col, uZenith, smoothstep(0.3, 0.95, h));
            float md = max(dot(d, normalize(uSunDir)), 0.0);
            col += uSunColor * (pow(md, 160.0) * 1.1 + pow(md, 14.0) * 0.22);
            vec2 cuv = d.xz / (0.35 + d.y) * 1.6;
            float warp = fbm(cuv * 1.4 + vec2(uTime * 0.008, 0.0));
            float clouds = fbm(cuv * 2.2 + warp * 1.8 + vec2(uTime * 0.014, uTime * 0.004));
            float cloudMask = smoothstep(0.50, 0.85, clouds) * smoothstep(0.02, 0.25, h);
            vec3 cCol = mix(uCloudCol * 0.65, uCloudCol + uSunColor * 0.25, pow(md, 3.0));
            col = mix(col, cCol, cloudMask * 0.55);
            if (uStarAlpha > 0.02) {
              float neb = fbm(d.xz * 3.2 + d.y * 1.7 + vec2(uTime * 0.004, 0.0));
              float nebMask = smoothstep(0.55, 0.92, neb) * smoothstep(0.08, 0.5, h);
              vec3 nebCol = mix(vec3(0.24, 0.11, 0.45), vec3(0.05, 0.38, 0.42), fbm(d.xz * 5.0 - vec2(uTime * 0.003, 0.0)));
              col += nebCol * nebMask * 0.55 * (1.0 - cloudMask) * uStarAlpha;
              float band = exp(-pow((d.x * 0.6 + d.z * 0.8 - 0.15) * 3.5, 2.0)) * smoothstep(0.05, 0.6, h);
              col += vec3(0.18, 0.25, 0.50) * band * 0.6 * (1.0 - cloudMask) * uStarAlpha;
              vec3 grid = floor(d * 140.0);
              float st = hash(grid);
              if (st > 0.992) {
                float tw = 0.65 + 0.35 * sin(uTime * 3.0 + st * 90.0);
                col += vec3(1.0, 0.96, 0.82) * tw * (1.0 - cloudMask * 0.85) * uStarAlpha;
              }
              vec3 grid2 = floor(d * 320.0 + 40.0);
              float st2 = hash(grid2);
              if (st2 > 0.996) {
                float tw2 = 0.5 + 0.5 * sin(uTime * 4.5 + st2 * 140.0);
                col += vec3(0.85, 0.92, 1.0) * tw2 * 0.7 * (1.0 - cloudMask * 0.85) * uStarAlpha;
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
    }
    // Animated star-chart glow overlay for the observatory floor (additive, subtle)
    function createFloorGlowMaterial() {
      return new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 c = vUv - 0.5;
            float r = length(c) * 2.0;
            float ang = atan(c.y, c.x);
            float rings = smoothstep(0.012, 0.0, abs(fract(r * 7.0 - uTime * 0.03) - 0.5) - 0.44);
            float spokes = smoothstep(0.02, 0.0, abs(fract(ang / 6.2831 * 24.0 + uTime * 0.004) - 0.5) - 0.46) * smoothstep(0.15, 0.5, r);
            float core = exp(-r * r * 5.0) * (0.55 + 0.15 * sin(uTime * 1.3));
            float edge = smoothstep(1.0, 0.86, r);
            float glow = (rings * 0.35 + spokes * 0.22 + core * 0.8) * edge;
            vec3 col = mix(vec3(0.20, 0.45, 0.85), vec3(0.98, 0.78, 0.35), core);
            gl_FragColor = vec4(col * glow, glow * 0.42);
          }
        `
      });
    }

    // Mini painterly post pass: render scene to a target, then a Kuwahara-style
    // oil-paint filter + gentle grade. Auto-disabled by an FPS watchdog on weak devices.
    function createPaintPass(renderer, isMobile) {
      const dbSize = renderer.getDrawingBufferSize(new THREE.Vector2());
      const scale = isMobile ? 0.6 : 1.0;
      const rt = new THREE.WebGLRenderTarget(Math.max(2, Math.floor(dbSize.x * scale)), Math.max(2, Math.floor(dbSize.y * scale)), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const quadScene = new THREE.Scene();
      const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const mat = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: { tDiffuse: { value: rt.texture }, uTexel: { value: new THREE.Vector2(1 / rt.width, 1 / rt.height) }, uRadius: { value: isMobile ? 3.0 : 4.0 }, uTime: { value: 0 } },
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform vec2 uTexel;
          uniform float uRadius;
          uniform float uTime;
          float phash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          varying vec2 vUv;
          vec3 kuwahara(vec2 uv) {
            vec3 best = vec3(0.0); float bestVar = 1e9;
            for (int q = 0; q < 4; q++) {
              vec2 dir = vec2(q == 0 || q == 3 ? 1.0 : -1.0, q < 2 ? 1.0 : -1.0);
              vec3 mean = vec3(0.0); vec3 meanSq = vec3(0.0); float n = 0.0;
              for (float i = 0.0; i <= 4.0; i++) {
                for (float j = 0.0; j <= 4.0; j++) {
                  vec2 off = vec2(i, j) * dir * uTexel * (uRadius / 4.0);
                  vec3 s = texture2D(tDiffuse, uv + off).rgb;
                  mean += s; meanSq += s * s; n += 1.0;
                }
              }
              mean /= n; meanSq /= n;
              vec3 var3 = abs(meanSq - mean * mean);
              float v = var3.r + var3.g + var3.b;
              if (v < bestVar) { bestVar = v; best = mean; }
            }
            return best;
          }
          void main() {
            vec3 orig = texture2D(tDiffuse, vUv).rgb;
            vec3 paint = kuwahara(vUv);
            vec3 col = mix(orig, paint, 0.82);
            float ink = clamp(length(orig - paint) * 2.4, 0.0, 0.4);
            col *= 1.0 - ink * 0.55; // painterly edge darkening
            col += (phash(vUv * vec2(1600.0, 900.0) + fract(uTime) * 13.7) - 0.5) * 0.05; // canvas grain
            float lum = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(vec3(lum), col, 1.12); // gentle saturation lift
            float vig = smoothstep(1.25, 0.45, length(vUv - 0.5) * 1.6);
            col *= mix(0.82, 1.0, vig);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      quadScene.add(quad);
      return { rt, quadScene, quadCam, mat, scale };
    }

    function createObservatoryFloorTex() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
      const ctx = c.getContext('2d');
      const bg = ctx.createRadialGradient(512, 470, 50, 512, 470, 512);
      bg.addColorStop(0, '#24344d'); bg.addColorStop(0.48, '#162238'); bg.addColorStop(1, '#0b1224');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 1024);

      ctx.strokeStyle = 'rgba(203, 213, 225, 0.07)'; ctx.lineWidth = 2;
      for (let i = 0; i <= 1024; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
      }
      ctx.save(); ctx.translate(512, 470);
      ctx.strokeStyle = 'rgba(217, 179, 108, 0.72)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 155, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 16; i++) {
        ctx.rotate(Math.PI / 8);
        ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -155); ctx.strokeStyle = 'rgba(217, 179, 108, 0.32)'; ctx.stroke();
      }
      ctx.restore();
      const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; return tex;
    }

    function createLibraryWallTex() {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
      const ctx = c.getContext('2d');

      // 1. 17th-century Scottish Merchiston ashlar stone masonry base
      const bg = ctx.createLinearGradient(0, 0, 0, 1024);
      bg.addColorStop(0, '#1c2434');
      bg.addColorStop(0.58, '#263042');
      bg.addColorStop(0.62, '#1b1410');
      bg.addColorStop(1, '#120d0a');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 2048, 1024);

      // Ashlar stone blocks with mortar lines & subtle weathered variation
      const rows = 14, rowH = 44;
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * 48;
        for (let x = -48; x < 2096; x += 96) {
          const shade = ((r * 37 + x * 13) % 19) - 9;
          const R = Math.max(18, Math.min(62, 36 + shade));
          const G = Math.max(24, Math.min(72, 46 + shade));
          const B = Math.max(36, Math.min(90, 62 + shade));
          ctx.fillStyle = `rgb(${R},${G},${B})`;
          ctx.fillRect(x + offset + 2, y + 2, 92, rowH - 4);
          // subtle stone highlight on top-left bevel
          ctx.fillStyle = 'rgba(226, 232, 240, 0.05)';
          ctx.fillRect(x + offset + 2, y + 2, 92, 4);
          // mortar shadow
          ctx.fillStyle = 'rgba(4, 7, 15, 0.45)';
          ctx.fillRect(x + offset, y, 96, 2);
          ctx.fillRect(x + offset, y, 2, rowH);
        }
      }

      // Upper carved stone cornice & crenellated frieze
      ctx.fillStyle = '#334155'; ctx.fillRect(0, 0, 2048, 36);
      ctx.fillStyle = '#d9b36c'; ctx.fillRect(0, 36, 2048, 6);
      ctx.fillStyle = '#0f172a';
      for (let x = 0; x < 2048; x += 64) { ctx.fillRect(x + 12, 8, 28, 18); }

      // 2. Lower Jacobean carved oak wainscoting & recessed antique bookshelves
      ctx.fillStyle = '#2d1b12'; ctx.fillRect(0, 620, 2048, 404);
      ctx.fillStyle = '#b48332'; ctx.fillRect(0, 616, 2048, 8);
      ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 614, 2048, 2);
      ctx.fillStyle = '#1a0f0a'; ctx.fillRect(0, 976, 2048, 48);

      const bookCols = ['#7f1d1d', '#1e3a8a', '#14532d', '#78350f', '#4c1d95', '#3f2e21', '#92400e', '#1f2937'];
      for (let i = 0; i < 4; i++) {
        const bayX = i * 512;

        // Carved oak pilasters & decorative shield crest between windows
        ctx.fillStyle = '#3b2416'; ctx.fillRect(bayX + 8, 636, 56, 330);
        ctx.strokeStyle = '#9a6b29'; ctx.lineWidth = 3; ctx.strokeRect(bayX + 14, 646, 44, 310);

        // Recessed bookshelf niche under each Gothic window
        const shX = bayX + 86, shW = 340, shY = 650, shH = 308;
        ctx.fillStyle = '#140c08'; ctx.fillRect(shX, shY, shW, shH);
        ctx.strokeStyle = '#6b4226'; ctx.lineWidth = 8; ctx.strokeRect(shX, shY, shW, shH);
        for (let shelf = 0; shelf < 3; shelf++) {
          const sy = shY + 12 + shelf * 98;
          ctx.fillStyle = '#4a2c18'; ctx.fillRect(shX + 4, sy + 80, shW - 8, 12);
          let bx = shX + 12;
          for (let b = 0; b < 18 && bx < shX + shW - 22; b++) {
            const bw = 11 + ((i * 7 + shelf * 5 + b * 3) % 10);
            const bh = 58 + ((i * 11 + shelf * 3 + b * 7) % 20);
            ctx.fillStyle = bookCols[(i + shelf * 3 + b) % bookCols.length];
            ctx.fillRect(bx, sy + 80 - bh, bw, bh);
            ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
            ctx.fillRect(bx + 2, sy + 80 - bh + 10, bw - 4, 3);
            ctx.fillRect(bx + 2, sy + 80 - 14, bw - 4, 2);
            bx += bw + 2;
          }
        }

        // 3. Detailed 17th-century Gothic pointed-arch stained-glass window with stone tracery
        const wx = bayX + 106, ww = 300, wyTop = 76, wySpring = 240, wyBot = 582;
        const wcx = wx + ww / 2;

        // Outer carved stone arch surround (voussoirs)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(wx - 18, wyBot + 10);
        ctx.lineTo(wx - 18, wySpring);
        ctx.quadraticCurveTo(wx - 18, wyTop - 16, wcx, wyTop - 24);
        ctx.quadraticCurveTo(wx + ww + 18, wyTop - 16, wx + ww + 18, wySpring);
        ctx.lineTo(wx + ww + 18, wyBot + 10);
        ctx.closePath();
        ctx.fillStyle = '#3b4a62'; ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4; ctx.stroke();

        // Inner Gothic pointed arch glass clipping region
        ctx.beginPath();
        ctx.moveTo(wx, wyBot);
        ctx.lineTo(wx, wySpring);
        ctx.quadraticCurveTo(wx, wyTop + 8, wcx, wyTop);
        ctx.quadraticCurveTo(wx + ww, wyTop + 8, wx + ww, wySpring);
        ctx.lineTo(wx + ww, wyBot);
        ctx.closePath();
        ctx.clip();

        // Deep moonlit night-sky stained glass gradient
        const wg = ctx.createLinearGradient(wcx, wyTop, wcx, wyBot);
        wg.addColorStop(0, '#07122a');
        wg.addColorStop(0.32, '#172e63');
        wg.addColorStop(0.68, '#1e3a78');
        wg.addColorStop(1, '#2d234a');
        ctx.fillStyle = wg; ctx.fillRect(wx, wyTop, ww, wyBot - wyTop);

        // Warm amber & sapphire stained-glass glow medallions
        const rg = ctx.createRadialGradient(wcx, wyTop + 92, 6, wcx, wyTop + 92, 72);
        rg.addColorStop(0, 'rgba(253, 224, 130, 0.72)');
        rg.addColorStop(0.45, 'rgba(245, 158, 11, 0.30)');
        rg.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
        ctx.fillStyle = rg; ctx.fillRect(wx, wyTop, ww, 200);

        // Twinkling stars seen through the castle glass
        ctx.fillStyle = 'rgba(254, 249, 195, 0.85)';
        for (let s = 0; s < 16; s++) {
          const sx = wx + 18 + ((i * 53 + s * 67) % (ww - 36));
          const sy = wyTop + 36 + ((i * 31 + s * 89) % (wyBot - wyTop - 70));
          ctx.beginPath(); ctx.arc(sx, sy, (s % 3 === 0) ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
        }

        // Diamond leaded-glass lattice (authentic Scottish castle glazing)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'; ctx.lineWidth = 2;
        for (let d = -wyBot; d < ww + wyBot; d += 34) {
          ctx.beginPath(); ctx.moveTo(wx + d, wyTop); ctx.lineTo(wx + d + 240, wyBot); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(wx + d, wyTop); ctx.lineTo(wx + d - 240, wyBot); ctx.stroke();
        }

        // Gothic stone mullions (2 vertical bars) & transoms (2 horizontal bars)
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.33, wySpring - 24); ctx.lineTo(wx + ww * 0.33, wyBot);
        ctx.moveTo(wx + ww * 0.67, wySpring - 24); ctx.lineTo(wx + ww * 0.67, wyBot);
        ctx.moveTo(wx, wySpring + 18); ctx.lineTo(wx + ww, wySpring + 18);
        ctx.moveTo(wx, wySpring + 178); ctx.lineTo(wx + ww, wySpring + 178);
        ctx.stroke();

        // Gold-leaf highlight on mullions
        ctx.strokeStyle = '#d9b36c'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.33, wySpring - 24); ctx.lineTo(wx + ww * 0.33, wyBot);
        ctx.moveTo(wx + ww * 0.67, wySpring - 24); ctx.lineTo(wx + ww * 0.67, wyBot);
        ctx.moveTo(wx, wySpring + 18); ctx.lineTo(wx + ww, wySpring + 18);
        ctx.moveTo(wx, wySpring + 178); ctx.lineTo(wx + ww, wySpring + 178);
        ctx.stroke();

        // Gothic Rose Tracery wheel at arch apex
        const rcy = wyTop + 92;
        ctx.strokeStyle = '#d9b36c'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(wcx, rcy, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(wcx, rcy, 16, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(wcx + Math.cos(ang) * 16, rcy + Math.sin(ang) * 16);
          ctx.lineTo(wcx + Math.cos(ang) * 44, rcy + Math.sin(ang) * 44);
          ctx.stroke();
        }
        ctx.restore();

        // Brass frame outline & carved stone windowsill
        ctx.strokeStyle = '#d9b36c'; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(wx, wyBot); ctx.lineTo(wx, wySpring);
        ctx.quadraticCurveTo(wx, wyTop + 8, wcx, wyTop);
        ctx.quadraticCurveTo(wx + ww, wyTop + 8, wx + ww, wySpring);
        ctx.lineTo(wx + ww, wyBot); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#475569'; ctx.fillRect(wx - 24, wyBot, ww + 48, 18);
        ctx.fillStyle = '#d9b36c'; ctx.fillRect(wx - 24, wyBot, ww + 48, 3);

        // Heraldic crimson & gold banner between windows
        const bnX = bayX + 18;
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(bnX, 180); ctx.lineTo(bnX + 46, 180); ctx.lineTo(bnX + 46, 360);
        ctx.lineTo(bnX + 23, 392); ctx.lineTo(bnX, 360); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#d9b36c'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(bnX + 23, 268, 12, 0, Math.PI * 2); ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 1);
      tex.anisotropy = 4;
      return tex;
    }

    function getLiveSlideSummary() {
      const s = state.tvSlide || 'deck';
      const idx = state.tvDeckIdx || 0;
      const step = state.tvDeckStep || 0;
      if (s === 'deck') {
        const DECK_LIVE = [
          { tag: 'SLIDE 1/14 • ĐẶT VẤN ĐỀ', main: '32 × 16 = ?', sub: step >= 1 ? '32 × 16 = 2⁵ × 2⁴ = 2⁹ = 512' : 'Tính nhanh chỉ bằng phép CỘNG dùng bảng 2ⁿ', note: 'Lâu đài Merchiston 1614 • Toán 11 KNTT' },
          { tag: 'SLIDE 2/14 • THỬ THÁCH MỞ ĐẦU', main: '2ˣ = 10  ⇒  x = ?', sub: step >= 2 ? 'Quy ước: x = log₂(10)  (vì 2³ < 10 < 2⁴)' : (step === 1 ? 'A. x=3   |   B. 3 < x < 4   |   C. x=4   |   D. x=5' : 'Hãy dự đoán giá trị của x!'), note: 'Muốn tính logₐb, tìm xem a mũ mấy bằng b' },
          { tag: 'SLIDE 3/14 • TÊN BÀI HỌC', main: 'BÀI 19: LÔGARIT (Tiết 1)', sub: 'Khái niệm Lôgarit • 2ˣ = 10 ⇒ x = log₂10', note: 'Ghi Tên bài & Mục I vào vở giấy' },
          { tag: 'SLIDE 4/14 • MỤC TIÊU WALT/WILF', main: 'MỤC TIÊU 3 MỨC', sub: '🌶️ Must: ĐN & ĐKXĐ  •  🌶️🌶️ Should: Tính  •  🌶️🌶️🌶️ Could: Bẫy', note: '5 Từ khóa: Cơ số • Số mũ • Lũy thừa • ĐKXĐ • Lôgarit' },
          { tag: 'SLIDE 5/14 • ĐO NHANH 2 PHÚT', main: 'log₂16 = ?  •  log₃(1/27) = ?  •  log₁5?', sub: 'Tự làm nháp trong 2 phút (không bấm máy)', note: 'Chuẩn bị phân luồng 3 lộ trình' },
          { tag: 'SLIDE 6/14 • ĐÁP ÁN & CHỌN NHÓM', main: '4   •   −3   •   Không tồn tại', sub: 'Đúng 3/3 → Nhóm 2  |  1–2/3 → Nhóm 1  |  Nghe giảng → Nhóm 3', note: 'Chọn trung thực theo năng lực thật' },
          { tag: 'SLIDE 7/14 • NHIỆM VỤ 3 NHÓM', main: 'NHÓM 1 (GAME) • NHÓM 2 (PHIẾU) • NHÓM 3 (THẦY)', sub: 'Nhóm 1: Vượt Trạm 4 & chép ĐN, 4 TC, 3 VD vào vở', note: 'Hoàn thành sản phẩm trước phút 32' },
          { tag: 'SLIDE 8/14 • 4 QUY ĐỊNH VÀNG', main: 'TỰ CHỦ • YÊN TĨNH • ĐỔI NHÓM 1 CHIỀU', sub: 'Bí thật sự mới xách vở sang hẳn Nhóm 3 nghe Thầy', note: 'Không chạy qua chạy lại giữa các nhóm' },
          { tag: 'SLIDE 9/14 • II.1 ĐỊNH NGHĨA & ĐKXĐ', main: 'α = logₐb  ⇔  aᵅ = b', sub: 'Điều kiện: 0 < a ≠ 1  và  b > 0', note: 'Không có lôgarit của số âm và số 0!' },
          { tag: 'SLIDE 10/14 • II.2 4 TÍNH CHẤT', main: 'logₐ1 = 0  •  logₐa = 1', sub: 'a^(logₐb) = b   •   logₐ(aᵅ) = α', note: 'Suy thẳng từ a⁰ = 1, a¹ = a — không học vẹt!' },
          { tag: 'SLIDE 11/14 • II.3 VÍ DỤ & BẪY', main: 'log₂8 = 3  •  log₃(1/27) = −3  •  log₄2 = 1/2', sub: 'Tránh bẫy: log₁5, log₂(−4), log₃0 đều vô nghĩa!', note: 'Dừng 20 giây kiểm tra dấu số mũ âm' },
          { tag: 'SLIDE 12/14 • III. LUYỆN TẬP NHÓM 3', main: '6 BÀI CƠ BẢN (22–32 PHÚT)', sub: 'log₂32  •  log₅(1/25)  •  log₉3  •  log₇1 + log₇7  •  3^(log₃5)  •  log₁₀(0,01)', note: step >= 1 ? 'Đáp án: 5  •  −2  •  1/2  •  1  •  5  •  −2' : 'Viết đủ bước aˣ = b vào vở giấy' },
          { tag: 'SLIDE 13/14 • IV. VÉ RỜI HỘI TỤ', main: 'A. log₅125   •   B. log₂(1/8) và log₄2   •   C. log₃(−9)?', sub: step >= 1 ? 'Đáp án: A. 3  •  B. −3 và 1/2  •  C. Không có nghĩa (3ˣ > 0)' : 'Phút 32: Cả 3 nhóm làm chung 3 câu trong 3 phút', note: 'Hội tụ về chung một chuẩn đầu ra' },
          { tag: 'SLIDE 14/14 • SƠ KẾT & BTVN', main: 'α = logₐb ⇔ aᵅ = b (0 < a ≠ 1, b > 0)', sub: 'BTVN: Must 6.9a,b  •  Should 6.9c,d  •  Could: Đọc Mục 2', note: 'Cảm ơn cả lớp đã học tập chủ động!' }
        ];
        return DECK_LIVE[idx] || DECK_LIVE[0];
      }
      if (s === 'intro') return { tag: 'SLIDE TV • I. ĐẶT VẤN ĐỀ', main: '2ˣ = 10  ⇒  x = ?', sub: 'Tính nhanh 32 × 16 bằng bảng 2ⁿ', note: 'Lâu đài Merchiston 1614 • Toán 11 KNTT' };
      if (s === 'standard') return { tag: 'SLIDE TV • II. KIẾN TẠO & CHỐT', main: 'α = logₐb  ⇔  aᵅ = b', sub: 'Điều kiện xác định: 0 < a ≠ 1,  b > 0', note: 'Muốn tính logₐb, tìm xem a mũ mấy bằng b' };
      if (s === 'traps') return { tag: 'SLIDE TV • IV. PHẢN BIỆN & SƠ KẾT', main: 'PHẢN BIỆN CÂU BẪY & CHẤM CHÉO', sub: 'Kiểm tra ĐKXĐ 0 < a ≠ 1, b > 0 & bước aˣ = b', note: 'Mã khóa Tiết 2: BRIGGS-1617-LOG10' };
      return { tag: 'MÀN HÌNH TRỰC TIẾP • MERCHISTON 1614', main: 'logₐ b = x   ⇔   aˣ = b', sub: 'Điều kiện xác định:   a > 0,  a ≠ 1,  b > 0', note: 'Đang theo dõi tiến độ toàn cảnh 3D' };
    }

    // Vẽ 1 dòng chữ vừa khít bề ngang bảng (tự thu nhỏ nếu dài)
    function fitBoardText(ctx, text, y, size, weight, family, maxW) {
      let s = size;
      do { ctx.font = `${weight} ${s}px ${family}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 16);
      ctx.fillText(text, 512, y);
    }
    function updateAcademyBoardTex() {
      const c = world.academyBoardCanvas;
      const ctx = world.academyBoardCtx;
      const tex = world.academyBoardTex;
      if (!c || !ctx || !tex) return;
      const info = getLiveSlideSummary();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 1024, 512);
      ctx.strokeStyle = '#d9b36c'; ctx.lineWidth = 12; ctx.strokeRect(8, 8, 1008, 496);
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(16, 16, 992, 78);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef3c7'; fitBoardText(ctx, info.tag, 65, 30, 'bold', 'Inter, sans-serif', 950);
      ctx.fillStyle = '#fbbf24'; fitBoardText(ctx, info.main, 232, 72, 'bold', 'Georgia, serif', 940);
      ctx.fillStyle = '#38bdf8'; fitBoardText(ctx, info.sub, 336, 34, 'bold', 'Inter, sans-serif', 950);
      ctx.fillStyle = '#a7f3d0'; fitBoardText(ctx, info.note, 434, 27, '600', 'Inter, sans-serif', 950);
      tex.needsUpdate = true;
    }

    function createAcademyBoardTex() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
      const ctx = c.getContext('2d');
      const tex = new THREE.CanvasTexture(c);
      world.academyBoardCanvas = c;
      world.academyBoardCtx = ctx;
      world.academyBoardTex = tex;
      updateAcademyBoardTex();
      return tex;
    }

    // =========================================================================
    // 5. THREE.JS 3D ROYAL OBSERVATORY SCENE
    // =========================================================================
    const world = {
      threeActive: false,
      scene: null, camera: null, renderer: null,
      playerMesh: null, npcMeshes: {}, npcBeacons: {}, labPeerMeshes: {}, liveLabPos: {},
      planetMat: null, domeMat: null, saturnGroup: null, orreryRings: [], pathLine: null,
      avatarPos: { x: 0, z: 24 }, avatarYaw: Math.PI,
      targetPos: null, targetStationId: null, targetPracticeTab: null,
      nearStation: null,
      keys: {}, joyVec: { x: 0, y: 0 },
      camYaw: 0, camPitch: 0.44, camDist: 17, fpYaw: Math.PI, fpPitch: 0,
      dragging: false, lastPointer: { x: 0, y: 0 },
      time: 0, rafId: null
    };

    // High-resolution Anime/Manga Chibi Face Texture generator
    const chibiFaceCache = {};
    function createChibiFaceTex(eyeHex, beardColor, isElder) {
      const key = `${eyeHex}_${beardColor || 'none'}_${isElder ? 1 : 0}`;
      if (chibiFaceCache[key]) return chibiFaceCache[key];
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#ffe5cc'; g.fillRect(0, 0, 512, 256);
      const drawBlush = (cx, cy) => {
        const rg = g.createRadialGradient(cx, cy, 2, cx, cy, 24);
        rg.addColorStop(0, 'rgba(251, 113, 133, 0.45)');
        rg.addColorStop(1, 'rgba(251, 113, 133, 0)');
        g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.fill();
      };
      drawBlush(204, 154); drawBlush(308, 154);

      const drawEye = (cx, cy) => {
        g.fillStyle = '#ffffff';
        g.beginPath(); g.ellipse(cx, cy, 20, 23, 0, 0, Math.PI * 2); g.fill();
        const ig = g.createLinearGradient(cx, cy - 18, cx, cy + 18);
        ig.addColorStop(0, '#0f172a');
        ig.addColorStop(0.55, eyeHex);
        ig.addColorStop(1, '#bae6fd');
        g.fillStyle = ig;
        g.beginPath(); g.ellipse(cx, cy + 2, 15, 19, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#090d16';
        g.beginPath(); g.ellipse(cx, cy + 1, 7, 9, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#1e1b2e'; g.lineWidth = 5.5; g.lineCap = 'round';
        g.beginPath(); g.arc(cx, cy + 4, 21, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(cx - 6, cy - 8, 5.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 6, cy + 8, 2.8, 0, Math.PI * 2); g.fill();
      };
      drawEye(222, 128); drawEye(290, 128);

      g.strokeStyle = beardColor || '#3b2416'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(204, 96); g.quadraticCurveTo(222, 90, 238, 96); g.stroke();
      g.beginPath(); g.moveTo(274, 96); g.quadraticCurveTo(290, 90, 308, 96); g.stroke();

      g.fillStyle = '#e5a989';
      g.beginPath(); g.arc(256, 146, 2.5, 0, Math.PI * 2); g.fill();
      if (isElder && beardColor) {
        g.fillStyle = beardColor;
        g.beginPath();
        g.moveTo(256, 154); g.quadraticCurveTo(234, 150, 224, 162); g.quadraticCurveTo(240, 166, 256, 160);
        g.quadraticCurveTo(272, 166, 288, 162); g.quadraticCurveTo(278, 150, 256, 154);
        g.fill();
      }
      g.strokeStyle = '#9a3412'; g.lineWidth = 3.5; g.lineCap = 'round';
      g.beginPath(); g.arc(256, 158, 11, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();

      const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
      chibiFaceCache[key] = tex;
      return tex;
    }

    function createScholarAvatar(robeHex, isPlayer = false, scholarId = null) {
      const g = new THREE.Group();
      const bodyWrap = new THREE.Group();
      g.add(bodyWrap);

      const profiles = {
        npc1: { eye: '#b45309', hair: 0xe2e8f0, beard: '#e2e8f0', elder: true },
        npc2: { eye: '#0284c7', hair: 0x94a3b8, beard: '#94a3b8', elder: true },
        npc3: { eye: '#6d28d9', hair: 0x5c3a21, beard: '#5c3a21', elder: true },
        npc4: { eye: '#059669', hair: 0x451a03, beard: '#451a03', elder: false },
        npc5: { eye: '#d97706', hair: 0xcbd5e1, beard: '#cbd5e1', elder: true }
      };
      const prof = scholarId ? profiles[scholarId] : {
        eye: isPlayer ? '#0284c7' : robeHex,
        hair: isPlayer ? 0x1e293b : 0x3b2416,
        beard: null,
        elder: false
      };

      const skinMat = new THREE.MeshStandardMaterial({ color: 0xffe5cc, roughness: 0.55 });
      const robeMat = new THREE.MeshStandardMaterial({ color: robeHex, roughness: 0.45 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.72, roughness: 0.25 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
      const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.6 });
      const hairMat = new THREE.MeshStandardMaterial({ color: prof.hair, roughness: 0.55 });

      const legL = new THREE.Group(); legL.position.set(-0.17, 0.44, 0);
      const shinL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.34, 10), bootMat); shinL.position.y = -0.17;
      const shoeL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bootMat); shoeL.scale.set(1, 0.68, 1.35); shoeL.position.set(0, -0.35, 0.05);
      legL.add(shinL, shoeL);

      const legR = new THREE.Group(); legR.position.set(0.17, 0.44, 0);
      const shinR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.34, 10), bootMat); shinR.position.y = -0.17;
      const shoeR = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bootMat); shoeR.scale.set(1, 0.68, 1.35); shoeR.position.set(0, -0.35, 0.05);
      legR.add(shinR, shoeR);

      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.52, 0.88, 16), robeMat); coat.position.y = 0.84;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.035, 8, 20), goldMat); trim.rotation.x = Math.PI / 2; trim.position.y = 0.42;
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.10, 16), bootMat); belt.position.y = 0.88;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), goldMat); buckle.position.set(0, 0.88, 0.35);
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.28, 16), new THREE.MeshStandardMaterial({ color: robeHex, roughness: 0.38 })); cape.position.y = 1.18;

      const armL = new THREE.Group(); armL.position.set(-0.36, 1.18, 0);
      const slvL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.42, 10), robeMat); slvL.position.y = -0.20;
      const handL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skinMat); handL.position.y = -0.44;
      armL.add(slvL, handL);

      const armR = new THREE.Group(); armR.position.set(0.36, 1.18, 0);
      const slvR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.42, 10), robeMat); slvR.position.y = -0.20;
      const handR = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skinMat); handR.position.y = -0.44;
      armR.add(slvR, handR);

      const faceTex = createChibiFaceTex(prof.eye, prof.beard, prof.elder);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 14, 10),
        new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.48 })
      );
      head.position.y = 1.76;
      head.rotation.y = -Math.PI / 2;

      const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.485, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
      hairBack.position.set(0, 1.79, -0.02);
      const bangL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), hairMat); bangL.rotation.set(0.35, 0, -0.3); bangL.position.set(-0.22, 2.02, 0.36);
      const bangC = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 8), hairMat); bangC.rotation.set(0.42, 0, 0); bangC.position.set(0, 2.06, 0.39);
      const bangR = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), hairMat); bangR.rotation.set(0.35, 0, 0.3); bangR.position.set(0.22, 2.02, 0.36);
      const sideL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.42, 8), hairMat); sideL.position.set(-0.42, 1.66, 0.14);
      const sideR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.42, 8), hairMat); sideR.position.set(0.42, 1.66, 0.14);

      bodyWrap.add(legL, legR, coat, trim, belt, buckle, cape, armL, armR, head, hairBack, bangL, bangC, bangR, sideL, sideR);

      if (scholarId) {
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
        if (scholarId === 'npc1') {
          const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.085, 10, 20), whiteMat); ruff.rotation.x = Math.PI / 2; ruff.position.y = 1.33;
          const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 10), hairMat); beard.rotation.x = Math.PI; beard.position.set(0, 1.28, 0.34);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.18, 16), darkMat); cap.position.y = 2.22;
          const rods = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.08), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })); rods.position.set(0, -0.42, 0.16); armR.add(rods);
          bodyWrap.add(ruff, beard, cap);
        } else if (scholarId === 'npc2') {
          const collar = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.06, 8, 16), whiteMat); collar.rotation.x = Math.PI / 2; collar.position.y = 1.33;
          const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.42, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.7 })); beret.position.set(0.05, 2.22, 0); beret.rotation.z = -0.14;
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), goldMat); dial.rotation.x = Math.PI / 2; dial.position.set(0, -0.44, 0.16); armR.add(dial);
          bodyWrap.add(collar, beret);
        } else if (scholarId === 'npc3') {
          const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 10, 18), whiteMat); ruff.rotation.x = Math.PI / 2; ruff.position.y = 1.33;
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 4), darkMat); cap.position.y = 2.24; cap.rotation.y = Math.PI / 4;
          const tassel = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), goldMat); tassel.position.set(0.40, 2.16, 0.12);
          const book = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.38, 0.09), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 })); book.position.set(0, -0.42, 0.16); armR.add(book);
          bodyWrap.add(ruff, cap, tassel);
        } else if (scholarId === 'npc4') {
          const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.48, 0.14, 16), whiteMat); collar.position.y = 1.32;
          const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.05, 20), darkMat); brim.position.y = 2.18;
          const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.30, 16), darkMat); crown.position.y = 2.34;
          const folio = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.08), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })); folio.position.set(0, -0.42, 0.16); armR.add(folio);
          bodyWrap.add(collar, brim, crown);
        } else {
          const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), whiteMat); bandL.position.set(-0.08, 1.24, 0.36);
          const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), whiteMat); bandR.position.set(0.08, 1.24, 0.36);
          const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 10), hairMat); beard.rotation.x = Math.PI; beard.position.set(0, 1.30, 0.34);
          const skullcap = new THREE.Mesh(new THREE.SphereGeometry(0.49, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), darkMat); skullcap.position.y = 1.82;
          const rule = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.045, 8, 20), goldMat); rule.position.set(0, -0.44, 0.16); armR.add(rule);
          bodyWrap.add(bandL, bandR, beard, skullcap);
        }
      } else {
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.07, 10, 18), goldMat); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.33;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.07, 4), bootMat); cap.position.y = 2.24; cap.rotation.y = Math.PI / 4;
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), goldMat); pin.position.set(0.36, 2.16, 0.12);
        const nb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.06), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })); nb.position.set(0, -0.42, 0.14); armR.add(nb);
        bodyWrap.add(scarf, cap, pin);
      }

      if (isPlayer) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.60, 0.74, 28), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
        const arc = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.22, 24, 1, -Math.PI * 0.28, Math.PI * 0.56), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); arc.rotation.x = -Math.PI / 2; arc.rotation.z = -Math.PI / 2; arc.position.y = 0.04; g.add(arc);
      }
      g.userData = { legL, legR, armL, armR, bodyWrap };
      return g;
    }
    function initWorld() {
      const container = document.getElementById('world-container');
      const fallbackCanvas = document.getElementById('fallback-2d');
      if (typeof THREE !== 'undefined') {
        try {
          const isMobile = window.innerWidth < 768;
          const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.15 : 1.25));
          renderer.setSize(container.clientWidth, container.clientHeight);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.08;
          renderer.shadowMap.enabled = false;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
          renderer.domElement.id = 'three-canvas';
          renderer.domElement.style.display = 'block';
          container.insertBefore(renderer.domElement, fallbackCanvas);
          fallbackCanvas.style.display = 'none';

          const scene = new THREE.Scene();
          scene.background = new THREE.Color(0x070b17);
          scene.fog = new THREE.FogExp2(0x070d1b, 0.0056);

          const camera = new THREE.PerspectiveCamera(48, container.clientWidth / Math.max(1, container.clientHeight), 0.2, 300);
          world.hemiLight = new THREE.HemisphereLight(0x8bb8e8, 0x1e293b, 0.92); scene.add(world.hemiLight);
          const keyLight = new THREE.DirectionalLight(0xe0ecff, 1.15); keyLight.position.set(24, 46, 27); world.keyLight = keyLight; keyLight.castShadow = true; keyLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024); keyLight.shadow.camera.left = -42; keyLight.shadow.camera.right = 42; keyLight.shadow.camera.top = 42; keyLight.shadow.camera.bottom = -42; keyLight.shadow.camera.far = 130; keyLight.shadow.bias = -0.0006; scene.add(keyLight);

          const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a036, metalness: 0.75, roughness: 0.26 });
          const marbleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });
          const oakMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 });

          const floor = new THREE.Mesh(new THREE.CircleGeometry(41, 64), new THREE.MeshStandardMaterial({ map: createObservatoryFloorTex(), roughness: 0.68, metalness: 0.18 }));
          floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
          world.floorGlowMat = createFloorGlowMaterial();
          const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(40.5, 64), world.floorGlowMat);
          floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = 0.03; scene.add(floorGlow);
          // Shooting stars: thin glowing streaks that sweep the dome every few seconds
          world.shooters = [];
          for (let i = 0; i < 3; i++) {
            const sm = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.14), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
            sm.userData = { t: -Math.random() * 9 - i * 4, dur: 1.1, from: new THREE.Vector3(), to: new THREE.Vector3() };
            scene.add(sm); world.shooters.push(sm);
          }

          const wall = new THREE.Mesh(new THREE.CylinderGeometry(41, 41, 10.5, 48, 1, true), new THREE.MeshStandardMaterial({ map: createLibraryWallTex(), side: THREE.BackSide, roughness: 0.82 }));
          wall.position.y = 5.25; scene.add(wall);

          // CUSTOM GLSL PROCEDURAL NEBULA & TWINKLING STARFIELD DOME!
          world.domeMat = createNebulaDomeShaderMaterial();
          const dome = new THREE.Mesh(new THREE.SphereGeometry(41.5, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), world.domeMat);
          dome.position.y = 10.3; scene.add(dome);
          for (let i = 0; i < 8; i++) {
            const rib = new THREE.Mesh(new THREE.TorusGeometry(40.8, 0.22, 6, 48, Math.PI), brassMat);
            rib.position.y = 10.3; rib.rotation.y = (i / 8) * Math.PI; scene.add(rib);
          }

          // 3D Castle Architecture: 16 stone pilasters, upper brass gallery cornice, and flickering wall torches
          const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.12 });
          const corniceRing = new THREE.Mesh(new THREE.TorusGeometry(40.4, 0.34, 10, 64), brassMat);
          corniceRing.rotation.x = Math.PI / 2; corniceRing.position.y = 10.25; scene.add(corniceRing);
          const basePlinth = new THREE.Mesh(new THREE.TorusGeometry(40.5, 0.42, 8, 64), stoneMat);
          basePlinth.rotation.x = Math.PI / 2; basePlinth.position.y = 0.25; scene.add(basePlinth);
          const sconceGlowTex = (() => {
            const c = document.createElement('canvas'); c.width = c.height = 64;
            const g = c.getContext('2d');
            const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            gr.addColorStop(0, 'rgba(255,235,170,0.95)');
            gr.addColorStop(0.4, 'rgba(251,146,60,0.45)');
            gr.addColorStop(1, 'rgba(251,146,60,0)');
            g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
            return new THREE.CanvasTexture(c);
          })();
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const px = Math.cos(ang) * 40.1, pz = Math.sin(ang) * 40.1;
            const col = new THREE.Group();
            col.position.set(px, 0, pz);
            col.lookAt(0, 0, 0);
            const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.15, 10.2, 0.9), stoneMat);
            shaft.position.y = 5.1;
            const cap = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 1.3), brassMat);
            cap.position.y = 10.1;
            const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.8, 1.25), stoneMat);
            plinth.position.y = 0.4;
            // Medieval brass wall sconce & glowing torch flame
            const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 6), brassMat);
            bracket.rotation.x = Math.PI / 4; bracket.position.set(0, 4.7, 0.65);
            const cup = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 8), brassMat);
            cup.rotation.x = Math.PI; cup.position.set(0, 5.0, 0.95);
            const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: sconceGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            flame.scale.set(2.2, 2.2, 1); flame.position.set(0, 5.3, 0.95);
            col.add(shaft, cap, plinth, bracket, cup, flame);
            scene.add(col);
          }

          // GRAND CENTRAL ARMILLARY ORRERY WITH CUSTOM GLSL FRESNEL PLANET & RINGS!
          const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.4, 0.7, 20), marbleMat); dais.position.set(0, 0.35, -3.4); scene.add(dais);
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 2.2, 12), brassMat); ped.position.set(0, 1.8, -3.4); scene.add(ped);

          const orrery = new THREE.Group(); orrery.position.set(0, 5.4, -3.4); orrery.scale.setScalar(1.35);
          world.planetMat = createPlanetShaderMaterial();
          const planet = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 24), world.planetMat);
          const satRing = new THREE.Mesh(
            new THREE.RingGeometry(1.5, 2.25, 48),
            new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
          );
          satRing.rotation.x = Math.PI / 2.6; satRing.rotation.y = 0.25;
          const r1 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.08, 10, 48), brassMat);
          const r2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.07, 10, 40), brassMat); r2.rotation.x = Math.PI / 3;
          orrery.add(planet, satRing, r1, r2); scene.add(orrery);
          world.orreryRings = [r1, r2, planet];
          world.orbiters = [];
          [[0.17, 0x2dd4bf, 2.3, 0.85, 0.35], [0.24, 0xfb923c, 3.0, 0.55, -0.5], [0.13, 0xa78bfa, 3.7, 0.38, 0.9]].forEach(cfg => {
            const pivot = new THREE.Group(); pivot.rotation.x = cfg[4];
            const mp = new THREE.Mesh(new THREE.SphereGeometry(cfg[0], 18, 14), new THREE.MeshStandardMaterial({ color: cfg[1], roughness: 0.45, metalness: 0.15, emissive: cfg[1], emissiveIntensity: 0.25 }));
            mp.position.set(cfg[2], 0, 0); pivot.add(mp); orrery.add(pivot);
            world.orbiters.push({ pivot, speed: cfg[3] });
          });
          const moonPivot = new THREE.Group();
          const moonlet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }));
          moonlet.position.set(1.75, 0.25, 0); moonPivot.add(moonlet); orrery.add(moonPivot);
          world.orbiters.push({ pivot: moonPivot, speed: 1.6 });

          // Subtle volumetric light cone from dome onto Orrery
          const beam = new THREE.Mesh(
            new THREE.ConeGeometry(6.8, 20, 24, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
          );
          beam.position.set(0, 10.5, -3.4); scene.add(beam);

          const orreryLight = new THREE.PointLight(0xffb454, 2.5, 42); orreryLight.position.set(0, 5.8, -3.4); scene.add(orreryLight);

          // ===== PAINTERLY UPGRADE (01/12/2026): moon + halo, drifting stardust, warm station lanterns =====
          const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,244,200,0.85)'); gr.addColorStop(0.35, 'rgba(255,220,150,0.35)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
          const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
          world.shadowTex = shadowTex;
          const moon = new THREE.Mesh(new THREE.CircleGeometry(4.4, 40), new THREE.MeshBasicMaterial({ color: 0xfdf6d8, fog: false }));
          moon.position.set(-16, 23, -33); moon.lookAt(0, 4, 0); scene.add(moon); world.moonMesh = moon;
          const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false }));
          moonGlow.scale.set(24, 24, 1); moonGlow.position.copy(moon.position); scene.add(moonGlow);
          world.moonGlow = moonGlow;
          const dustCount = isMobile ? 200 : 420;
          const dustPos = new Float32Array(dustCount * 3);
          const dustCol = new Float32Array(dustCount * 3);
          const dustVel = new Float32Array(dustCount);
          const cGold = new THREE.Color(0xfde68a), cIce = new THREE.Color(0xe0f2fe);
          for (let i = 0; i < dustCount; i++) {
            const r = 2 + Math.random() * 36, a = Math.random() * Math.PI * 2;
            dustPos[i * 3] = Math.cos(a) * r;
            dustPos[i * 3 + 1] = 0.4 + Math.random() * 22;
            dustPos[i * 3 + 2] = Math.sin(a) * r - 2.0;
            const c = Math.random() < 0.6 ? cGold : cIce;
            dustCol[i * 3] = c.r; dustCol[i * 3 + 1] = c.g; dustCol[i * 3 + 2] = c.b;
            dustVel[i] = 0.45 + Math.random() * 0.75;
          }
          const dustGeo = new THREE.BufferGeometry();
          dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
          dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
          world.dustVel = dustVel;
          world.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ vertexColors: true, size: 0.28, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending }));
          scene.add(world.dust);
          const constellations = [
            [[-0.55,0.62,-0.55],[-0.42,0.72,-0.52],[-0.30,0.66,-0.60],[-0.18,0.74,-0.55],[-0.10,0.64,-0.62]],
            [[0.30,0.80,-0.45],[0.42,0.70,-0.50],[0.55,0.78,-0.42],[0.62,0.66,-0.48]],
            [[-0.65,0.45,0.45],[-0.50,0.55,0.50],[-0.38,0.47,0.58],[-0.28,0.58,0.52]],
            [[0.55,0.50,0.55],[0.45,0.62,0.48],[0.33,0.55,0.60],[0.25,0.66,0.52],[0.16,0.57,0.60]]
          ];
          const cPts = [], cLines = [];
          constellations.forEach(chain => {
            const vs = chain.map(p => new THREE.Vector3(p[0], p[1], p[2]).normalize().multiplyScalar(40.6));
            vs.forEach(v => cPts.push(v));
            for (let i = 0; i < vs.length - 1; i++) { cLines.push(vs[i], vs[i + 1]); }
          });
          const cLineGeo = new THREE.BufferGeometry().setFromPoints(cLines);
          world.constLines = new THREE.LineSegments(cLineGeo, new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(world.constLines);
          const cPtGeo = new THREE.BufferGeometry().setFromPoints(cPts);
          world.constPts = new THREE.Points(cPtGeo, new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.9, map: glowTex, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(world.constPts);
          world.lanterns = [];
          STATIONS.forEach((st, idx) => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.1, 8), brassMat);
            post.position.set(st.pos.x + 1.9, 1.05, st.pos.z + 1.2); scene.add(post);
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
            bulb.position.set(st.pos.x + 1.9, 2.25, st.pos.z + 1.2); scene.add(bulb);
            const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.8 }));
            halo.scale.set(2.6, 2.6, 1); halo.position.copy(bulb.position); scene.add(halo);
            const stLight = new THREE.PointLight(new THREE.Color(st.color), 1.55, 24); stLight.position.set(st.pos.x, 4.2, st.pos.z); scene.add(stLight);
            world.lanterns.push({ light: stLight, bulb, halo, phase: idx * 1.7 });
          });
          const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35); rimLight.position.set(-27, 34, -17); scene.add(rimLight);

          // Academy Projection Board & Framed Portraits
          const board = new THREE.Mesh(new THREE.PlaneGeometry(21, 9.8), new THREE.MeshBasicMaterial({ map: createAcademyBoardTex() }));
          board.position.set(0, 13.0, -34); scene.add(board);

          const loader = new THREE.TextureLoader();
          [{ src: ART.napier, x: -29, z: -2.5, ry: Math.PI / 2.2 }, { src: ART.briggs, x: 29, z: -2.5, ry: -Math.PI / 2.2 }].forEach(p => {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.6, 0.16), brassMat); frame.position.set(p.x, 5.4, p.z); frame.rotation.y = p.ry; scene.add(frame);
            const pic = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.1), new THREE.MeshBasicMaterial({ map: loader.load(p.src) }));
            pic.position.set(p.x + Math.sin(p.ry) * 0.12, 5.4, p.z + Math.cos(p.ry) * 0.12); pic.rotation.y = p.ry; scene.add(pic);
          });

          // Furnishings at surrounding stations
          const desk1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 1.6), oakMat); desk1.position.set(-22.1, 0.55, 9.5); scene.add(desk1);
          const scope1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 10), brassMat); scope1.position.set(-22.1, 2.1, 9.5); scope1.rotation.z = -Math.PI / 4; scene.add(scope1);
          const crysMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.2 });
          [0.8, 1.4, 2.2, 3.2, 4.4].forEach((h, i) => { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, h, 6), crysMat); col.position.set(-23.4 + i * 1.5, h / 2, -18); scene.add(col); });
          [0x38bdf8, 0xf59e0b, 0xa855f7].forEach((cHex, i) => {
            const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.9, 1.0, 8), oakMat); tb.position.set(18.5 + i * 2.4, 0.5, -18); scene.add(tb);
            const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: cHex })); gem.position.set(18.5 + i * 2.4, 1.5, -18); scene.add(gem);
          });
          const podium = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 1.4), oakMat); podium.position.set(22.1, 0.65, 9.5); scene.add(podium);
          // Readable document props: open books on desk / lectern / podium
          const pageMat = new THREE.MeshStandardMaterial({ color: 0xfdf6e0, roughness: 0.9 });
          const lectern = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1.0, 8), oakMat); lectern.position.set(5.6, 0.5, -3.4); scene.add(lectern);
          const makeBioTexture = (p) => {
            const c = document.createElement('canvas'); c.width = 768; c.height = 480;
            const g = c.getContext('2d');
            const stMatch = p.id && p.id.startsWith('bio') ? Number(p.id.slice(3)) : 0;
            const drawCard = (imgObj) => {
              g.fillStyle = '#3b2314'; g.fillRect(0, 0, 768, 480);
              g.fillStyle = '#f7ecd2'; g.fillRect(22, 22, 724, 436);
              g.strokeStyle = '#b45309'; g.lineWidth = 4; g.strokeRect(36, 36, 696, 408);
              if (stMatch && imgObj) {
                g.save();
                g.fillStyle = '#29170c'; g.fillRect(54, 62, 228, 300);
                g.strokeStyle = '#d9a036'; g.lineWidth = 6; g.strokeRect(54, 62, 228, 300);
                g.beginPath(); g.rect(60, 68, 216, 288); g.clip();
                const ir = imgObj.width / Math.max(1, imgObj.height), br = 216 / 288;
                let dw = 216, dh = 288, dx = 60, dy = 68;
                if (ir > br) { dw = 288 * ir; dx = 60 - (dw - 216) / 2; } else { dh = 216 / ir; dy = 68 - (dh - 288) / 2; }
                g.drawImage(imgObj, dx, dy, dw, dh);
                g.restore();
                g.fillStyle = '#7c2d12'; g.textAlign = 'center';
                g.font = 'bold 42px Georgia, serif'; g.fillText(p.boardTitle, 505, 148);
                g.font = '25px Georgia, serif'; g.fillStyle = '#92400e'; g.fillText(p.boardSub, 505, 206);
                g.font = '22px Georgia, serif'; g.fillStyle = '#57534e'; g.fillText(p.boardStation, 505, 268);
                g.font = 'italic 22px Georgia, serif'; g.fillStyle = '#78716c'; g.fillText('— Lại gần để đọc tiểu sử —', 505, 360);
              } else {
                g.fillStyle = '#7c2d12'; g.textAlign = 'center';
                g.font = 'bold 50px Georgia, serif'; g.fillText(p.boardTitle, 384, 150);
                g.font = '28px Georgia, serif'; g.fillStyle = '#92400e'; g.fillText(p.boardSub, 384, 215);
                g.font = '25px Georgia, serif'; g.fillStyle = '#57534e'; g.fillText(p.boardStation, 384, 285);
                g.font = 'italic 23px Georgia, serif'; g.fillStyle = '#78716c'; g.fillText('— Lại gần để đọc tiểu sử —', 384, 380);
              }
            };
            drawCard(null);
            const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
            if (stMatch) {
              const pt = getScholarPortrait(stMatch);
              const loadImg = (src, allowFallback) => {
                const im = new Image(); im.crossOrigin = 'anonymous';
                im.onload = () => { drawCard(im); tex.needsUpdate = true; };
                im.onerror = () => { if (allowFallback && pt.fallback && src !== pt.fallback) loadImg(pt.fallback, false); };
                im.src = src;
              };
              loadImg(pt.url, true);
            }
            return tex;
          };
          DOC_PROPS.forEach((p, i) => {
            if (p.board) {
              const board = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 5.6), new THREE.MeshStandardMaterial({ map: makeBioTexture(p), roughness: 0.85 }));
              board.position.set(p.x, 4.6, p.z); board.lookAt(0, 4.6, 0); scene.add(board);
              const frame = new THREE.Mesh(new THREE.BoxGeometry(8.1, 6.2, 0.25), new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.7 }));
              frame.position.set(p.x, 4.6, p.z); frame.lookAt(0, 4.6, 0); frame.translateZ(-0.16); scene.add(frame);
              const ringB = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 28), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
              ringB.rotation.x = -Math.PI / 2; ringB.position.set(p.x, 0.05, p.z); scene.add(ringB);
              const bBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
              bBeacon.position.set(p.x, 8.3, p.z); scene.add(bBeacon);
              const bGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
              bGlow.scale.set(1.9, 1.9, 1); bBeacon.add(bGlow);
              (world.docBeacons = world.docBeacons || []).push(bBeacon);
              return;
            }
            const by = i === 1 ? 1.08 : (i === 0 ? 1.18 : 1.38);
            const book = new THREE.Group(); book.position.set(p.x, by, p.z); book.rotation.y = i * 1.1; book.scale.setScalar(1.6);
            const pl1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.75), pageMat); pl1.rotation.z = 0.16; pl1.position.x = -0.27;
            const pl2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.75), pageMat); pl2.rotation.z = -0.16; pl2.position.x = 0.27;
            const cover = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.82), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 })); cover.position.y = -0.04;
            book.add(pl1, pl2, cover); scene.add(book);
            const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 28), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
            ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.05, p.z); scene.add(ring);
            const dBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
            dBeacon.position.set(p.x, by + 1.15, p.z); scene.add(dBeacon);
            const dGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
            dGlow.scale.set(1.9, 1.9, 1); dBeacon.add(dGlow);
            (world.docBeacons = world.docBeacons || []).push(dBeacon);
          });

          STATIONS.forEach(st => {
            const r = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.3, 40), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
            r.rotation.x = -Math.PI / 2; r.position.set(st.pos.x, 0.06, st.pos.z); scene.add(r);
          });

          world.playerMesh = createScholarAvatar('#1d4ed8', true);
          world.playerMesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
          world.playerMesh.position.set(world.avatarPos.x, 0, world.avatarPos.z); scene.add(world.playerMesh);
          world.avatarShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: world.shadowTex, transparent: true, depthWrite: false }));
          world.avatarShadow.rotation.x = -Math.PI / 2; world.avatarShadow.position.set(world.avatarPos.x, 0.03, world.avatarPos.z); scene.add(world.avatarShadow);
          STATIONS.forEach(st => {
            const npc = st.npc;
            const m = createScholarAvatar(npc.robe, false, npc.id);
            m.traverse(o => { if (o.isMesh) o.castShadow = true; });
            m.position.set(npc.x, 0, npc.z);
            m.rotation.y = npc.faceAngle;
            // Subtle pedestal ring under Quest-Giver NPC
            const nRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 24), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
            nRing.rotation.x = -Math.PI / 2; nRing.position.y = 0.05; m.add(nRing);
            // Floating 3D Quest Beacon crystal above head (shown when NPC has active quest)
            const beacon = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.24, 0),
              new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
            );
            beacon.position.set(0, 2.75, 0);
            m.add(beacon);
            const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: world.shadowTex, transparent: true, depthWrite: false }));
            blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; m.add(blob);
            scene.add(m);
            world.npcMeshes[st.id] = m;
            world.npcBeacons[st.id] = beacon;
          });

          const pGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0, 0.15, 0)]);
          world.pathLine = new THREE.Line(pGeo, new THREE.LineBasicMaterial({ color: 0xfbbf24 })); world.pathLine.visible = false; scene.add(world.pathLine);

          world.scene = scene; world.camera = camera; world.renderer = renderer; world.threeActive = true;
          world.paint = null; world.paintOn = false; world.paintSlowFrames = 0;

          const dom = renderer.domElement;
          const activePointers = new Map(); let pinchDist = 0;
          dom.addEventListener('pointerdown', (e) => { if (state.mode !== 'student' || state.activeModalStation || state.teacherPaused) return; activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (activePointers.size === 2) { const p = [...activePointers.values()]; pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); world.dragging = false; } else { world.dragging = true; world.lastPointer = { x: e.clientX, y: e.clientY }; } });
          window.addEventListener('pointermove', (e) => { if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (activePointers.size === 2) { const p = [...activePointers.values()]; const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); if (pinchDist > 0) world.camDist = Math.max(8, Math.min(34, world.camDist - (d - pinchDist) * 0.05)); pinchDist = d; return; } if (!world.dragging) return; const dx = e.clientX - world.lastPointer.x, dy = e.clientY - world.lastPointer.y; if (state.cameraMode === 1) { world.fpYaw -= dx * 0.0055; world.fpPitch = Math.max(-1.15, Math.min(1.48, world.fpPitch - dy * 0.0048)); } else { world.camYaw -= dx * 0.0065; world.camPitch = Math.max(-0.62, Math.min(1.22, world.camPitch + dy * 0.0048)); } world.lastPointer = { x: e.clientX, y: e.clientY }; });
          const endPointer = (e) => { activePointers.delete(e.pointerId); if (activePointers.size < 2) pinchDist = 0; if (activePointers.size === 0) world.dragging = false; };
          window.addEventListener('pointerup', endPointer); window.addEventListener('pointercancel', endPointer);
          dom.addEventListener('wheel', (e) => { if (state.mode !== 'student' || state.activeModalStation) return; world.camDist = Math.max(8, Math.min(34, world.camDist + e.deltaY * 0.015)); }, { passive: true });
        } catch (err) { world.threeActive = false; document.getElementById('fallback-2d').style.display = 'block'; }
      }
      buildNameplates(); startRenderLoop();
    }

    function getNpcQuestStatus(stId) {
      if (!state.unlockedStations[stId]) return 'locked';
      if (state.completedStations[stId]) {
        // Station 4 can still have unlocked adaptive side quests
        if (stId === 4 && (state.adaptiveTier === 'support' || state.adaptiveTier === 'advanced') && (!state.tfSolved || !state.interculturalSent)) return 'side';
        return 'done';
      }
      const nextMain = MAIN_QUESTS.find(q => !q.check());
      if (nextMain && nextMain.stationId === stId) return 'active';
      return 'locked';
    }

    function refreshNpcVisualStates() {
      STATIONS.forEach(st => {
        const status = getNpcQuestStatus(st.id);
        const beacon = world.npcBeacons[st.id];
        if (beacon) {
          beacon.visible = (status === 'active' || status === 'side');
          beacon.material.color.setHex(status === 'side' ? 0x38bdf8 : 0xfbbf24);
        }
        const tag = document.getElementById(`tag-npc-${st.id}`);
        if (!tag) return;
        const badgeEl = tag.querySelector('.npc-q-icon');
        if (status === 'active') {
          tag.className = 'avatar-tag npc-tag-btn px-2.5 py-1 rounded-xl bg-slate-900/92 border border-amber-400 shadow-lg text-center';
          if (badgeEl) badgeEl.innerHTML = '<span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow quest-bob">!</span>';
        } else if (status === 'side') {
          tag.className = 'avatar-tag npc-tag-btn px-2.5 py-1 rounded-xl bg-slate-900/92 border border-sky-400 shadow-lg text-center';
          if (badgeEl) badgeEl.innerHTML = '<span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-400 text-slate-950 font-black text-xs shadow quest-bob">?</span>';
        } else if (status === 'done') {
          tag.className = 'avatar-tag npc-tag-btn px-2 py-0.5 rounded-lg bg-slate-900/75 border border-emerald-500/50 text-center opacity-80';
          if (badgeEl) badgeEl.innerHTML = '<span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-slate-950 font-bold text-[10px]">✓</span>';
        } else {
          tag.className = 'avatar-tag npc-tag-btn px-2 py-0.5 rounded-lg bg-slate-900/60 border border-slate-700/60 text-center opacity-55';
          if (badgeEl) badgeEl.innerHTML = '<span class="text-[10px] text-slate-400">🔒</span>';
        }
      });
    }

    function buildNameplates() {
      document.getElementById('overlay-labels').innerHTML = `
        <div id="tag-player" class="avatar-tag px-2.5 py-0.5 rounded-md bg-slate-900/85 border border-sky-400/70 text-[11px] font-bold text-white"><span id="tag-player-name">${state.playerName}</span></div>
        ${STATIONS.map(st => {
          const pt = getScholarPortrait(st.id);
          return `
          <div id="tag-npc-${st.id}" data-npc-station="${st.id}" class="avatar-tag npc-tag-btn px-2 py-1 rounded-xl bg-slate-900/92 border border-amber-400/65 flex items-center gap-2 text-left">
            <img src="${pt.url}" onerror="this.onerror=null;this.src='${pt.fallback}'" class="w-8 h-8 rounded-full object-cover object-top border border-amber-300/80 shrink-0 bg-slate-800" alt="${st.npc.name}" />
            <div>
              <div class="npc-q-icon mb-0.5"></div>
              <div class="text-[11px] font-extrabold text-amber-200 leading-tight">${st.npc.name}</div>
              <div class="text-[9px] text-slate-300 leading-tight">Trạm ${st.id} • ${st.npc.taskShort}</div>
            </div>
          </div>`;
        }).join('')}
      `;
      document.querySelectorAll('[data-npc-station]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = Number(el.dataset.npcStation);
          startAutoPathToStation(sid);
        });
      });
      refreshNpcVisualStates();
    }

    function setCameraMode(m) {
      state.cameraMode = m;
      if (m === 1) { world.fpYaw = world.avatarYaw; world.fpPitch = 0; }
      const ch = document.getElementById('fp-crosshair');
      if (ch) ch.classList.toggle('hidden', m !== 1);
      document.querySelectorAll('.cam-mode-btn').forEach(btn => {
        const active = Number(btn.dataset.camMode) === m;
        btn.className = `cam-mode-btn px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${active ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`;
      });
      sfxClick(); showToast(`📷 Góc nhìn thứ ${m}`, 'info');
    }

    function startAutoPathToStation(stationId, practiceTab = null) {
      const st = STATIONS.find(s => s.id === stationId); if (!st) return;
      if (!state.unlockedStations[stationId]) { sfxError(); showToast(`Khu vực ${stationId} đang được giáo viên khóa!`, 'warn'); return; }
      const nextMain = MAIN_QUESTS.find(q => !q.check());
      if (nextMain && stationId > nextMain.stationId && !state.completedStations[stationId]) {
        const prevNpc = STATIONS[nextMain.stationId - 1].npc.name;
        const currNpc = STATIONS[stationId - 1].npc.name;
        sfxError();
        showToast(`💬 ${currNpc}: Hãy gặp ${prevNpc} (Trạm ${nextMain.stationId}) hoàn thành nhiệm vụ trước đã nhé!`, 'warn');
        return;
      }
      if (state.classPlanMode === 'A' && stationId >= 3 && !state.myLab && !state.soloMode) {
        sfxClick();
        showToast('🧪 GS. Henry Briggs: Hãy ghép Phòng Lab 3–4 bạn (hoặc chọn Tự học cá nhân) để so sánh ký hiệu và vào Trạm 3 nhé!', 'info');
        openLabModal();
        return;
      }
      sfxClick();
      world.targetPos = { x: st.npc.x, z: st.npc.z + (st.npc.z < 0 ? 1.8 : -1.8) };
      world.targetStationId = stationId; world.targetPracticeTab = practiceTab;
      document.getElementById('autopath-banner').classList.remove('hidden');
    }
    function cancelAutoPath() {
      world.targetPos = null; world.targetStationId = null; world.targetPracticeTab = null;
      document.getElementById('autopath-banner').classList.add('hidden');
      if (world.pathLine) world.pathLine.visible = false;
    }

    function resizeWorld() {
      const container = document.getElementById('world-container');
      const w = container.clientWidth, h = Math.max(1, container.clientHeight);
      if (world.threeActive && world.renderer && world.camera) { world.camera.aspect = w / h; world.camera.updateProjectionMatrix(); world.renderer.setSize(w, h); if (world.paint) { const dbs = world.renderer.getDrawingBufferSize(new THREE.Vector2()); world.paint.rt.setSize(Math.max(2, Math.floor(dbs.x * world.paint.scale)), Math.max(2, Math.floor(dbs.y * world.paint.scale))); world.paint.mat.uniforms.uTexel.value.set(1 / world.paint.rt.width, 1 / world.paint.rt.height); } }
    }
    window.addEventListener('resize', resizeWorld);

    function startRenderLoop() {
      if (world.rafId) cancelAnimationFrame(world.rafId);
      let lastTs = performance.now();
      function tick(now) {
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now; world.time += dt;
        updateSimulation(dt);
        if (world.threeActive) render3D(dt);
        updateLabels();
        world.rafId = requestAnimationFrame(tick);
      }
      world.rafId = requestAnimationFrame(tick);
    }

    function updateSimulation(dt) {
      STATIONS.forEach((st, idx) => {
        const m = world.npcMeshes[st.id]; if (!m) return;
        // Gentle breathing idle & turn toward player when nearby
        const dx = world.avatarPos.x - st.npc.x, dz = world.avatarPos.z - st.npc.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6.0) {
          const targetRot = Math.atan2(dx, dz);
          m.rotation.y += (targetRot - m.rotation.y) * Math.min(1, dt * 4);
        }
        const beacon = world.npcBeacons[st.id];
        if (beacon && beacon.visible) {
          beacon.rotation.y += dt * 2.2;
          beacon.position.y = 2.75 + Math.sin(world.time * 3.5 + idx) * 0.14;
        }
      });

      if (state.mode !== 'student' || state.activeModalStation || state.teacherPaused) return;
      const speed = 12.5; let f = 0, r = 0;
      if (world.keys['KeyW'] || world.keys['ArrowUp']) f += 1;
      if (world.keys['KeyS'] || world.keys['ArrowDown']) f -= 1;
      if (world.keys['KeyD'] || world.keys['ArrowRight']) r += 1;
      if (world.keys['KeyA'] || world.keys['ArrowLeft']) r -= 1;
      if (Math.hypot(world.joyVec.x, world.joyVec.y) > 0.12) { r += world.joyVec.x; f -= world.joyVec.y; }

      let moving = false;
      if (Math.abs(f) > 0.05 || Math.abs(r) > 0.05) {
        cancelAutoPath();
        const len = Math.max(1, Math.hypot(f, r)); const nf = f / len, nr = r / len;
        const yaw = state.cameraMode === 1 ? (world.fpYaw + Math.PI) : world.camYaw;
        const dx = -Math.sin(yaw) * nf + Math.cos(yaw) * nr, dz = -Math.cos(yaw) * nf - Math.sin(yaw) * nr;
        const nx = world.avatarPos.x + dx * speed * dt, nz = world.avatarPos.z + dz * speed * dt;
        if (Math.hypot(nx, nz) <= 36.5) { world.avatarPos.x = nx; world.avatarPos.z = nz; }
        world.avatarYaw = Math.atan2(dx, dz); moving = true;
      } else if (world.targetPos) {
        const vx = world.targetPos.x - world.avatarPos.x, vz = world.targetPos.z - world.avatarPos.z, dist = Math.hypot(vx, vz);
        if (dist < 0.65) {
          world.avatarPos.x = world.targetPos.x; world.avatarPos.z = world.targetPos.z;
          const sid = world.targetStationId, tab = world.targetPracticeTab;
          cancelAutoPath(); if (tab) state.practiceTab = tab; if (sid) openStationModal(sid);
        } else { world.avatarPos.x += (vx / dist) * speed * dt; world.avatarPos.z += (vz / dist) * speed * dt; world.avatarYaw = Math.atan2(vx, vz); moving = true; }
      }

      // Keep the avatar off the central dais (orrery pedestal)
      {
        const ddx = world.avatarPos.x - 0, ddz = world.avatarPos.z - (-3.4);
        const dd = Math.hypot(ddx, ddz);
        if (dd < 5.9) { const ux = dd > 0.001 ? ddx / dd : 1, uz = dd > 0.001 ? ddz / dd : 0; world.avatarPos.x = ux * 5.9; world.avatarPos.z = -3.4 + uz * 5.9; }
      }

      if (world.playerMesh) {
        world.playerMesh.visible = (state.cameraMode !== 1);
        world.playerMesh.position.x = world.avatarPos.x; world.playerMesh.position.z = world.avatarPos.z; world.playerMesh.rotation.y = world.avatarYaw;
        if (world.avatarShadow) { world.avatarShadow.position.x = world.avatarPos.x; world.avatarShadow.position.z = world.avatarPos.z; }
        if (moving) {
          const sw = Math.sin(world.time * 12) * 0.55;
          world.playerMesh.userData.legL.rotation.x = sw; world.playerMesh.userData.legR.rotation.x = -sw;
          if (world.playerMesh.userData.armL) { world.playerMesh.userData.armL.rotation.x = -sw * 0.7; world.playerMesh.userData.armR.rotation.x = sw * 0.7; }
          world.playerMesh.position.y = Math.abs(Math.sin(world.time * 12)) * 0.10;
        } else {
          world.playerMesh.userData.legL.rotation.x *= 0.85; world.playerMesh.userData.legR.rotation.x *= 0.85;
          if (world.playerMesh.userData.armL) { world.playerMesh.userData.armL.rotation.x *= 0.85; world.playerMesh.userData.armR.rotation.x *= 0.85; }
          world.playerMesh.position.y = Math.sin(world.time * 2.6) * 0.03;
        }
      }
      if (world.pathLine && world.targetPos) { world.pathLine.geometry.setFromPoints([new THREE.Vector3(world.avatarPos.x, 0.15, world.avatarPos.z), new THREE.Vector3(world.targetPos.x, 0.15, world.targetPos.z)]); world.pathLine.visible = true; }

      let foundSt = null;
      STATIONS.forEach(st => {
        const dNpc = Math.hypot(world.avatarPos.x - st.npc.x, world.avatarPos.z - st.npc.z);
        const dSt = Math.hypot(world.avatarPos.x - st.pos.x, world.avatarPos.z - st.pos.z);
        if (Math.min(dNpc, dSt) < 5.2) foundSt = st;
      });
      world.nearStation = foundSt;
      let foundProp = null;
      DOC_PROPS.forEach(p => { if (Math.hypot(world.avatarPos.x - p.x, world.avatarPos.z - p.z) < 4.8) foundProp = p; });
      world.nearProp = foundProp;
      const docEl = document.getElementById('doc-prompt');
      if (docEl) {
        if (foundProp) { document.getElementById('doc-prompt-label').textContent = foundProp.label; docEl.classList.remove('hidden'); }
        else docEl.classList.add('hidden');
      }
      const ctxEl = document.getElementById('context-prompt');
      if (foundSt) {
        const status = getNpcQuestStatus(foundSt.id);
        document.getElementById('ctx-icon').textContent = status === 'locked' ? '🔒' : '💬';
        document.getElementById('ctx-label').textContent = `Gặp ${foundSt.npc.name} (${foundSt.npc.taskShort})`;
        ctxEl.classList.remove('hidden');
      } else {
        ctxEl.classList.add('hidden');
      }
    }


    // ===== BẠN CÙNG PHÒNG (nhân vật thật của mọi HS cùng mã phòng, không có bot) =====
    const LAB_ROLE_COLORS = { observer: '#0284c7', challenger: '#d97706', verifier: '#059669', scribe: '#7c3aed' };
    const PEER_PALETTE = ['#0284c7', '#059669', '#d97706', '#7c3aed', '#e11d48', '#0d9488', '#4f46e5', '#b45309'];
    const MAX_PEER_AVATARS = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 14 : 30;
    function peerTagHtml(p, colHex) {
      const ro = p.lab ? LAB_ROLES.find(r => r.id === p.roleId) : null;
      return `<span class="inline-block w-2 h-2 rounded-full mr-1 align-middle" style="background:${colHex}"></span>${escapeHtml(p.name)}${ro ? ` <span class="text-slate-300 font-normal">${ro.icon}</span>` : ''}`;
    }
    function syncLabTeammates() {
      if (!world.scene || !world.threeActive) return;
      const layer = document.getElementById('overlay-labels');
      const now = Date.now();
      const mine = world.avatarPos;
      const peers = Object.values(world.liveLabPos).filter(p => now - p.seen < PEER_TTL_MS)
        .sort((a, b) => Math.hypot(a.x - mine.x, a.z - mine.z) - Math.hypot(b.x - mine.x, b.z - mine.z)).slice(0, MAX_PEER_AVATARS);
      const activeKeys = new Set();
      peers.forEach((p) => {
        const key = p.cid;
        activeKeys.add(key);
        let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 997;
        const colHex = p.lab ? (LAB_ROLE_COLORS[p.roleId] || PEER_PALETTE[0]) : PEER_PALETTE[h % PEER_PALETTE.length];
        const html = peerTagHtml(p, colHex);
        const rec = world.labPeerMeshes[key];
        if (rec) {
          if (rec.tagHtml !== html) { rec.tagHtml = html; const tag = document.getElementById(rec.tagId); if (tag) tag.innerHTML = html; }
          return;
        }
        const mesh = createScholarAvatar(colHex, false, null);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.66, 24), new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; mesh.add(ring);
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: world.shadowTex, transparent: true, depthWrite: false }));
        sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; mesh.add(sh);
        mesh.position.set(p.x || 0, 0, p.z || 0);
        world.scene.add(mesh);
        const tagId = 'tag-peer-' + key;
        let tag = document.getElementById(tagId);
        if (!tag && layer) {
          tag = document.createElement('div');
          tag.id = tagId;
          tag.className = 'avatar-tag px-2 py-0.5 rounded-lg bg-slate-900/88 border border-emerald-400/70 text-[10px] font-bold text-emerald-100 whitespace-nowrap';
          layer.appendChild(tag);
        }
        if (tag) tag.innerHTML = html;
        world.labPeerMeshes[key] = { mesh, tagId, tagHtml: html, cid: key, name: p.name, roleId: p.roleId, walkPhase: h % 6 };
      });
      Object.keys(world.labPeerMeshes).forEach(k => {
        if (activeKeys.has(k)) return;
        const rec = world.labPeerMeshes[k];
        world.scene.remove(rec.mesh);
        rec.mesh.traverse(o => { if (o.isMesh && o.geometry && o.geometry.dispose) o.geometry.dispose(); });
        const tag = document.getElementById(rec.tagId); if (tag) tag.remove();
        delete world.labPeerMeshes[k];
      });
    }

    function updateLabTeammates(dt) {
      const entries = Object.values(world.labPeerMeshes);
      if (!entries.length) return;
      const now = Date.now();
      entries.forEach((rec) => {
        const live = world.liveLabPos[rec.cid];
        if (!live || now - live.seen > 25000) return;
        const tx = live.x, tz = live.z, tyaw = live.yaw ?? 0;
        const dx = tx - rec.mesh.position.x, dz = tz - rec.mesh.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.12) {
          const step = Math.min(1, dt * 4.5);
          rec.mesh.position.x += dx * step;
          rec.mesh.position.z += dz * step;
          rec.mesh.rotation.y = Math.atan2(dx, dz);
          rec.walkPhase += dt * 9;
          const sw = Math.sin(rec.walkPhase) * 0.4;
          rec.mesh.userData.legL.rotation.x = sw;
          rec.mesh.userData.legR.rotation.x = -sw;
        } else {
          rec.mesh.userData.legL.rotation.x *= 0.82;
          rec.mesh.userData.legR.rotation.x *= 0.82;
          rec.mesh.rotation.y = tyaw;
        }
      });
    }


    // ===== 4 SEASONS x 4 TIMES OF DAY DYNAMIC ENVIRONMENT =====
    const TIME_PRESETS = {
      dawn:   { horizon: 0xfb923c, mid: 0x6366f1, zenith: 0x1e293b, cloud: 0xfecdd3, sunCol: 0xfde68a, sunDir: [0.65, 0.28, -0.70], star: 0.28, bg: 0x2a1f3d, fog: 0x2d2442, hemiSky: 0xfed7aa, hemiGnd: 0x3b2f4a, hemiI: 1.05, keyCol: 0xffd7aa, keyI: 1.25, moonVis: false },
      noon:   { horizon: 0x7dd3fc, mid: 0x38bdf8, zenith: 0x0369a1, cloud: 0xf8fafc, sunCol: 0xfffbeb, sunDir: [0.15, 0.92, -0.35], star: 0.0,  bg: 0x1e4068, fog: 0x254d75, hemiSky: 0xe0f2fe, hemiGnd: 0x334155, hemiI: 1.25, keyCol: 0xfffef0, keyI: 1.45, moonVis: false },
      sunset: { horizon: 0xf43f5e, mid: 0x7e22ce, zenith: 0x1e1b4b, cloud: 0xfdba74, sunCol: 0xfb923c, sunDir: [-0.72, 0.24, -0.65], star: 0.42, bg: 0x241236, fog: 0x2b163d, hemiSky: 0xfdba74, hemiGnd: 0x311c3d, hemiI: 1.00, keyCol: 0xfdba74, keyI: 1.25, moonVis: false },
      night:  { horizon: 0x1a3354, mid: 0x0d1738, zenith: 0x040817, cloud: 0x3a425e, sunCol: 0xf5e6b3, sunDir: [-0.38, 0.55, -0.75], star: 1.0,  bg: 0x070b17, fog: 0x070d1b, hemiSky: 0x8bb8e8, hemiGnd: 0x1e293b, hemiI: 0.92, keyCol: 0xe0ecff, keyI: 1.15, moonVis: true }
    };
    const SEASON_PALETTES = {
      spring: { colors: [0xfbcfe8, 0xf9a8d4, 0xfff1f2], size: 0.34, dirY: -0.7, sway: 0.85, label: '🌸 Mùa Xuân (Hoa anh đào rơi)' },
      summer: { colors: [0xfde047, 0x86efac, 0xfef08a], size: 0.30, dirY: 0.55, sway: 0.65, label: '🌿 Mùa Hạ (Đom đóm bay lên)' },
      autumn: { colors: [0xfb923c, 0xf59e0b, 0xef4444], size: 0.38, dirY: -0.95, sway: 1.15, label: '🍁 Mùa Thu (Lá phong chao lượn)' },
      winter: { colors: [0xe0f2fe, 0xffffff, 0xfde68a], size: 0.28, dirY: -0.85, sway: 0.35, label: '❄️ Mùa Đông (Tuyết & bụi sao)' }
    };
    function getEffectiveTimeKey() {
      if (state.timePreset && state.timePreset !== 'auto') return state.timePreset;
      const elapsed = 2400 - (state.timerSeconds || 2400);
      if (elapsed < 600) return 'dawn';
      if (elapsed < 1200) return 'noon';
      if (elapsed < 1800) return 'sunset';
      return 'night';
    }
    function applySeasonParticles(seasonKey) {
      const cfg = SEASON_PALETTES[seasonKey] || SEASON_PALETTES.winter;
      if (!world.dust) return;
      const colAttr = world.dust.geometry.attributes.color;
      if (colAttr) {
        const arr = colAttr.array;
        const cObjs = cfg.colors.map(h => new THREE.Color(h));
        for (let i = 0; i < arr.length / 3; i++) {
          const c = cObjs[i % cObjs.length];
          arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
        }
        colAttr.needsUpdate = true;
      }
      world.dust.material.size = cfg.size;
      world.dust.material.needsUpdate = true;
    }
    const _envCache = {};
    function getPresetCache(key) {
      if (_envCache[key]) return _envCache[key];
      const P = TIME_PRESETS[key] || TIME_PRESETS.night;
      _envCache[key] = {
        horizon: new THREE.Color(P.horizon), mid: new THREE.Color(P.mid), zenith: new THREE.Color(P.zenith),
        cloud: new THREE.Color(P.cloud), sunCol: new THREE.Color(P.sunCol),
        sunDir: new THREE.Vector3(...P.sunDir).normalize(), star: P.star,
        bg: new THREE.Color(P.bg), fog: new THREE.Color(P.fog),
        hemiSky: new THREE.Color(P.hemiSky), hemiGnd: new THREE.Color(P.hemiGnd), hemiI: P.hemiI,
        keyCol: new THREE.Color(P.keyCol), keyI: P.keyI, moonVis: P.moonVis
      };
      return _envCache[key];
    }
    let _lastEnvKey = '', _envBlend = 0;
    function applyTimeEnvironment(dt) {
      if (!world.domeMat || !world.scene) return;
      const key = getEffectiveTimeKey();
      if (key !== _lastEnvKey) { _lastEnvKey = key; _envBlend = 1.0; }
      if (_envBlend <= 0.001) return;
      const P = getPresetCache(key);
      const sp = Math.min(1, (dt || 0.05) * 3.0);
      _envBlend = Math.max(0, _envBlend - (dt || 0.016) * 0.45);
      world.domeMat.uniforms.uHorizon.value.lerp(P.horizon, sp);
      world.domeMat.uniforms.uMid.value.lerp(P.mid, sp);
      world.domeMat.uniforms.uZenith.value.lerp(P.zenith, sp);
      world.domeMat.uniforms.uCloudCol.value.lerp(P.cloud, sp);
      world.domeMat.uniforms.uSunColor.value.lerp(P.sunCol, sp);
      world.domeMat.uniforms.uSunDir.value.lerp(P.sunDir, sp);
      world.domeMat.uniforms.uStarAlpha.value += (P.star - world.domeMat.uniforms.uStarAlpha.value) * sp;
      world.scene.background.lerp(P.bg, sp);
      if (world.scene.fog) world.scene.fog.color.lerp(P.fog, sp);
      if (world.hemiLight) {
        world.hemiLight.color.lerp(P.hemiSky, sp);
        world.hemiLight.groundColor.lerp(P.hemiGnd, sp);
        world.hemiLight.intensity += (P.hemiI - world.hemiLight.intensity) * sp;
      }
      if (world.keyLight) {
        world.keyLight.color.lerp(P.keyCol, sp);
        world.keyLight.intensity += (P.keyI - world.keyLight.intensity) * sp;
      }
      if (world.moonMesh) world.moonMesh.visible = P.moonVis;
      if (world.moonGlow) world.moonGlow.visible = P.moonVis;
      if (world.constLines) world.constLines.material.opacity = 0.34 * world.domeMat.uniforms.uStarAlpha.value;
      if (world.constPts) world.constPts.material.opacity = 0.95 * world.domeMat.uniforms.uStarAlpha.value;
    }
    function render3D(dt) {
      if (!world.renderer || !world.scene || !world.camera) return;
      if (world.planetMat) world.planetMat.uniforms.uTime.value = world.time;
      if (world.domeMat) world.domeMat.uniforms.uTime.value = world.time;
      if (world.floorGlowMat) world.floorGlowMat.uniforms.uTime.value = world.time;
      if (world.docBeacons) world.docBeacons.forEach((bc, bi) => { bc.rotation.y += dt * 2.4; bc.position.y += Math.sin(world.time * 3 + bi * 2.1) * dt * 0.35; });
      if (world.shooters) world.shooters.forEach(sm => {
        const u = sm.userData; u.t += dt;
        if (u.t > 6 + Math.random() * 4) { u.t = 0; const a = Math.random() * Math.PI * 2, r = 26 + Math.random() * 10; u.from.set(Math.cos(a) * r, 24 + Math.random() * 8, Math.sin(a) * r); u.to.copy(u.from).add(new THREE.Vector3(-14 - Math.random() * 10, -6 - Math.random() * 4, (Math.random() - 0.5) * 10)); }
        const k = u.t / u.dur;
        if (k >= 0 && k <= 1) { sm.position.lerpVectors(u.from, u.to, k); sm.lookAt(world.camera.position); sm.rotateZ(0.5); sm.material.opacity = Math.sin(k * Math.PI) * 0.85; }
        else sm.material.opacity = 0;
      });
      applyTimeEnvironment(dt);
      if (world.dust && world.dustVel) {
        const sCfg = SEASON_PALETTES[state.season] || SEASON_PALETTES.winter;
        world.dust.rotation.y += dt * (0.016 + sCfg.sway * 0.012);
        const posAttr = world.dust.geometry.attributes.position;
        const arr = posAttr.array;
        for (let i = 0; i < world.dustVel.length; i++) {
          let y = arr[i * 3 + 1] + world.dustVel[i] * sCfg.dirY * dt;
          if (sCfg.dirY < 0 && y < 0.3) y = 22.0;
          if (sCfg.dirY > 0 && y > 22.0) y = 0.4;
          arr[i * 3 + 1] = y;
        }
        posAttr.needsUpdate = true;
      }
      if (world.moonGlow) { const ms = 23 + Math.sin(world.time * 0.8) * 1.2; world.moonGlow.scale.set(ms, ms, 1); }
      if (world.lanterns) world.lanterns.forEach(L => { const f = 0.82 + Math.sin(world.time * 7 + L.phase) * 0.08 + Math.sin(world.time * 13.7 + L.phase * 2) * 0.05; L.light.intensity = 1.55 * f; L.halo.material.opacity = 0.75 * f; });
      if (world.orreryRings.length === 3) {
        world.orreryRings[0].rotation.y += dt * 0.35;
        world.orreryRings[1].rotation.x += dt * 0.52;
        world.orreryRings[2].rotation.y += dt * 0.25;
      }
      if (world.orbiters) world.orbiters.forEach(o => { o.pivot.rotation.y += dt * o.speed; });
      updateLabTeammates(dt);

      if (state.mode === 'login' || state.mode === 'tv') {
        world.camYaw += dt * 0.08;
        world.camera.position.set(Math.sin(world.camYaw) * 27, 12, Math.cos(world.camYaw) * 27);
        world.camera.lookAt(state.mode === 'tv' ? 6 : 0, 5, -3.4);
      } else if (state.cameraMode === 1) {
        world.camera.position.set(world.avatarPos.x, 1.9, world.avatarPos.z);
        const cp = Math.cos(world.fpPitch);
        world.camera.lookAt(world.avatarPos.x + Math.sin(world.fpYaw) * cp * 10, 1.9 + Math.sin(world.fpPitch) * 10, world.avatarPos.z + Math.cos(world.fpYaw) * cp * 10);
      } else if (state.cameraMode === 2) {
        const d = 6.2;
        world.camera.position.set(world.avatarPos.x + Math.sin(world.avatarYaw) * d, 3.0, world.avatarPos.z + Math.cos(world.avatarYaw) * d);
        world.camera.lookAt(world.avatarPos.x, 1.4, world.avatarPos.z);
      } else {
        const pitch = world.camPitch;
        const clampedPitch = Math.max(0.06, pitch);
        const h = Math.cos(clampedPitch) * world.camDist;
        const camY = Math.max(1.25, Math.sin(clampedPitch) * world.camDist + 1.8);
        const cx = world.avatarPos.x + Math.sin(world.camYaw) * h;
        const cz = world.avatarPos.z + Math.cos(world.camYaw) * h;
        world.camera.position.set(cx, camY, cz);
        if (pitch < 0.06) {
          // Smoothly tilt gaze upward toward the starry dome & zenith when dragging up!
          const skyTilt = (0.06 - pitch) * 1.45;
          const lookDist = 18;
          const dirX = -Math.sin(world.camYaw), dirZ = -Math.cos(world.camYaw);
          world.camera.lookAt(
            cx + dirX * Math.cos(skyTilt) * lookDist,
            camY + Math.sin(skyTilt) * lookDist + 0.4,
            cz + dirZ * Math.cos(skyTilt) * lookDist
          );
        } else {
          world.camera.lookAt(world.avatarPos.x, 1.8, world.avatarPos.z - 1.2);
        }
      }
      if (world.paint && world.paintOn) {
        world.paint.mat.uniforms.uTime.value = world.time;
        world.renderer.setRenderTarget(world.paint.rt);
        world.renderer.render(world.scene, world.camera);
        world.renderer.setRenderTarget(null);
        world.renderer.render(world.paint.quadScene, world.paint.quadCam);
        if (dt > 0.042) { world.paintSlowFrames = (world.paintSlowFrames || 0) + 1; if (world.paintSlowFrames > 45) world.paintOn = false; }
        else world.paintSlowFrames = Math.max(0, (world.paintSlowFrames || 0) - 2);
      } else {
        world.renderer.render(world.scene, world.camera);
      }
    }

    function projectToScreen(x, y, z) {
      const v = new THREE.Vector3(x, y, z); v.project(world.camera);
      return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, behind: v.z > 1 };
    }

    function updateLabels() {
      const layer = document.getElementById('overlay-labels');
      if (!world.threeActive || state.mode !== 'student' || state.activeModalStation) { layer.style.opacity = '0'; return; }
      layer.style.opacity = '1';
      const pt = projectToScreen(world.avatarPos.x, 2.55, world.avatarPos.z);
      const pTag = document.getElementById('tag-player');
      if (pTag) { pTag.style.display = (pt.behind || state.cameraMode === 1) ? 'none' : 'block'; pTag.style.left = `${pt.x}px`; pTag.style.top = `${pt.y}px`; }
      STATIONS.forEach(st => {
        const el = document.getElementById(`tag-npc-${st.id}`); if (!el) return;
        const p = projectToScreen(st.npc.x, 3.05, st.npc.z);
        el.style.display = p.behind ? 'none' : 'block';
        el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
      });
      Object.values(world.labPeerMeshes).forEach(rec => {
        const el = document.getElementById(rec.tagId); if (!el) return;
        const p = projectToScreen(rec.mesh.position.x, 2.55, rec.mesh.position.z);
        el.style.display = p.behind ? 'none' : 'block';
        el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
      });
    }

    (function setupJoystick() {
      const zone = document.getElementById('joystick-zone'), knob = document.getElementById('joystick-knob');
      let pid = null; const maxR = 30;
      function upd(cx, cy) {
        const r = zone.getBoundingClientRect();
        let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        world.joyVec.x = dx / maxR; world.joyVec.y = dy / maxR;
      }
      zone.addEventListener('pointerdown', (e) => { e.stopPropagation(); pid = e.pointerId; zone.setPointerCapture(e.pointerId); upd(e.clientX, e.clientY); });
      zone.addEventListener('pointermove', (e) => { if (e.pointerId === pid) { e.stopPropagation(); upd(e.clientX, e.clientY); } });
      const end = (e) => { if (e.pointerId === pid) { pid = null; knob.style.transform = 'translate(0,0)'; world.joyVec.x = 0; world.joyVec.y = 0; } };
      zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    })();

    function openDoc(prop) {
      if (!prop) return;
      document.getElementById('doc-title').textContent = prop.title;
      document.getElementById('doc-body').innerHTML = prop.body;
      document.getElementById('doc-overlay').classList.remove('hidden');
      sfxClick();
    }
    document.getElementById('btn-doc-open').addEventListener('click', () => openDoc(world.nearProp));
    document.getElementById('btn-doc-close').addEventListener('click', () => document.getElementById('doc-overlay').classList.add('hidden'));

    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      world.keys[e.code] = true;
      if (e.code === 'Escape') { document.getElementById('doc-overlay').classList.add('hidden'); if (state.activeModalStation) closeStationModal(); return; }
      if (state.mode !== 'student' || state.activeModalStation || state.teacherPaused) return;
      if (e.code === 'KeyE' && world.nearProp) { openDoc(world.nearProp); return; }
      if (e.code === 'KeyE' && world.nearStation) openStationModal(world.nearStation.id);
      if (e.code === 'KeyV') setCameraMode((state.cameraMode % 3) + 1);
      if (e.code === 'KeyM') document.getElementById('btn-toggle-sound').click();
    });
    window.addEventListener('keyup', (e) => { world.keys[e.code] = false; });

    // =========================================================================
    // 6. ADAPTIVE DIFFERENTIATION ENGINE (PROGRESSIVE UNLOCK — NEVER DUMPS ALL!)
    // =========================================================================
    function recomputeAdaptiveTier() {
      // Only activate adaptive side quests once student reaches Station 3/4 or struggles >= 2 times
      const focusSolvedCount = Object.values(state.s4FocusState).filter(x => x.solved).length;
      const prev = state.adaptiveTier;
      if (focusSolvedCount >= 2 || (state.completedStations[3] && state.wrongAttempts === 0 && state.completedStations[4])) {
        state.adaptiveTier = 'advanced';
      } else if (state.wrongAttempts >= 2 && Object.keys(state.s4BasicSolved).length < 3) {
        state.adaptiveTier = 'support';
      } else if (state.completedStations[3]) {
        state.adaptiveTier = 'core';
      } else {
        state.adaptiveTier = 'locked';
      }
      if (state.adaptiveTier !== prev) {
        if (state.adaptiveTier === 'support') showToast('🌱 Hệ thống gợi ý Nhiệm vụ Phân hóa: Hỗ trợ nền tảng (tab Phân hóa)!', 'info');
        if (state.adaptiveTier === 'advanced') showToast('🚀 Bạn làm rất chắc tay! Đã mở Nhiệm vụ Phân hóa: Thử thách Nâng cao!', 'badge');
      }
    }

    function renderQuestPanel() {
      recomputeAdaptiveTier();
      const container = document.getElementById('quest-list-container');
      document.getElementById('tab-quest-main').className = `py-1 rounded-md text-[11px] font-extrabold cursor-pointer ${state.questTab === 'main' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`;
      document.getElementById('tab-quest-side').className = `py-1 rounded-md text-[11px] font-bold cursor-pointer relative ${state.questTab === 'side' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300'}`;
      document.getElementById('side-quest-dot').classList.toggle('hidden', state.adaptiveTier === 'locked');

      if (state.questTab === 'main') {
        // PROGRESSIVE UNLOCK: Show completed quests + ONLY the NEXT active quest (never spoil future stations!)
        const activeIdx = MAIN_QUESTS.findIndex(q => !q.check());
        const visibleCount = activeIdx === -1 ? MAIN_QUESTS.length : activeIdx + 1;
        const visible = MAIN_QUESTS.slice(0, visibleCount);
        container.innerHTML = visible.map((q, idx) => {
          const done = q.check();
          const isCurrent = idx === activeIdx;
          return `<button type="button" data-q-station="${q.stationId}" data-q-tab="${q.tab || ''}" class="w-full p-2 rounded-lg text-left border cursor-pointer ${done ? 'bg-emerald-500/15 border-emerald-400/35 opacity-75' : 'bg-slate-900/90 hover:bg-slate-800 border-amber-400/60'}">
            <div class="flex justify-between"><span class="px-1.5 rounded text-[9px] font-extrabold ${done ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 text-slate-950'}">${done ? 'Đã xong' : 'Đang làm'}</span><span class="text-[10px] font-bold ${done ? 'text-emerald-300' : 'text-amber-300'}">${done ? '✓' : (isCurrent ? 'Tự đi →' : '')}</span></div>
            <div class="text-[11px] text-slate-100 mt-1 leading-snug">${q.title}</div>
          </button>`;
        }).join('');
      } else {
        // ADAPTIVE SIDE QUESTS: Strictly tailored to student's detected pace & accuracy!
        if (state.adaptiveTier === 'locked') {
          container.innerHTML = `<div class="p-3 rounded-xl bg-slate-900/80 border border-slate-700 text-[11px] text-slate-300 leading-relaxed">
            <strong class="text-amber-300">Phân hóa thích ứng:</strong> Hoàn thành khám phá ở Trạm 1–3 trước. Hệ thống sẽ tự mở đúng nhiệm vụ <em>Hỗ trợ</em> hoặc <em>Thử thách Nâng cao</em> phù hợp với năng lực của bạn!
          </div>`;
        } else if (state.adaptiveTier === 'support') {
          container.innerHTML = `
            <div class="text-[10px] text-emerald-300 font-semibold px-1">Đề xuất theo nhịp độ của bạn (Hỗ trợ nền tảng):</div>
            <button type="button" data-q-station="4" data-q-tab="basic" class="w-full p-2.5 rounded-lg text-left border bg-emerald-500/15 border-emerald-400/60 cursor-pointer">
              <div class="flex justify-between"><span class="px-1.5 rounded text-[9px] font-extrabold bg-emerald-400 text-slate-950">Hỗ trợ</span><span class="text-[10px] font-bold text-emerald-300">Tự đi →</span></div>
              <div class="text-[11px] text-white mt-1">Ôn ghép cặp Cơ số – Số mũ (Có bảng lũy thừa tra sẵn)</div>
            </button>`;
        } else if (state.adaptiveTier === 'core') {
          container.innerHTML = `
            <div class="text-[10px] text-sky-300 font-semibold px-1">Nhịp độ Trọng tâm ổn định:</div>
            <button type="button" data-q-station="4" data-q-tab="focus" class="w-full p-2.5 rounded-lg text-left border bg-sky-500/15 border-sky-400/50 cursor-pointer">
              <div class="text-[11px] text-white">Hoàn thành 2 bài Trọng tâm để mở khóa thử thách <strong>Nâng cao & Liên văn hóa</strong>!</div>
            </button>`;
        } else {
          container.innerHTML = `
            <div class="text-[10px] text-violet-300 font-semibold px-1">Đã mở khóa Thử thách Nâng cao cho bạn:</div>
            <button type="button" data-q-station="4" data-q-tab="advanced" class="w-full p-2 rounded-lg text-left border bg-violet-500/15 border-violet-400/55 cursor-pointer">
              <div class="flex justify-between"><span class="px-1.5 rounded text-[9px] font-extrabold bg-violet-500 text-white">Nâng cao</span><span class="text-[10px] text-violet-200">${state.s4AdvEstDone && state.s4AdvProofDone ? '✓' : 'Tự đi →'}</span></div>
              <div class="text-[11px] text-white mt-1">Ước lượng không bấm máy & Chứng minh Nhân → Cộng</div>
            </button>
            <button type="button" data-q-station="4" data-q-tab="debate" class="w-full p-2 rounded-lg text-left border bg-sky-500/15 border-sky-400/55 cursor-pointer">
              <div class="flex justify-between"><span class="px-1.5 rounded text-[9px] font-extrabold bg-sky-400 text-slate-950">Liên VH</span><span class="text-[10px] text-sky-200">${state.s4InterculturalDone ? '✓' : 'Tự đi →'}</span></div>
              <div class="text-[11px] text-white mt-1">Phản biện Đúng/Sai & Thư gửi Henry Briggs</div>
            </button>`;
        }
      }
      container.querySelectorAll('[data-q-station]').forEach(btn => btn.addEventListener('click', () => startAutoPathToStation(Number(btn.dataset.qStation), btn.dataset.qTab || null)));
    }

    // =========================================================================
    // 7. LAB LOBBY, STATIONS (100% CLEAN MATH FORMULAS), TV & TEACHER
    // =========================================================================
    function openLabModal() { sfxClick(); renderLabModal(); document.getElementById('lab-modal').classList.remove('hidden'); }
    function renderLabModal() {
      normalizeLabState();
      const body = document.getElementById('lab-modal-body');
      const PRESET_RULES = [
        'Tự nghĩ 1 phút trước khi hỏi bạn',
        'Không bấm máy trước khi chốt dạng mũ',
        'Xoay chỗ ngồi nhìn rõ bảng & nghe nhau',
        'Mọi thành viên đều phải giải thích được'
      ];
      if (!state.myLab && !state.soloMode) {
        body.innerHTML = `
          <div class="p-3 rounded-xl bg-sky-500/10 border border-sky-400/35 text-xs text-sky-100 leading-relaxed">
            <strong>Nguyên tắc Lab (Chung kiến thức – Phân vai điều phối):</strong> Cả nhóm cùng làm đủ bài để đạt 100% mục tiêu cá nhân; vai trò giúp mỗi bạn giữ một chốt phản biện & kiểm chứng trước khi công bố.
          </div>
          <div class="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-3">
            <div class="text-xs font-bold uppercase text-amber-300">Cách 1: Tự lập Phòng Lab mới (Cùng bàn 3–4 bạn)</div>
            <div class="flex gap-2"><input id="inp-new-lab" type="text" value="Lab ${escapeHtml(state.playerName)}" class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" /><button id="btn-create-lab" type="button" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer">Tạo Lab</button></div>
          </div>
          <div class="space-y-2"><div class="text-xs font-bold uppercase text-sky-300">Cách 2: Gia nhập Phòng Lab có sẵn (Tối đa 4 người)</div>
            ${(() => {
              const labs = state.roomCode ? Object.values(state.liveLabs) : state.availableLabs;
              return labs.length ? labs.map(l => { const full = l.members.length >= 4; return `<div class="p-3.5 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-between gap-2"><div><div class="font-bold text-white">${escapeHtml(l.name)} <span class="text-xs text-emerald-400 ml-1">(${l.members.length}/4)</span></div><div class="text-xs text-slate-400 mt-0.5">${l.members.map(m => escapeHtml(m.name)).join(', ')}</div></div><button type="button" data-join-lab="${escapeHtml(l.id || l.name)}" class="px-3.5 py-2 rounded-xl ${full ? 'bg-slate-700 text-slate-400 cursor-not-allowed' : 'bg-emerald-500 text-slate-950 cursor-pointer'} font-bold text-xs" ${full ? 'disabled' : ''}>${full ? 'Đã đủ 4' : 'Gia nhập'}</button></div>`; }).join('') : '<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">Chưa thấy Lab trực tuyến. Em có thể tạo Lab mới.</div>';
            })()}
          </div>
          <div class="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
            <span class="text-slate-400">Học ở nhà hoặc bàn lẻ người?</span>
            <button id="btn-solo-mode" type="button" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer">Tự học cá nhân (kiêm 4 vai trò)</button>
          </div>`;
        document.getElementById('btn-create-lab').addEventListener('click', () => {
          const name = document.getElementById('inp-new-lab').value.trim() || `Lab ${state.playerName}`;
          state.myLab = { name: clip(name, 40), at: Date.now(), members: [{ cid: SYNC.clientId, name: state.playerName, roleId: 'observer', isMe: true }] };
          syncSendPos(); syncRebuildLabs();
          state.soloMode = false; sfxSuccess(); updateHUD(); renderLabModal();
        });
        body.querySelectorAll('[data-join-lab]').forEach(btn => btn.addEventListener('click', () => {
          const lab = (state.roomCode ? Object.values(state.liveLabs) : state.availableLabs).find(x => (x.id || x.name) === btn.dataset.joinLab); if (!lab || lab.members.length >= 4) return;
          const used = lab.members.map(m => m.roleId), free = LAB_ROLES.find(r => !used.includes(r.id)) || LAB_ROLES[0];
          state.myLab = { name: lab.name, at: Date.now(), members: [...lab.members, { cid: SYNC.clientId, name: state.playerName, roleId: free.id, isMe: true }] }; syncSendPos(); syncRebuildLabs();
          state.soloMode = false; sfxSuccess(); updateHUD(); renderLabModal();
        }));
        document.getElementById('btn-solo-mode').addEventListener('click', () => {
          state.soloMode = true; sfxClick(); updateHUD(); document.getElementById('lab-modal').classList.add('hidden');
          showToast('👤 Đã bật chế độ Tự học cá nhân (độc lập). Bạn có thể vào Trạm 3 ngay!', 'info');
        });
      } else if (state.soloMode && !state.myLab) {
        body.innerHTML = `
          <div class="p-4 rounded-2xl bg-slate-900 border border-sky-400/40 space-y-3 text-xs">
            <div class="font-bold text-sky-300 text-sm">👤 Chế độ Tự học cá nhân (Kiêm 4 vai trò)</div>
            <p class="text-slate-300">Bạn đang nghiên cứu độc lập. Trạng thái này được ghi nhận trên Phòng Điều Khiển GV. Bạn có thể chuyển sang ghép Lab bất cứ lúc nào.</p>
            <button id="btn-exit-solo" type="button" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold cursor-pointer">Chuyển sang Ghép Phòng Lab</button>
          </div>`;
        document.getElementById('btn-exit-solo').addEventListener('click', () => { state.soloMode = false; sfxClick(); updateHUD(); renderLabModal(); });
      } else {
        const me = state.myLab.members.find(m => m.isMe);
        body.innerHTML = `
          <div class="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 flex items-center justify-between gap-2">
            <div><div class="text-xs text-emerald-300 font-bold uppercase">Phòng Lab (${state.myLab.members.length}/4)</div><div class="font-serif-title text-lg font-bold text-white">${escapeHtml(state.myLab.name)}</div></div>
            <button id="btn-leave-lab" type="button" class="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-bold cursor-pointer">Rời Lab</button>
          </div>
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2">
            <div class="text-[11px] font-bold uppercase text-sky-300">1. Thành viên Phòng Lab (${state.myLab.members.length}/4)</div>
            <div class="flex flex-wrap gap-1.5">${state.myLab.members.map(m => {
              const ro = LAB_ROLES.find(r => r.id === normalizeRoleId(m.roleId));
               return `<span class="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white">${ro ? ro.icon : '👤'} <strong>${escapeHtml(m.name)}</strong>${m.isMe ? ' (Bạn)' : ''}</span>`;
            }).join('')}</div>
            ${state.myLab.members.length < 4 ? `<div class="flex gap-2 pt-1"><input id="inp-add-member" type="text" placeholder="Nhập tên bạn cùng bàn để mời vào Lab..." class="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white" /><button id="btn-add-member" type="button" class="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs cursor-pointer">+ Thêm</button></div>` : '<div class="text-[11px] text-emerald-400 font-semibold">✓ Phòng Lab đã đủ 4 thành viên sẵn sàng công bố!</div>'}
          </div>
          <div class="text-[11px] font-bold uppercase text-amber-300">2. Chọn vai trò điều phối của bạn trong Lab (Cụm 3–4 bạn đã tự chọn từ đầu giờ)</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${LAB_ROLES.map(r => {
            const active = me && me.roleId === r.id;
            return `<button type="button" data-pick-role="${r.id}" class="p-2.5 rounded-xl border text-left cursor-pointer ${active ? 'bg-amber-500/20 border-amber-400' : 'bg-slate-900 border-slate-700'}"><div class="font-bold text-xs text-white">${r.icon} ${r.name} ${active ? '<span class="text-emerald-400 ml-1">✓</span>' : ''}</div><div class="text-[11px] text-slate-400 mt-0.5">${r.perm}</div></button>`;
          }).join('')}</div>
          ${(() => {
            const lm = state.labMissions;
            const doneCnt = ['observer','challenger','verifier','scribe'].filter(k => lm[k] && lm[k].done).length;
            const CASES = [
              { id: 'observer', icon: '🔭', role: 'Ca 1 • Quan sát', eq: '2ˣ = 0', ans: 'Vô nghiệm (vì 2ˣ > 0)', opts: ['Vô nghiệm (vì 2ˣ > 0)', 'x = 0'], frame: 'Phương trình 2ˣ = 0 vô nghiệm vì lũy thừa 2ˣ luôn dương (> 0).' },
              { id: 'challenger', icon: '⚖️', role: 'Ca 2 • Phản biện', eq: '2ˣ = −8', ans: 'Vô nghiệm (vì 2ˣ > 0)', opts: ['Vô nghiệm (vì 2ˣ > 0)', 'x = −3'], frame: 'Phương trình 2ˣ = −8 vô nghiệm vì 2ˣ > 0 với mọi x thực.' },
              { id: 'verifier', icon: '🧮', role: 'Ca 3 • Kiểm chứng', eq: '1ˣ = 5', ans: 'Vô nghiệm (vì 1ˣ = 1)', opts: ['Vô nghiệm (vì 1ˣ = 1)', 'x = 5'], frame: 'Phương trình 1ˣ = 5 vô nghiệm vì 1ˣ luôn bằng 1 ≠ 5.' },
              { id: 'scribe', icon: '📜', role: 'Ca 4 • Thư ký', eq: '1ˣ = 1', ans: 'Vô số nghiệm (mọi x)', opts: ['Vô số nghiệm (mọi x)', 'Chỉ có x = 1'], frame: 'Phương trình 1ˣ = 1 có vô số nghiệm nên không xác định duy nhất một số mũ.' }
            ];
            return `<div class="p-3.5 rounded-2xl bg-slate-900 border border-emerald-400/40 space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-[11px] font-bold uppercase text-emerald-300">3. Kiểm định 4 ca gây lỗi ĐKXĐ (Mỗi bạn 1 ca • 30 giây)</div>
                <div class="flex items-center gap-1.5">
                  <button id="btn-toggle-frames" type="button" class="px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${state.showFrames ? 'bg-sky-500/20 border-sky-400/50 text-sky-200' : 'bg-slate-800 border-slate-700 text-slate-400'}">${state.showFrames ? '💬 Mẫu câu: BẬT' : '💬 Tự lập'}</button>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold ${doneCnt===4?'bg-emerald-500 text-slate-950':'bg-slate-800 text-amber-300'}">🧩 ${doneCnt}/4 ca</span>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${CASES.map(c => {
                const isMine = me && me.roleId === c.id;
                const rec = lm[c.id] || { done: false, by: '', text: '' };
                return `<div class="p-2.5 rounded-xl border ${rec.done ? 'bg-emerald-500/10 border-emerald-400/50' : (isMine ? 'bg-amber-500/10 border-amber-400/60' : 'bg-slate-950/70 border-slate-800')} space-y-1.5">
                  <div class="flex items-center justify-between text-[11px]">
                    <span class="font-bold text-white">${c.icon} ${c.role}: <strong class="text-amber-300">${c.eq}</strong></span>
                    <span class="text-[10px] font-bold ${rec.done ? 'text-emerald-400' : 'text-amber-300'}">${rec.done ? `✓ ${escapeHtml(rec.by || 'Xong')}` : (isMine ? '★ Ca của bạn' : 'Hỗ trợ')}</span>
                  </div>
                  ${rec.done ? `<div class="text-[11px] text-emerald-200 font-semibold">✅ ${escapeHtml(rec.text)}</div>` : `<div class="grid grid-cols-2 gap-1">${c.opts.map(o => `<button type="button" data-lab-case="${c.id}" data-case-val="${o}" data-case-ok="${o===c.ans?1:0}" data-case-frame="${c.frame.replace(/"/g,'&quot;')}" class="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-500/20 border border-slate-700 text-[11px] font-bold text-slate-100 cursor-pointer">${o}</button>`).join('')}</div>`}
                  ${state.showFrames && !rec.done ? `<div class="text-[10px] text-sky-300 italic">💬 Nói với bạn: "${c.frame}"</div>` : ''}
                </div>`;
              }).join('')}</div>
              ${doneCnt===4 ? '<div class="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-xs text-emerald-200 font-bold">🏆 Kết luận của Lab: Cơ số a phải thỏa 0 &lt; a ≠ 1 và số b phải thỏa b &gt; 0!</div>' : ''}
            </div>`;
          })()}`;
        const btnAdd = document.getElementById('btn-add-member');
        if (btnAdd) btnAdd.addEventListener('click', () => {
          const nm = document.getElementById('inp-add-member').value.trim();
          if (!nm || state.myLab.members.length >= 4) return;
          const used = state.myLab.members.map(m => m.roleId), free = LAB_ROLES.find(r => !used.includes(r.id)) || LAB_ROLES[1];
          state.myLab.members.push({ cid: `guest:${nm}`, name: nm, roleId: normalizeRoleId(free.id), guest: true });
          syncRebuildLabs();
          sfxSuccess(); updateHUD(); renderLabModal();
        });
        body.querySelectorAll('[data-lab-case]').forEach(btn => btn.addEventListener('click', () => {
          const rid = btn.dataset.labCase;
          if (btn.dataset.caseOk !== '1') { sfxError(); showToast('Chưa đúng — em thử thay lại giá trị vào dạng mũ xem nhé!', 'warn'); return; }
          const txt = btn.dataset.caseVal;
          state.labMissions[rid] = { done: true, by: state.playerName, text: txt };
          sfxSuccess();
          if (state.myLab) syncEvent('lab', { lab: state.myLab.name, rid, by: state.playerName, text: txt });
          const doneCnt = ['observer','challenger','verifier','scribe'].filter(k => state.labMissions[k].done).length;
          showToast(doneCnt === 4 ? '🏆 Lab đã kiểm định đủ 4/4 ca ĐKXĐ!' : `🧩 Đã chốt ca kiểm định (${doneCnt}/4)!`, 'success');
          updateHUD(); renderLabModal();
        }));
         document.getElementById('btn-leave-lab').addEventListener('click', () => { state.myLab = null; syncSendPos(); syncRebuildLabs(); sfxClick(); updateHUD(); renderLabModal(); });
         body.querySelectorAll('[data-pick-role]').forEach(btn => btn.addEventListener('click', () => { if (me) { me.roleId = normalizeRoleId(btn.dataset.pickRole); syncSendPos(); } sfxClick(); updateHUD(); renderLabModal(); }));
        const btnFrames = document.getElementById('btn-toggle-frames');
        if (btnFrames) btnFrames.addEventListener('click', () => { state.showFrames = !state.showFrames; sfxClick(); renderLabModal(); });
        body.querySelectorAll('[data-use-frame]').forEach(btn => btn.addEventListener('click', () => {
          const inp = document.getElementById('lm-inp-' + btn.dataset.useFrame);
          if (inp) { inp.value = btn.dataset.frameTxt; inp.focus(); sfxClick(); }
        }));
        body.querySelectorAll('[data-save-lm]').forEach(btn => btn.addEventListener('click', () => {
          const rid = btn.dataset.saveLm;
          const inp = document.getElementById('lm-inp-' + rid);
          const txt = inp ? inp.value.trim() : '';
          if (!txt) { sfxError(); showToast('Hãy nhập 1 câu ngắn cho mảnh ghép này trước khi chốt!', 'warn'); return; }
          state.labMissions[rid] = { done: true, by: state.playerName, text: txt };
          sfxSuccess();
          if (state.myLab) syncEvent('lab', { lab: state.myLab.name, rid, by: state.playerName, text: txt });
          const doneCnt = ['observer','challenger','verifier','scribe'].filter(k => state.labMissions[k].done).length;
          showToast(doneCnt === 4 ? '🏆 Tuyệt vời! Phòng Lab đã hoàn thành đủ 4/4 mảnh Hộ chiếu Merchiston!' : `🧩 Đã chốt mảnh ghép (${doneCnt}/4)!`, 'success');
          updateHUD(); renderLabModal();
        }));
      }
    }

    function renderChat() { document.getElementById('chat-messages').innerHTML = state.chatLog.slice(-12).map(m => `<div><strong class="text-amber-300">${escapeHtml(m.sender)}:</strong> <span>${escapeHtml(m.text)}</span></div>`).join(''); }
    function showToast(msg, variant = 'info') {
      const container = document.getElementById('toast-container');
      const colors = { info: 'border-sky-400/50 bg-slate-900/95 text-sky-100', success: 'border-emerald-400/60 bg-emerald-950/95 text-emerald-100', badge: 'border-amber-400 bg-amber-950/95 text-amber-100', warn: 'border-rose-400/60 bg-rose-950/95 text-rose-100' };
      const el = document.createElement('div');
      el.className = `px-4 py-2 rounded-xl border shadow-xl text-xs font-medium text-center ${colors[variant] || colors.info}`;
      el.textContent = state.lang === 'en' && typeof translateStrToEN === 'function' ? translateStrToEN(msg) : msg; container.appendChild(el);
      setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2900);
    }
    function recordWrongAttempt() { state.wrongAttempts++; recomputeAdaptiveTier(); renderQuestPanel(); }
    function awardBadge(id) { if (state.badges[id]) return; const b = BADGES.find(x => x.id === id); if (!b) return; state.badges[id] = true; state.researchPoints += 15; sfxBadge(); showToast(`${b.icon} Mở khóa danh hiệu: ${b.name}!`, 'badge'); updateHUD(); }
    function addDCLog(text) { const e = 40 * 60 - state.timerSeconds; state.dcLog.unshift({ time: `${String(Math.floor(e/60)).padStart(2,'0')}:${String(e%60).padStart(2,'0')}`, text }); if (state.mode === 'teacher') renderTeacherRoom(); }
    function spawnConfetti() {
      const cv = document.createElement('canvas'); cv.width = innerWidth; cv.height = innerHeight;
      cv.style.cssText = 'position:fixed;inset:0;z-index:120;pointer-events:none';
      document.body.appendChild(cv);
      const ctx = cv.getContext('2d'); const colors = ['#fbbf24', '#2dd4bf', '#fde68a', '#93c5fd', '#f472b6'];
      const parts = Array.from({ length: 160 }, () => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 260, y: innerHeight * 0.32, vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 6, s: 4 + Math.random() * 6, c: colors[Math.floor(Math.random() * colors.length)], r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3 }));
      const t0 = performance.now();
      (function anim(now) {
        const el = (now - t0) / 1000; ctx.clearRect(0, 0, cv.width, cv.height);
        parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - el / 2.2); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.62); ctx.restore(); });
        if (el < 2.2) requestAnimationFrame(anim); else cv.remove();
      })(t0);
    }
    function markStationComplete(id) { if (!state.completedStations[id]) { state.completedStations[id] = true; state.researchPoints += 20; sfxSuccess(); showToast(`✨ Hoàn thành: ${STATIONS[id-1].name}!`, 'success'); spawnConfetti(); } updateHUD(); syncSendProgress(); }
    function getCompletedCount() { return Object.values(state.completedStations).filter(Boolean).length; }
    function formatTime(sec) { const s = Math.max(0, sec); return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }

    setInterval(() => {
      if (state.timerRunning && state.timerSeconds > 0 && !state.teacherPaused) {
        state.timerSeconds--;
        const t = formatTime(state.timerSeconds);
        document.getElementById('hud-timer').textContent = t;
        document.getElementById('tv-timer').textContent = t; const ft = document.getElementById('tv-fs-timer'); if (ft) ft.textContent = t;
        document.getElementById('teacher-timer').textContent = t;

        const stId = state.activeModalStation;
        if (stId && state.mode === 'student' && !state.completedStations[stId] && state.stationTimers[stId] > 0) {
          state.stationTimers[stId]--;
          const stEl = document.getElementById('modal-st-timer');
          if (stEl) {
            stEl.textContent = formatTime(state.stationTimers[stId]);
            stEl.className = state.stationTimers[stId] <= 30
              ? 'px-2 py-0.5 rounded-md bg-amber-500/30 text-amber-200 font-mono text-[10px] font-extrabold'
              : 'px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-mono text-[10px] font-bold';
          }
          if (state.stationTimers[stId] === 0 && !state.stationTimedOut[stId]) {
            state.stationTimedOut[stId] = true;
            state.completedStations[stId] = true;
            if (stId <= 3) { state.wrongAttempts = Math.max(state.wrongAttempts, 2); recomputeAdaptiveTier(); }
            sfxClick(); updateHUD(); openStationModal(stId);
          }
        }

        const elapsed = 40 * 60 - state.timerSeconds;
        if (state.mode === 'tv' || state.mode === 'teacher') {
          const warnEl = document.getElementById('tv-autopause-warn');
          const warnTxt = document.getElementById('tv-ap-text');
          const rem1 = state.cp1TargetSec - elapsed, rem2 = state.cp2TargetSec - elapsed;
          if (state.autoPauseEnabled && !state.autoPausedCp1 && rem1 <= 30 && rem1 > 0) {
            if (warnEl && warnTxt) { warnEl.dataset.cp = '1'; warnTxt.textContent = `⏳ Sắp Tạm dừng 1 (Chốt Mục II) sau ${rem1} giây...`; warnEl.classList.remove('hidden'); }
          } else if (state.autoPauseEnabled && !state.autoPausedCp2 && rem2 <= 30 && rem2 > 0) {
            if (warnEl && warnTxt) { warnEl.dataset.cp = '2'; warnTxt.textContent = `⏳ Sắp Tạm dừng 2 (Phản biện & Bút xanh lá) sau ${rem2} giây...`; warnEl.classList.remove('hidden'); }
          } else if (warnEl) {
            warnEl.classList.add('hidden');
          }
          if (state.autoPauseEnabled && elapsed >= state.cp1TargetSec && elapsed < state.cp2TargetSec && !state.autoPausedCp1) {
            if (warnEl) warnEl.classList.add('hidden');
            state.autoPausedCp1 = true;
            state.currentPauseCp = 1;
            state.tvSlide = 'standard'; state.tvBoardOpen = true; state.tvStdStep = 1;
            setTeacherPaused(true, '⏸ Tạm dừng 1: Chốt Mục II & Giơ tay đồng loạt "3–2–1"!', 'Cả lớp tạm đặt máy xuống, hướng lên bảng phấn cùng thầy chốt Định nghĩa, ĐKXĐ & 4 tính chất.');
            updateTvDockHighlight('standard');
            sfxBadge(); renderTVMode(); renderTeacherRoom();
            showToast('⏸ Đã TỰ ĐỘNG KHÓA máy HS (Tạm dừng 1)! Xong thầy bấm "Mở khóa HS & Tiếp tục".', 'badge');
          } else if (state.autoPauseEnabled && elapsed >= state.cp2TargetSec && !state.autoPausedCp2) {
            if (warnEl) warnEl.classList.add('hidden');
            state.autoPausedCp2 = true;
            state.currentPauseCp = 2;
            state.tvSlide = 'traps'; state.tvBoardOpen = true; state.tvTrapReveal = false;
            setTeacherPaused(true, '⏸ Tạm dừng 2: Phản biện Câu bẫy & Chấm chéo bút xanh lá!', 'Cả lớp tạm đặt máy xuống để phản biện Câu bẫy của các Phòng Lab và chấm chéo vở bằng bút xanh lá.');
            updateTvDockHighlight('traps');
            sfxBadge(); renderTVMode(); renderTeacherRoom();
            showToast('⏸ Đã TỰ ĐỘNG KHÓA máy HS (Tạm dừng 2)! Xong thầy bấm "Mở khóa HS & Tiếp tục".', 'badge');
          } else if (state.tvAutoSlide && state.tvSlide !== 'deck') {
            let phase = 'intro';
            if (elapsed >= 35 * 60) phase = 'traps';
            else if (elapsed >= 19 * 60) phase = 'none';
            else if (elapsed >= 5 * 60) phase = 'standard';
            if (phase !== state.lastAutoTvPhase) {
              state.lastAutoTvPhase = phase;
              state.tvTrapReveal = false;
              if (phase === 'none') { state.tvBoardOpen = false; }
              else { state.tvSlide = phase; state.tvBoardOpen = true; if (phase === 'standard' && elapsed < 14 * 60) state.tvStdStep = 0; }
              updateTvDockHighlight(phase);
              sfxClick(); renderTVMode();
              const pLbl = { intro: 'Slide 1: I. Đặt vấn đề', standard: 'Slide 2: II. Kiến tạo & Chốt', none: 'Slide 3: III. Luyện tập 3D', traps: 'Slide 4: IV. Phản biện & Sơ kết' };
              showToast(`🤖 Tự chuyển TV → ${pLbl[phase] || phase}`, 'info');
            }
          }
        }
        if (state.mode === 'teacher') {
          highlightTeacherPhase(elapsed);
          const remBar = document.getElementById('teacher-reminder-bar');
          const remNowBtn = document.getElementById('btn-tr-rem-now');
          const REMINDERS = state.classPlanMode === 'B' ? [
            { k: 'b7', from: 7, to: 10, t: '🔔 Phút 07 (Tách 3 nhóm):', d: 'Cho lớp ổn định chỗ ngồi trong 30 giây. Nhóm 1 mở game vào Trạm 2, Nhóm 2 nhận phiếu, rồi ngồi giảng cho Nhóm 3 (Slide 9).' },
            { k: 'b22', from: 22, to: 26, t: '🔔 Phút 22 (Rời Nhóm 3):', d: 'Mở Slide 12 cho Nhóm 3 tự làm 6 câu. Đi xem vở Nhóm 1 (ưu tiên em bật 🟡/🔴) và chọn 1 câu bẫy hay của Nhóm 2.' },
            { k: 'b30', from: 30, to: 32, t: '🔔 Phút 30 (Sắp hội tụ):', d: 'Báo cả lớp còn 2 phút: Nhóm 1 chép nốt vào vở, Nhóm 2 chốt câu bẫy.' },
            { k: 'b32', from: 32, to: 40, t: '🔔 Phút 32 (Hội tụ):', d: 'Khóa máy Nhóm 1, màn chiếu tự mở Slide 13 — cả lớp làm chung Vé rời trong 3 phút.', act: 'btn-stop-checkpoint2', btn: 'Khóa máy Hội tụ ngay' }
          ] : [
            { k: 'm5', from: 5, to: 10, t: '🔔 Phút 05 (Hết Mục I):', d: 'Chốt nhanh ký hiệu x = log₂10 và câu lõi, rồi cho lớp vào Trạm 2 (kéo thanh trượt 2ˣ).' },
            { k: 'm15', from: 10, to: 14, t: '🔔 Phút 10 (Kích hoạt Lab & Trạm 3):', d: 'Giơ tay tín hiệu im lặng 5–4–3–2–1 → kích hoạt Lab 4 vai ngay tại cụm đã ngồi sẵn đầu giờ để kiểm định 4 ca ĐKXĐ.' }
          ];
          const rem = REMINDERS.find(r => elapsed >= r.from * 60 && elapsed < r.to * 60 && !state.reminderDismissed[r.k] && !(r.act && state.teacherPaused));
          if (rem) {
            if (remBar.dataset.cp !== rem.k) {
              document.getElementById('tr-rem-title').textContent = rem.t;
              document.getElementById('tr-rem-desc').textContent = rem.d;
              remBar.dataset.cp = rem.k; remBar.dataset.act = rem.act || '';
              if (remNowBtn) remNowBtn.textContent = rem.btn || 'Đã thực hiện ✓';
              sfxBadge();
            }
            remBar.classList.remove('hidden');
          } else { remBar.classList.add('hidden'); remBar.dataset.cp = ''; }
        }
      }
    }, 1000);

    
    function checkMscMilestones() {
      if (state.completedStations[3]) state.mscAchieved.m = true;
      const focusDone = Object.values(state.s4FocusState).filter(s => s.solved).length;
      if (focusDone >= 2 || Object.keys(state.s4BasicSolved).length >= 3) state.mscAchieved.s = true;
      if (state.s4AdvEstDone || state.s4PropSolved || state.myTrapSubmitted || Object.keys(state.s4DebateSolved).length >= 2) state.mscAchieved.c = true;

      const setPill = (id, done, letter) => {
        const el = document.getElementById(id); if (!el) return;
        el.textContent = done ? `${letter}✓` : letter;
        el.className = done
          ? 'px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-extrabold'
          : 'px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-extrabold';
      };
      setPill('pill-m', state.mscAchieved.m, 'M');
      setPill('pill-s', state.mscAchieved.s, 'S');
      setPill('pill-c', state.mscAchieved.c, 'C');

      const triggerPopup = (key, tag, text) => {
        state.mscShown[key] = true;
        const pop = document.getElementById('goal-popup');
        document.getElementById('gp-badge').textContent = `🎉 ĐẠT ${tag.toUpperCase()}`;
        document.getElementById('gp-text').textContent = text;
        document.getElementById('gp-ask-box').classList.add('hidden');
        pop.classList.remove('hidden');
      };
      if (state.mscAchieved.m && !state.mscShown.m) triggerPopup('m', T('mustTag'), T('must'));
      else if (state.mscAchieved.s && !state.mscShown.s) triggerPopup('s', T('shouldTag'), T('should'));
      else if (state.mscAchieved.c && !state.mscShown.c) triggerPopup('c', T('couldTag'), T('could'));
    }

    function updateHUD() {
      normalizeLabState();
      const extBtn = document.getElementById('btn-open-ext'); if (extBtn) extBtn.classList.toggle('hidden', !state.completedStations[5]);
      const labUnlocked = state.classPlanMode === 'A' && !!(state.completedStations[2] || state.myLab);
      const labBtn1 = document.getElementById('btn-open-lab'); if (labBtn1) labBtn1.classList.toggle('hidden', !labUnlocked);
      const labBtn2 = document.getElementById('btn-open-lab-quick'); if (labBtn2) labBtn2.classList.toggle('hidden', !labUnlocked || state.classPlanMode === 'B');
      const tugBtnS = document.getElementById('btn-open-tug-student'); if (tugBtnS) tugBtnS.classList.toggle('hidden', !(state.classPlanMode === 'A' && state.tugActive));
      const chatBtn = document.getElementById('btn-toggle-chat'); if (chatBtn) { const chatOn = labUnlocked && !!state.myLab; chatBtn.classList.toggle('hidden', !chatOn); if (!chatOn) document.getElementById('chat-box').classList.add('hidden'); }
      document.getElementById('hud-badge-count').textContent = `${Object.keys(state.badges).length}/${BADGES.length}`;
      const me = state.myLab ? state.myLab.members.find(m => m.isMe) : null;
      const roleObj = me ? LAB_ROLES.find(r => r.id === normalizeRoleId(me.roleId)) : null;
      const lmCnt = ['observer','challenger','verifier','scribe'].filter(k => state.labMissions[k] && state.labMissions[k].done).length;
      document.getElementById('hud-lab-name').textContent = state.myLab ? `${state.myLab.name} (${state.myLab.members.length}/4 • 🧩${lmCnt}/4)` : (state.soloMode ? 'Tự học cá nhân' : 'Chưa ghép Phòng Lab');
      saveProgressLocal();
      syncLabTeammates();
      document.getElementById('hud-lab-role').textContent = roleObj ? `${roleObj.icon} ${roleObj.name}` : 'Chạm để lập đội 4 người';

      const dList = document.getElementById('drawer-station-list');
      dList.innerHTML = STATIONS.map(s => `<button type="button" data-drawer-station="${s.id}" class="w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex justify-between cursor-pointer ${state.unlockedStations[s.id] ? 'bg-slate-800 hover:bg-slate-700 text-slate-100' : 'bg-slate-900 text-slate-500'}"><span>${s.icon} ${s.id}. ${s.name}</span><span>${state.completedStations[s.id] ? '✅' : (state.unlockedStations[s.id] ? '→' : '🔒')}</span></button>`).join('');
      dList.querySelectorAll('[data-drawer-station]').forEach(btn => btn.addEventListener('click', () => { document.getElementById('utility-drawer').classList.add('hidden'); startAutoPathToStation(Number(btn.dataset.drawerStation)); }));
      checkMscMilestones(); renderQuestPanel(); refreshNpcVisualStates(); renderChat();
      if (state.mode === 'tv') renderTVMode();
      if (state.mode === 'teacher') renderTeacherRoom();
    }

    document.getElementById('modal-body').addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') state.activeInputEl = e.target; });
    function isModalEditable(el) {
      return !!(el && el.isConnected && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.closest('#modal-body'));
    }
    document.querySelectorAll('.mk-btn').forEach(btn => btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (btn.dataset.k === 'LOG') { document.getElementById('mathpad-popup').classList.toggle('hidden'); sfxClick(); return; }
      const active = isModalEditable(document.activeElement) ? document.activeElement : null;
      const remembered = isModalEditable(state.activeInputEl) ? state.activeInputEl : null;
      const inp = active || remembered || document.querySelector('#modal-body input, #modal-body textarea');
      if (!isModalEditable(inp)) return;
      const k = btn.dataset.k;
      const start = Number.isInteger(inp.selectionStart) ? inp.selectionStart : inp.value.length;
      const end = Number.isInteger(inp.selectionEnd) ? inp.selectionEnd : start;
      let next = inp.value;
      let caret = start;
      if (k === 'BS') {
        if (start !== end) { next = inp.value.slice(0, start) + inp.value.slice(end); caret = start; }
        else if (start > 0) { next = inp.value.slice(0, start - 1) + inp.value.slice(end); caret = start - 1; }
      } else {
        next = inp.value.slice(0, start) + k + inp.value.slice(end);
        caret = start + k.length;
      }
      inp.value = next; inp.focus({ preventScroll: true });
      if (typeof inp.setSelectionRange === 'function') inp.setSelectionRange(caret, caret);
      state.activeInputEl = inp;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      sfxClick();
    }));

    function openStationModal(stationId) {
      if (!state.unlockedStations[stationId]) { sfxError(); showToast(`Khu vực ${stationId} đang được giáo viên khóa!`, 'warn'); return; }
      sfxClick(); state.activeModalStation = stationId; state.activeInputEl = null;
      const st = STATIONS[stationId - 1];
      document.getElementById('modal-station-num').textContent = st.id;
      document.getElementById('modal-station-step').textContent = st.stepLabel;
      const stT = document.getElementById('modal-st-timer'); if (stT) stT.textContent = formatTime(state.stationTimers[stationId] || 0);
      const ptH = getScholarPortrait(st.id);
      document.getElementById('modal-station-title').innerHTML = `<span class="inline-flex items-center gap-2.5"><img src="${ptH.url}" onerror="this.onerror=null;this.src='${ptH.fallback}'" class="w-9 h-9 rounded-full object-cover object-top border-2 border-amber-400/80 shrink-0 bg-slate-800" alt="${st.npc.name}" /><span>${st.name} <span class="text-xs font-sans font-semibold text-amber-300/90">• ${st.npc.name}</span></span></span>`;
      document.getElementById('btn-modal-prev').disabled = stationId <= 1;
      document.getElementById('btn-modal-next').disabled = stationId >= 5;
      const body = document.getElementById('modal-body');
      if (stationId === 1) renderStation1(body); else if (stationId === 2) renderStation2(body);
      else if (stationId === 3) renderStation3(body); else if (stationId === 4) renderStation4(body); else renderStation5(body);
      document.getElementById('station-modal').classList.remove('hidden');
    }
    function closeStationModal() { state.activeModalStation = null; document.getElementById('station-modal').classList.add('hidden'); }
    function mentorBanner(key, name, quote) {
      return `<div class="flex items-center gap-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-400/35"><img src="${ART[key]}" alt="${name}" class="w-12 h-12 rounded-xl object-cover portrait-frame shrink-0" /><div><div class="text-xs font-bold text-amber-300">${name}</div><p class="text-xs text-slate-200 italic mt-0.5">"${quote}"</p></div></div>`;
    }

    function renderStation1(body) {
      const pws = [1,2,3,4,5,6,7,8,9,10];
      const en = state.lang === 'en';
      const opt = (attr, val, label, isOk, done) => `<button type="button" data-${attr}="${val}" class="p-2.5 rounded-xl border text-left font-bold cursor-pointer ${done && isOk ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">${label}</button>`;
      body.innerHTML = `${mentorBanner('napier', 'John Napier • Edinburgh 1614', en ? 'In 1614 there were no calculators. Can you multiply 32 × 16 using ONLY addition and this table?' : 'Năm 1614 chưa có máy tính. Em có thể tính 32 × 16 chỉ bằng phép CỘNG và bảng tra dưới đây không?')}
        <div class="p-3.5 rounded-2xl bg-slate-900 border border-slate-700 space-y-3 text-xs">
          <div class="font-bold uppercase text-sky-400">${en ? '1. Hands-on Challenge (No calculator)' : '1. Trải nghiệm Khởi động (Không đặt tính nhân)'}</div>
          <div class="overflow-x-auto"><table class="w-full text-center border-collapse text-[11px]"><thead><tr class="bg-slate-800"><th class="p-1.5 border border-slate-700 text-amber-300">n</th>${pws.map(p=>`<th class="p-1.5 border border-slate-700 text-amber-300">${p}</th>`).join('')}</tr></thead><tbody><tr><td class="p-1.5 border border-slate-700 text-emerald-300 font-bold"><span class="math">${mPow('2','n')}</span></td>${pws.map(p=>`<td class="p-1.5 border border-slate-700 text-slate-100 font-semibold">${Math.pow(2,p)}</td>`).join('')}</tr></tbody></table></div>
          <div class="space-y-1.5">
            <div class="text-slate-100">${en ? 'a) Look up the table: <strong>32 = 2^?</strong>' : 'a) Tra bảng: <strong>32 = 2^?</strong>'}</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${opt('s1a','w1','A. 2³', false, state.s1aDone)}${opt('s1a','w2','B. 2⁴', false, state.s1aDone)}${opt('s1a','ok','C. 2⁵', true, state.s1aDone)}${opt('s1a','w3','D. 2⁶', false, state.s1aDone)}
            </div>
            <div id="s1a-fb">${state.s1aDone ? '<span class="text-emerald-300">✅ Đúng!</span>' : ''}</div>
          </div>
          <div class="space-y-1.5">
            <div class="text-slate-100">${en ? 'b) Look up the table: <strong>16 = 2^?</strong>' : 'b) Tra bảng: <strong>16 = 2^?</strong>'}</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${opt('s1b','w1','A. 2²', false, state.s1bDone)}${opt('s1b','w2','B. 2³', false, state.s1bDone)}${opt('s1b','ok','C. 2⁴', true, state.s1bDone)}${opt('s1b','w3','D. 2⁵', false, state.s1bDone)}
            </div>
            <div id="s1b-fb">${state.s1bDone ? '<span class="text-emerald-300">✅ Đúng!</span>' : ''}</div>
          </div>
          ${state.s1aDone && state.s1bDone ? `
          <div class="space-y-1.5">
            <div class="text-slate-100">📓 ${en ? 'Work it out in your notebook, then fill in the final result: <strong>32 × 16 =</strong>' : 'Em làm ra vở rồi điền kết quả cuối cùng: <strong>32 × 16 =</strong>'}</div>
            <div class="flex flex-wrap items-center gap-2">
              <input id="s1-ans" type="text" placeholder="?" value="${state.s1Done ? '512' : ''}" class="w-24 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-400/60 text-amber-300 font-bold text-center" />
              <button id="btn-s1-check" type="button" class="px-3.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer">${en ? 'Check' : 'Kiểm tra'}</button>
            </div>
            <div id="s1-fb">${state.s1Done ? '<span class="text-emerald-300">✅ Đúng rồi!</span>' : ''}</div>
          </div>` : ''}
        </div>
        ${state.s1Done ? `
        <div class="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-400/40 space-y-2.5 text-xs">
          <div class="font-bold uppercase text-rose-300">${en ? '2. Hit the Wall! Now try multiplying with 10' : '2. Gặp nút thắt: Bây giờ thử tìm vị trí của số 10'}</div>
          <p class="text-slate-100">${en ? 'Using the same table, the exponent <strong>x</strong> with ' : 'Cũng dùng bảng trên, số mũ <strong>x</strong> sao cho '}<span class="math">${mPow('2','x')} = 10</span>${en ? ' satisfies:' : ' thỏa mãn:'}</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${opt('s1w','w1','A. x < 3', false, state.s1WallHit)}${opt('s1w','ok','B. 3 < x < 4', true, state.s1WallHit)}${opt('s1w','w2','C. x > 4', false, state.s1WallHit)}${opt('s1w','w3', en ? 'D. No such x' : 'D. Không tồn tại x', false, state.s1WallHit)}
          </div>
          <div id="s1-wfb">${state.s1WallHit ? `<div class="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-100 space-y-1.5 mt-1"><div><strong>${en ? 'Driving Question:' : 'Câu hỏi định hướng:'}</strong> ${en ? 'We know x exists between 3 and 4, so how do we name, denote, and compute this exponent x?' : 'Ta biết chắc có số thực x nằm giữa 3 và 4 để 2ˣ = 10 — vậy làm thế nào để gọi tên, ký hiệu và tính được số mũ x đó?'}</div><div class="py-1.5 px-3 rounded-lg bg-slate-950 text-center font-serif-title text-sm sm:text-base font-bold text-amber-300">${T('s1LessonTitle')}</div></div>` : ''}</div>
        </div>` : ''}
        ${state.s1WallHit ? `
        <div class="p-3.5 rounded-2xl bg-slate-900 border border-sky-500/35 space-y-2.5 text-xs">
          <div class="font-bold uppercase text-sky-300">${en ? '3. Set Your Own Goal First' : '3. Em tự nêu mục tiêu trước khi GV chốt'}</div>
          <p class="text-slate-300">${T('s1GoalAsk')}</p>
          <div class="flex gap-2">
            <input id="s1-custom-goal" type="text" value="${state.s1CustomGoal}" placeholder="${T('s1GoalPh')}" class="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white" />
            <button id="btn-s1-send-goal" type="button" class="px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold cursor-pointer">${T('btnSendGoal')}</button>
          </div>
          ${state.s1GoalDone ? `
          <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/40 space-y-1.5 mt-2">
            <div class="font-bold text-emerald-300">${T('notebookCue')} – Tên bài &amp; I. Mục tiêu:</div>
            <div>• <strong class="text-sky-300">${T('mustTag')}:</strong> ${T('must')}</div>
            <div>• <strong class="text-amber-300">${T('shouldTag')}:</strong> ${T('should')}</div>
            <div>• <strong class="text-violet-300">${T('couldTag')}:</strong> ${T('could')}</div>
            <div class="flex justify-end pt-1"><button id="btn-s1-go2" type="button" class="px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold cursor-pointer">${en ? 'Next: Station 2 →' : 'Đã ghi mục I → Sang Trạm 2 →'}</button></div>
          </div>` : ''}
        </div>` : ''}`;

      body.querySelectorAll('[data-s1a]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.s1a === 'ok') { state.s1aDone = true; sfxSuccess(); renderStation1(body); }
        else { sfxError(); recordWrongAttempt(); document.getElementById('s1a-fb').innerHTML = '<span class="text-rose-300">Chưa đúng — 32 nằm ở cột n nào trong bảng?</span>'; }
      }));
      body.querySelectorAll('[data-s1b]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.s1b === 'ok') { state.s1bDone = true; sfxSuccess(); renderStation1(body); }
        else { sfxError(); recordWrongAttempt(); document.getElementById('s1b-fb').innerHTML = '<span class="text-rose-300">Chưa đúng — 16 nằm ở cột n nào trong bảng?</span>'; }
      }));
      const chkBtn = document.getElementById('btn-s1-check');
      if (chkBtn) chkBtn.addEventListener('click', () => {
        const raw = document.getElementById('s1-ans').value.trim().toLowerCase().replace(/\s+/g, '');
        if (raw === '512' || raw === '2^9' || raw === '2⁹') {
          state.s1Done = true; sfxSuccess(); renderStation1(body);
        } else {
          state.s1Tries++; sfxError(); recordWrongAttempt();
          const fb = document.getElementById('s1-fb');
          if (state.s1Tries === 1) {
            fb.innerHTML = `<span class="text-rose-300">Chưa chính xác (em vừa nhập <strong>${raw || 'trống'}</strong>). Em đã chọn 32 = 2^? và 16 = 2^? ở câu a, b — từ hai số mũ đó, em suy ra 32 × 16 bằng cách nào? Làm ra vở rồi điền lại nhé!</span>`;
          } else {
            fb.innerHTML = `<span class="text-amber-200">Ví dụ mẫu: 8 × 4 = 2³ × 2² = 2⁵ = 32. Em làm tương tự ra vở với 32 × 16 rồi điền lại nhé!</span>`;
          }
        }
      });
      body.querySelectorAll('[data-s1w]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.s1w === 'ok') { state.s1WallHit = true; sfxSuccess(); renderStation1(body); }
        else { sfxError(); recordWrongAttempt(); document.getElementById('s1-wfb').innerHTML = '<span class="text-rose-300">So sánh 10 với 2³ và 2⁴ trong bảng xem 10 nằm giữa hai số nào?</span>'; }
      }));
      const sendBtn = document.getElementById('btn-s1-send-goal');
      if (sendBtn) sendBtn.addEventListener('click', () => {
        const g = document.getElementById('s1-custom-goal').value.trim();
        if (g.length < 4) { sfxError(); showToast(en ? 'Write a short "I can..." goal first!' : 'Hãy gõ 1 dòng "Em có thể..." trước khi gửi nhé!', 'warn'); return; }
        state.s1CustomGoal = g; state.s1GoalDone = true;
        sendStudentSignal(`🎯 Mục tiêu tự đặt: "${g}"`);
        markStationComplete(1); renderStation1(body);
      });
      const go2 = document.getElementById('btn-s1-go2');
      if (go2) go2.addEventListener('click', () => { closeStationModal(); startAutoPathToStation(2); });
    }

    function renderStation2(body) {
      const en = state.lang === 'en';
      const H2 = {
        q1: ['Phân số 1/5 có viết thành lũy thừa cơ số 5 được không?', 'Nhớ Bài 18: 1/aⁿ = a⁻ⁿ. Em áp dụng cho 1/5 xem được lũy thừa nào?', 'Ví dụ mẫu: 1/25 = 1/5² = 5⁻². Em áp dụng tương tự cho 1/5.'],
        q2: ['4 và 8 cùng là lũy thừa của số nào?', 'Viết lại hai vế theo cơ số chung đó rồi so sánh số mũ (làm ra vở).', 'Ví dụ mẫu: 8ˣ = 4 ⇔ 2³ˣ = 2² ⇔ 3x = 2 ⇔ x = 2/3. Em làm tương tự ra vở.'],
        q3: ['Thử thay x = −2 vào 2ˣ xem được bao nhiêu?', 'Khi x âm, 2ˣ là số dương hay số âm?', 'Ví dụ mẫu: 3ˣ = −9 — thử x = −2: 3⁻² = 1/9. Dấu của lũy thừa khi số mũ âm là gì? Em kết luận cho 2ˣ = −4.']
      };
      const CASES = [
        { id: 'q1', title: en ? 'Case 1: Fraction < 1' : 'Tình huống 1', expr: `${mPow('5','x')} = <span class="m-val">${mFrac('1','5')}</span>`, opts: [['w1','A. x = 5'],['w2','B. x = 1/5'],['ok','C. x = −1'],['w3', en ? 'D. No such x' : 'D. Không có x']] },
        { id: 'q2', title: en ? 'Case 2: Same base?' : 'Tình huống 2', expr: `${mPow('4','x')} = <span class="m-val">8</span>`, opts: [['w1','A. x = 2'],['ok','B. x = 3/2'],['w2','C. x = 1/2'],['w3','D. x = 3']] },
        { id: 'q3', title: en ? 'Case 3: Negative RHS' : 'Tình huống 3', expr: `${mPow('2','x')} = <span class="m-val">−4</span>`, opts: [['w1','A. x = −2'],['w2','B. x = 2'],['w3','C. x = −4'],['ok', en ? 'D. No real x' : 'D. Không có số thực x']] }
      ];
      const toBox = state.stationTimedOut[2] ? `<div class="p-3 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-100">${T('timeoutMsg')} <strong>Tóm tắt lõi:</strong> số mũ x có thể âm, có thể là phân số; nhưng lũy thừa luôn dương nên phương trình dạng aˣ = số âm vô nghiệm.</div>` : '';
      body.innerHTML = `${mentorBanner('apprentice', 'Jost Bürgi • Phòng Thí Nghiệm Số Mũ', en ? 'In Station 1 we saw integer exponents and 2ˣ = 10. Now test 3 special cases: can x be negative, fractional, or impossible?' : 'Ở Trạm 1 ta thấy số mũ nguyên và trường hợp 2ˣ = 10. Bây giờ thử 3 tình huống đặc biệt để xem khi nào tìm được x, khi nào KHÔNG!')}
        ${toBox}
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          ${CASES.map(c => `
          <div class="p-3.5 rounded-2xl bg-slate-900 border ${state.s2LimitsDone[c.id] ? 'border-emerald-400/60' : 'border-slate-700'} space-y-2.5">
            <div class="flex justify-between items-center"><span class="text-xs font-bold text-sky-300">${c.title}</span><button type="button" data-s2h="${c.id}" class="text-xs text-amber-300 cursor-pointer">${T('hintBtn')} (${state.s2Hints[c.id]}/3)</button></div>
            <div class="math math-lg text-center py-1">${c.expr}</div>
            ${state.s2Hints[c.id]>0?`<div class="text-xs text-amber-200 bg-amber-500/10 p-2 rounded-lg">${H2[c.id][state.s2Hints[c.id]-1]}</div>`:''}
            <div class="grid grid-cols-2 gap-1.5">
              ${c.opts.map(([v, label]) => `<button type="button" data-s2q="${c.id}" data-s2v="${v}" class="p-2 rounded-lg border font-bold cursor-pointer ${state.s2LimitsDone[c.id] && v==='ok' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">${label}</button>`).join('')}
            </div>
            <div id="s2-${c.id}-fb">${state.s2LimitsDone[c.id]?'<span class="text-emerald-300 font-semibold">✅ Đúng!</span>':''}</div>
          </div>`).join('')}
        </div>
        <div class="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/40 space-y-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-bold text-sky-300">🔬 Thí nghiệm trực quan: Kéo số mũ x (từ −10 đến 4) xem 2ˣ có bao giờ ≤ 0 không?</span>
            <span id="s2-slider-val" class="px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-400/50 font-mono font-extrabold text-amber-300">2^(−2) = 1/4 = 0,25 &gt; 0</span>
          </div>
          <input id="s2-exp-slider" type="range" min="-10" max="4" step="1" value="${state.s2SliderX}" class="w-full accent-sky-400 cursor-pointer" />
          <div class="flex justify-between text-[10px] text-slate-400 font-mono"><span>x = −10 (1/1024 ≈ 0,00098)</span><span>x = 0 (1)</span><span>x = 4 (16)</span></div>
          <div id="s2-slider-note" class="text-[11px] text-emerald-200">💡 Dù kéo x âm tới −10, giá trị 2ˣ vẫn <strong>luôn dương (&gt; 0)</strong> — không bao giờ chạm 0 hay âm!</div>
        </div>
        <div class="flex justify-end pt-1"><button id="btn-s2-next" type="button" class="px-5 py-2.5 rounded-xl bg-violet-500 text-white font-bold cursor-pointer">${en ? 'Next: Station 3 (Join Lab) →' : (state.classPlanMode === 'B' ? 'Sang Trạm 3: Chuẩn hóa định nghĩa →' : 'Sang Trạm 3: Ghép Lab & Chuẩn hóa →')}</button></div>`;

      const chk = () => { if (state.s2LimitsDone.q1 && state.s2LimitsDone.q2 && state.s2LimitsDone.q3) { state.s2Pair1Done = true; awardBadge('observer'); markStationComplete(2); } };
      body.querySelectorAll('[data-s2h]').forEach(b => b.addEventListener('click', () => { const k=b.dataset.s2h; state.s2Hints[k]=Math.min(3,(state.s2Hints[k]||0)+1); sfxClick(); renderStation2(body); }));
      body.querySelectorAll('[data-s2q]').forEach(btn => btn.addEventListener('click', () => {
        const q = btn.dataset.s2q;
        if (btn.dataset.s2v === 'ok') { state.s2LimitsDone[q] = true; if (q === 'q3') awardBadge('hypothesizer'); sfxSuccess(); chk(); renderStation2(body); }
        else { sfxError(); recordWrongAttempt(); document.getElementById(`s2-${q}-fb`).innerHTML = '<span class="text-rose-300">Chưa đúng — em thử lại hoặc bấm 💡 Gợi ý ở góc trên nhé!</span>'; }
      }));
      const s2Sl = document.getElementById('s2-exp-slider');
      const updateS2Slider = (xv) => {
        state.s2SliderX = xv;
        const valEl = document.getElementById('s2-slider-val');
        const noteEl = document.getElementById('s2-slider-note');
        const num = Math.pow(2, xv);
        const disp = xv < 0 ? `2^(${xv}) = 1/${Math.pow(2, -xv)} ≈ ${num < 0.01 ? num.toFixed(5).replace('.',',') : Number(num.toFixed(4)).toString().replace('.',',')} > 0` : `2^${xv} = ${num} > 0`;
        if (valEl) valEl.textContent = disp;
        if (noteEl) noteEl.innerHTML = xv <= -6 ? '🎯 Rất nhỏ (gần sát 0) nhưng <strong>vẫn dương (&gt; 0)</strong>! Đó là lí do không tồn tại lôgarit của số 0 và số âm.' : '💡 Dù kéo x âm tới −10, giá trị 2ˣ vẫn <strong>luôn dương (&gt; 0)</strong> — không bao giờ chạm 0 hay âm!';
      };
      if (s2Sl) { updateS2Slider(state.s2SliderX); s2Sl.addEventListener('input', (e) => updateS2Slider(Number(e.target.value))); }
      document.getElementById('btn-s2-next').addEventListener('click', () => { closeStationModal(); startAutoPathToStation(3); });
    }

    function renderStation3(body) {
      const bDispHtml = state.s3ConvExp < 0 ? mFrac('1', String(Math.pow(state.s3ConvBase, -state.s3ConvExp))) : String(Math.pow(state.s3ConvBase, state.s3ConvExp));
      body.innerHTML = `${mentorBanner('napier', 'Đài Hỗn Thiên Nghi • Chuẩn Hóa SGK', 'Hãy đề xuất ký hiệu cho số mũ x trước khi chuẩn hóa định nghĩa Logarit!')}
        <div class="p-3.5 rounded-2xl bg-slate-900 border border-violet-500/35 flex flex-wrap gap-2">
          <input id="s3-prop" type="text" placeholder="Đề xuất ký hiệu cho x..." value="${state.s3PropDraft || state.s3ProposedName}" class="flex-1 min-w-[170px] px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs" />
          <button id="btn-s3-prop" type="button" class="px-3.5 py-1.5 rounded-xl bg-violet-500 text-white font-bold text-xs cursor-pointer">Lưu đề xuất</button>
          <div id="s3-prop-fb" class="w-full text-xs text-emerald-300">${state.s3ProposedDone?`✅ Đã lưu "${state.s3ProposedName}"!`:''}</div>
        </div>
        <div class="p-4 rounded-2xl bg-slate-900 border border-amber-400/50 space-y-3 text-center">
          <div class="text-xs font-bold text-amber-300">CHUẨN HÓA SGK TOÁN 11 KẾT NỐI TRI THỨC</div>
          <div class="math math-xl">${mLog('a','b')} = <span class="m-exp">x</span> &nbsp;⇔&nbsp; ${mPow('a','x')} = <span class="m-val">b</span></div>
          <div class="text-sm text-amber-200 font-semibold">${state.s3CondDone ? `Điều kiện xác định: <strong class="text-sky-300">a &gt; 0, a ≠ 1</strong> và <strong class="text-emerald-300">b &gt; 0</strong>` : `Thử đổi sang dạng mũ: trong 4 biểu thức dưới đây, CHỈ CÓ 1 biểu thức tìm được số thực x — em chọn biểu thức nào?`}</div>
          <div class="grid grid-cols-2 gap-3 text-left">
            <div><label class="text-xs">Cơ số a = <strong id="s3-la" class="text-sky-300">${state.s3ConvBase}</strong></label><input id="s3-ra" type="range" min="2" max="5" value="${state.s3ConvBase}" class="w-full accent-sky-400" /></div>
            <div><label class="text-xs">Số mũ x = <strong id="s3-lx" class="text-amber-300">${state.s3ConvExp}</strong></label><input id="s3-rx" type="range" min="-2" max="4" value="${state.s3ConvExp}" class="w-full accent-amber-400" /></div>
          </div>
          <div id="s3-conv" class="py-2 rounded-xl bg-slate-950 math math-lg">${mPow(state.s3ConvBase, state.s3ConvExp)} = <span class="m-val">${bDispHtml}</span> &nbsp;⇔&nbsp; ${mLog(state.s3ConvBase, bDispHtml)} = <span class="m-exp">${state.s3ConvExp}</span></div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" data-cond="n1" class="s3-c p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"><span class="math">${mLog('1','5')}</span></button>
            <button type="button" data-cond="n2" class="s3-c p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"><span class="math">${mLog('2','(−8)')}</span></button>
            <button type="button" data-cond="ok" class="s3-c p-2 rounded-lg cursor-pointer ${state.s3CondDone ? 'bg-emerald-500/20 border border-emerald-400' : 'bg-slate-800 hover:bg-slate-700'}"><span class="math">${mLog(mFrac('1','2'),'4')}</span></button>
            <button type="button" data-cond="n3" class="s3-c p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"><span class="math">${mLog('3','0')}</span></button>
          </div>
          <div id="s3-cfb" class="text-xs">${state.s3CondDone?'<span class="text-emerald-300">✅ Chính xác: cơ số 1/2 thỏa mãn a &gt; 0, a ≠ 1 và b = 4 &gt; 0!</span>':''}</div>
          ${state.s3CondDone ? `
          <div class="p-3 rounded-xl bg-slate-950/90 border border-amber-400/35 text-left space-y-1.5 text-xs">
            <div class="font-bold text-amber-300">${T('notebookCue')} – II. Nội dung (Mục 1 SGK KNTT):</div>
            <div>1. Định nghĩa: <span class="math">${mLog('a','M')} = α ⇔ ${mPow('a','α')} = M</span> &nbsp;(ĐK: <strong>0 &lt; a ≠ 1, M &gt; 0</strong>).</div>
            <div>2. 4 tính chất suy trực tiếp từ định nghĩa: <span class="math">${mLog('a','1')} = 0</span> • <span class="math">${mLog('a','a')} = 1</span> • <span class="math">${mPow('a', mLog('a','M'))} = M</span> • <span class="math">${mLog('a', mPow('a','α'))} = α</span>.</div>
          </div>
          <div class="p-3 rounded-xl bg-slate-900 border border-sky-500/35 text-left space-y-2">
            <div class="text-xs font-bold text-sky-300">Kiểm tra nhanh Đúng / Sai (dùng định nghĩa và 4 tính chất ở khung ghi vở để kiểm tra từng mệnh đề — làm ra vở trước khi chọn):</div>
            ${[['t1', `${mLog('2','8')} = 4`, 's'], ['t2', `${mLog('5','1')} = 1`, 's'], ['t3', `${mLog('3','9')} = 2`, 'd']].map(([id, stmt, ans]) => `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="math math-lg">${stmt}</span>
              <span class="flex gap-1.5">
                <button type="button" data-tf="${id}" data-tfv="d" class="px-3 py-1.5 rounded-lg border font-bold text-xs cursor-pointer ${state.s3Tf[id] && ans==='d' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">Đúng</button>
                <button type="button" data-tf="${id}" data-tfv="s" class="px-3 py-1.5 rounded-lg border font-bold text-xs cursor-pointer ${state.s3Tf[id] && ans==='s' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">Sai</button>
              </span>
            </div>`).join('')}
            <div id="s3-tf-fb" class="text-xs">${state.s3Tf.t1 && state.s3Tf.t2 && state.s3Tf.t3 ? '<span class="text-emerald-300">✅ Đúng cả 3!</span>' : ''}</div>
          </div>` : ''}
          <div class="flex justify-end"><button id="btn-s3-next"  type="button" class="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer">Mở Nhiệm vụ 4: Giảng Đường Phân Hóa →</button></div>
        </div>`;
      const s3Check = () => { if (state.s3ProposedDone && state.s3CondDone && state.s3Tf.t1 && state.s3Tf.t2 && state.s3Tf.t3) markStationComplete(3); };
      document.getElementById('btn-s3-prop').addEventListener('click', () => { const v=document.getElementById('s3-prop').value.trim(); if(!v)return; state.s3ProposedName=v; state.s3ProposedDone=true; state.s3PropDraft=v; awardBadge('hypothesizer'); document.getElementById('s3-prop-fb').textContent=`✅ Đã lưu "${v}"!`; s3Check(); });
      document.getElementById('s3-prop').addEventListener('input', (e) => { state.s3PropDraft = e.target.value; });
      const upd = () => {
        const a=Number(document.getElementById('s3-ra').value), x=Number(document.getElementById('s3-rx').value);
        state.s3ConvBase=a; state.s3ConvExp=x; document.getElementById('s3-la').textContent=a; document.getElementById('s3-lx').textContent=x;
        const d = x<0?mFrac('1', String(Math.pow(a,-x))):String(Math.pow(a,x));
        document.getElementById('s3-conv').innerHTML=`${mPow(a, x)} = <span class="m-val">${d}</span> &nbsp;⇔&nbsp; ${mLog(a, d)} = <span class="m-exp">${x}</span>`;
      };
      document.getElementById('s3-ra').addEventListener('input', upd); document.getElementById('s3-rx').addEventListener('input', upd);
      body.querySelectorAll('.s3-c').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.cond === 'ok') { state.s3CondDone = true; awardBadge('generalizer'); s3Check(); renderStation3(body); }
        else { sfxError(); recordWrongAttempt(); document.getElementById('s3-cfb').innerHTML = '<span class="text-rose-300">Chưa đúng — thử đổi biểu thức em chọn sang dạng mũ xem có tìm được số thực x không? Chú ý cơ số và số trong log.</span>'; }
      }));
      body.querySelectorAll('[data-tf]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.dataset.tf, correct = { t1: 's', t2: 's', t3: 'd' }[id];
        if (btn.dataset.tfv === correct) { state.s3Tf[id] = true; sfxSuccess(); s3Check(); renderStation3(body); }
        else { sfxError(); recordWrongAttempt(); document.getElementById('s3-tf-fb').innerHTML = '<span class="text-rose-300">Chưa đúng — đối chiếu lại 4 tính chất ở khung ghi vở phía trên nhé!</span>'; }
      }));
      document.getElementById('btn-s3-next').addEventListener('click', () => {
        const pv = (document.getElementById('s3-prop').value || state.s3PropDraft || '').trim();
        if (pv && !state.s3ProposedDone) { state.s3ProposedName = pv; state.s3ProposedDone = true; awardBadge('hypothesizer'); s3Check(); }
        if (!state.completedStations[3]) { showToast('Hoàn thành Trạm 3 trước nhé: lưu đề xuất ký hiệu, chọn biểu thức đúng và kiểm tra Đúng/Sai!', 'warn'); return; }
        closeStationModal(); startAutoPathToStation(4, state.adaptiveTier === 'support' ? 'basic' : 'focus');
      });
    }

    function renderStation4(body) {
      recomputeAdaptiveTier();
      // Show ONLY the tabs relevant to the student's adaptive tier (plus an optional self-select toggle!)
      const visibleTabs = [];
      if (state.adaptiveTier === 'support' || state.manualOverrideAllTabs) visibleTabs.push({ id: 'basic', label: '🌱 Hỗ trợ (Cơ bản)' });
      visibleTabs.push({ id: 'focus', label: '★ Chính: Trọng tâm' });
      visibleTabs.push({ id: 'trap', label: state.classPlanMode === 'B' ? '🎯 Đố cả lớp' : '🎯 Đố Lab khác' });
      if (state.adaptiveTier === 'advanced' || state.manualOverrideAllTabs) {
        visibleTabs.push({ id: 'advanced', label: '🚀 Nâng cao' });
        visibleTabs.push({ id: 'debate', label: '🌍 Phản biện & Liên VH' });
      }
      if (!visibleTabs.some(t => t.id === state.practiceTab)) state.practiceTab = visibleTabs[0].id;

      body.innerHTML = `${mentorBanner('briggs', 'Adriaan Vlacq • Giảng Đường Phân Hóa (Cá nhân 1 máy)', (state.classPlanMode === 'B' ? 'Mỗi em luyện tập đúng mức của riêng mình trên máy cá nhân; xong phần luyện tập thì sang tab Đố cả lớp để tạo câu bẫy!' : 'Mỗi em luyện tập đúng mức của riêng mình trên máy cá nhân; xong phần luyện tập thì sang tab Đố Lab khác để cùng nhóm tạo câu bẫy!'))}
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">${visibleTabs.map(t => `<button type="button" data-p-tab="${t.id}" class="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${state.practiceTab===t.id?'bg-amber-400 text-slate-950':'bg-slate-800 text-slate-300'}">${t.label}</button>`).join('')}</div>
          <button id="btn-toggle-all-tiers" type="button" class="text-[11px] text-sky-300 hover:underline cursor-pointer">${state.manualOverrideAllTabs ? 'Thu gọn theo gợi ý thích ứng' : 'Tự chọn mức khác ▾'}</button>
        </div>
        <div id="s4-tab-content" class="space-y-3"></div>`;

      body.querySelectorAll('[data-p-tab]').forEach(btn => btn.addEventListener('click', () => { sfxClick(); state.practiceTab = btn.dataset.pTab; renderStation4(body); }));
      document.getElementById('btn-toggle-all-tiers').addEventListener('click', () => { state.manualOverrideAllTabs = !state.manualOverrideAllTabs; sfxClick(); renderStation4(body); });

      const el = document.getElementById('s4-tab-content');
      if (state.practiceTab === 'basic') renderS4Basic(el); else if (state.practiceTab === 'focus') renderS4Focus(el); else if (state.practiceTab === 'trap') renderS4Trap(el); else if (state.practiceTab === 'advanced') renderS4Advanced(el); else renderS4Debate(el);
    }

    function renderS4Basic(el) {
      const items = [
        { id: 'b1', expr: mLog('2', '16'), opts: [['w1','A. 2'],['w2','B. 3'],['ok','C. 4'],['w3','D. 8']], hints: ['2 mũ mấy bằng 16?', 'Viết dãy lũy thừa cơ số 2 ra vở: 2, 4, 8, ... rồi đối chiếu.', 'Ví dụ mẫu: log₂8 = 3 vì 2³ = 8. Em làm tương tự.'] },
        { id: 'b2', expr: mLog('3', '9'), opts: [['ok','A. 2'],['w1','B. 3'],['w2','C. 9'],['w3','D. 1/2']], hints: ['3 mũ mấy bằng 9?', 'Nhân 3 liên tiếp ra vở: 3¹ = 3, 3² = ?, 3³ = 27 — số nào bằng 9?', 'Ví dụ mẫu: log₃27 = 3 vì 3³ = 27. Em làm tương tự.'] },
        { id: 'b3', expr: mLog('10', '1000'), opts: [['w1','A. 2'],['ok','B. 3'],['w2','C. 4'],['w3','D. 100']], hints: ['10 mũ mấy bằng 1000?', 'Đếm số chữ số 0: 10¹ = 10, 10² = 100, vậy 1000 = 10^?', 'Ví dụ mẫu: log₁₀100 = 2 vì 10² = 100. Em làm tương tự.'] },
        { id: 'b4', expr: mLog('5', '1'), opts: [['w1','A. 1'],['w2','B. 5'],['ok','C. 0'],['w3','D. −1']], hints: ['5 mũ mấy bằng 1?', 'Nhớ tính chất: a⁰ = 1 với mọi a ≠ 0.', 'Ví dụ mẫu: log₇1 = 0 vì 7⁰ = 1. Em làm tương tự.'] }
      ];
      el.innerHTML = `<div class="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200"><strong>Bảng tra hỗ trợ:</strong> 2¹ = 2 &nbsp;•&nbsp; 2² = 4 &nbsp;•&nbsp; 2³ = 8 &nbsp;•&nbsp; 3¹ = 3 &nbsp;•&nbsp; 3³ = 27 &nbsp;•&nbsp; 5¹ = 5 &nbsp;•&nbsp; 5² = 25 &nbsp;•&nbsp; 10¹ = 10 &nbsp;•&nbsp; 10² = 100</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${items.map(it => {
          const solved = state.s4BasicSolved[it.id], h = state.s4BasicHintLevel[it.id] || 0;
          return `<div class="p-3.5 rounded-xl bg-slate-900 border ${solved?'border-emerald-500/50':'border-slate-700'} space-y-2"><div class="flex justify-between items-center"><div class="math math-lg">${it.expr} = <span class="m-exp">?</span></div>${solved?'✅':''}</div><div class="grid grid-cols-2 gap-1.5">${it.opts.map(([v, label]) => `<button type="button" data-bq="${it.id}" data-bv="${v}" class="p-2 rounded-lg border font-bold text-xs cursor-pointer ${solved && v==='ok' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">${label}</button>`).join('')}</div><button type="button" data-hb="${it.id}" class="text-[11px] text-amber-300 cursor-pointer">💡 Gợi ý (${h}/3 – miễn phí)</button>${h>0?`<div class="text-xs text-amber-200">${it.hints[h-1]}</div>`:''}</div>`;
        }).join('')}</div>`;
      el.querySelectorAll('[data-bq]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.dataset.bq;
        if (btn.dataset.bv === 'ok') { state.s4BasicSolved[id]=true; sfxSuccess(); if(Object.keys(state.s4BasicSolved).length>=3)markStationComplete(4); renderS4Basic(el); }
        else { sfxError(); recordWrongAttempt(); }
      }));
      el.querySelectorAll('[data-hb]').forEach(btn => btn.addEventListener('click', () => { if(!state.teacherHintsEnabled)return; const id=btn.dataset.hb; state.s4BasicHintLevel[id]=Math.min(3,(state.s4BasicHintLevel[id]||0)+1); sfxClick(); renderS4Basic(el); }));
    }

    function renderS4Focus(el) {
      el.innerHTML = `<div class="space-y-3">${FOCUS_TASKS.map(t => {
        const st = state.s4FocusState[t.id];
        return `<div class="p-3.5 rounded-xl bg-slate-900 border ${st.solved?'border-emerald-500/50':'border-slate-700'} space-y-2.5">
          <div class="flex justify-between items-center"><div class="math math-lg">${t.exprHtml} = <span class="m-exp">x</span></div><button type="button" data-fh="${t.id}" class="text-xs text-amber-300 cursor-pointer">💡 Gợi ý (${st.hintLevel}/3)</button></div>
          ${st.hintLevel>0?`<div class="text-xs text-amber-200">${t.hints[st.hintLevel-1]}</div>`:''}
          <div class="text-[11px] text-slate-300">📓 Làm ra vở trước: viết dạng mũ, đưa về cùng cơ số, rồi điền x dự đoán.</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input id="fe-${t.id}" type="text" placeholder="1. ${t.expPlaceholder}" value="${st.expForm}" class="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sky-200 text-xs" />
            <input id="fg-${t.id}" type="text" placeholder="2. ${t.guessPlaceholder}" value="${st.guess}" class="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-bold text-xs" />
            <div class="flex gap-1.5">
              <button type="button" data-fs="${t.id}" class="flex-1 px-2.5 py-2 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">Dự đoán</button>
              <button type="button" data-fc="${t.id}" ${st.calcUnlocked?'':'disabled'} class="px-3 py-2 rounded-lg text-xs font-bold ${st.calcUnlocked?'bg-emerald-500 text-slate-950 cursor-pointer':'bg-slate-800 text-slate-500'}">${st.calcUnlocked?'🧮 Check':'🔒'}</button>
            </div>
          </div>
          <div id="ffb-${t.id}" class="text-xs">${st.solved?`<span class="text-emerald-300">✅ Chính xác: x = ${t.answer}</span>`:''}</div>
        </div>`;
       }).join('')}</div>
         ${Object.values(state.s4FocusState).some(s => s.calcUnlocked) ? `<div class="p-3.5 rounded-xl bg-sky-500/10 border border-sky-400/40 space-y-2.5">
           <div class="font-bold text-sky-300">🧮 Máy tính lôgarit cơ số bất kỳ (kiểm tra lại dự đoán)</div>
           <div class="flex flex-wrap gap-2 items-end">
             <label class="text-xs text-slate-300">Cơ số a<input id="s4-log-a" type="text" inputmode="decimal" class="w-24 block mt-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white" /></label>
             <label class="text-xs text-slate-300">Số b<input id="s4-log-b" type="text" inputmode="decimal" placeholder="8 hoặc 1/27" class="w-28 block mt-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white" /></label>
             <button id="btn-s4-log-calc" type="button" class="px-3 py-2 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs cursor-pointer">Tính</button>
             <div id="s4-log-result" class="text-sm font-bold py-2" aria-live="polite"></div>
           </div>
         </div>` : '<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">🔒 Máy tính lôgarit cơ số bất kỳ sẽ mở sau khi em viết dạng mũ và dự đoán x ở ít nhất 1 câu.</div>'}`;
      const calcBtn = document.getElementById('btn-s4-log-calc');
      if (calcBtn) calcBtn.addEventListener('click', () => {
        const num = (id) => { const m = document.getElementById(id).value.trim().replace(/[−–]/g, '-').replace(/,/g, '.').match(/^(-?\d*\.?\d+)(?:\/(-?\d*\.?\d+))?$/); return m ? Number(m[1]) / (m[2] === undefined ? 1 : Number(m[2])) : NaN; };
        const a = num('s4-log-a'), b = num('s4-log-b'), out = document.getElementById('s4-log-result');
        let err = '';
        if (!Number.isFinite(a) || !Number.isFinite(b)) err = 'Nhập số cho cả a và b (ví dụ 8; 0,5; 1/27).';
        else if (a <= 0) err = 'Cơ số a phải lớn hơn 0.';
        else if (a === 1) err = 'Cơ số a phải khác 1.';
        else if (b <= 0) err = 'Số b phải lớn hơn 0.';
        const v = Math.log(b) / Math.log(a), r = Math.round(v * 1e4) / 1e4;
        out.className = `text-sm font-bold py-2 ${err ? 'text-rose-300' : 'text-emerald-300'}`;
        out.textContent = err || `${Math.abs(v - r) < 1e-9 ? '=' : '≈'} ${String(r).replace('-', '−').replace('.', ',')}`;
      });
      el.querySelectorAll('[data-fh]').forEach(b => b.addEventListener('click', () => { state.s4FocusState[b.dataset.fh].hintLevel=Math.min(3,state.s4FocusState[b.dataset.fh].hintLevel+1); sfxClick(); renderS4Focus(el); }));
      el.querySelectorAll('[data-fs]').forEach(b => b.addEventListener('click', () => {
        const id=b.dataset.fs, ev=document.getElementById(`fe-${id}`).value.trim(), gv=document.getElementById(`fg-${id}`).value.trim();
        const tt = FOCUS_TASKS.find(x=>x.id===id);
        if (ev.length<4 || !gv) { sfxError(); showToast('Viết dạng mũ & dự đoán x trước khi mở máy tính!', 'warn'); return; }
        if (!ev.includes(String(tt.base)) || !(ev.includes('x') || ev.includes('^'))) { sfxError(); showToast('Viết dạng mũ thật nhé: cơ số^số mũ = giá trị (dạng a^x = b)!', 'warn'); return; }
        state.s4FocusState[id].expForm=ev; state.s4FocusState[id].guess=gv; state.s4FocusState[id].calcUnlocked=true; sfxClick(); renderS4Focus(el);
      }));
      el.querySelectorAll('[data-fc]').forEach(b => b.addEventListener('click', () => {
        const id=b.dataset.fc, t=FOCUS_TASKS.find(x=>x.id===id), st=state.s4FocusState[id];
        const norm=st.guess.replace(/\s+/g,'').replace(',','.'), comp=Math.log(t.val)/Math.log(t.base);
        addDCLog(`${state.playerName} kiểm chứng ${id.toUpperCase()} sau dự đoán "${st.guess}" (${st.expForm}).`);
        if (t.acceptedAns.includes(norm) || Math.abs(Number(norm)-comp)<1e-6) {
          st.solved=true; awardBadge('verifier'); markStationComplete(4); sfxSuccess();
          recomputeAdaptiveTier(); renderStation4(document.getElementById('modal-body'));
        } else { sfxError(); recordWrongAttempt(); document.getElementById(`ffb-${id}`).innerHTML=`<span class="text-rose-300">Chưa khớp — em kiểm tra lại bước đưa về cùng cơ số ở vở rồi dự đoán lại nhé!</span>`; }
      }));
    }

    function renderS4Trap(el) {
      const labName = state.myLab ? state.myLab.name : `${state.playerName} (Độc lập)`;
      el.innerHTML = `<div class="space-y-3 text-xs">
        <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/40 space-y-2.5">
          <div class="font-bold text-amber-300">🎯 Tự tạo 1 "Câu bẫy Logarit" để đố Lab khác</div>
          <p class="text-slate-300">Gài bẫy điều kiện <strong class="text-sky-300">a &gt; 0, a ≠ 1, b &gt; 0</strong> hoặc cách đổi mũ ↔ logarit rồi gửi sang Hội Đồng Công Bố để nhóm khác phản biện!</p>
          <input id="trap-stmt" type="text" placeholder="Gõ phát biểu của Lab em (dạng: log_a(b) = ... — Đúng hay Sai?)" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white" />
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select id="trap-ans" class="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-bold"><option value="Sai">Đáp án thật: SAI (Có bẫy)</option><option value="Đúng">Đáp án thật: ĐÚNG</option></select>
            <input id="trap-exp" type="text" placeholder="Giải thích ngắn gọn của Lab bạn..." class="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-emerald-200" />
          </div>
          <div class="flex justify-between items-center">
            <span class="text-[11px] text-slate-400">Gửi dưới tên: <strong class="text-white">${escapeHtml(labName)}</strong></span>
            <button id="btn-send-trap" type="button" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold cursor-pointer">Gửi đố Hội Đồng →</button>
          </div>
        </div>
        <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div class="font-bold text-sky-300">Danh sách câu bẫy các Lab đang đố nhau (${state.peerTraps.length})</div>
          ${state.peerTraps.map(tr => `<div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800"><div class="text-[11px] text-amber-300 font-bold">${escapeHtml(tr.lab)}</div><div class="text-slate-100 mt-0.5">${escapeHtml(tr.stmt)}</div><div class="text-[11px] text-slate-400 mt-0.5">Đáp án sẽ được GV hiện sau khi lớp phản biện.</div></div>`).join('')}
        </div>
      </div>`;
      document.getElementById('btn-send-trap').addEventListener('click', () => {
        const stmt = document.getElementById('trap-stmt').value.trim();
        const ans = document.getElementById('trap-ans').value;
        const exp = document.getElementById('trap-exp').value.trim();
        if (stmt.length < 6 || exp.length < 4) { sfxError(); showToast('Hãy nhập đủ phát biểu câu bẫy và giải thích nhé!', 'warn'); return; }
        const myTrap = { lab: labName, stmt, answer: ans, explain: exp };
        state.peerTraps.unshift(myTrap); const trapRes = shareTrap(myTrap);
        state.myTrapSubmitted = true;
        awardBadge('corrector');
        sfxSuccess(); showToast(trapRes === 'sent' ? '🎯 Đã gửi câu bẫy lên Hội Đồng & Phòng GV!' : (trapRes === 'queued' ? '📡 Đã lưu câu bẫy — có mạng sẽ tự gửi tới GV.' : '🎯 Đã lưu câu bẫy trên máy em (đang học độc lập).'), 'success');
        updateHUD(); renderS4Trap(el);
      });
    }

    function renderS4Advanced(el) {
      el.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div class="p-3.5 rounded-xl bg-slate-900 border border-violet-500/35 space-y-2.5">
          <div class="font-bold text-violet-300">1. Ước lượng không bấm máy (Could)</div>
          <div class="flex items-center gap-2"><input id="adv-l" type="text" placeholder="?" value="${state.s4AdvEstDone?2:''}" class="w-11 px-1.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-bold text-center" /><span class="math">&lt; ${mLog('3','20')} &lt;</span><input id="adv-h" type="text" placeholder="?" value="${state.s4AdvEstDone?3:''}" class="w-11 px-1.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-bold text-center" /><button id="btn-adv-e" type="button" class="px-2.5 py-1.5 rounded bg-violet-500 text-white font-bold cursor-pointer">Nộp</button></div>
          ${state.s4AdvEstDone?'<div class="text-emerald-300">✅ Vì 3² = 9 &lt; 20 &lt; 27 = 3³!</div>':''}
        </div>
        <div class="p-3.5 rounded-xl bg-slate-900 border border-violet-500/35 space-y-2.5">
          <div class="font-bold text-violet-300">2. Vận dụng 4 tính chất Mục 1 SGK (Luyện tập 1)</div>
          <div>Tính nhanh: <span class="math math-lg">${mPow('3', mLog('3','7'))} + ${mLog('2', mPow('2','5'))} − ${mLog('5','1')}</span></div>
          <div class="flex gap-2"><input id="adv-prop" type="text" placeholder="Nhập kết quả..." value="${state.s4PropSolved?'12':''}" class="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-bold" /><button id="btn-adv-prop" type="button" class="px-3 py-1.5 rounded bg-violet-500 text-white font-bold cursor-pointer">Nộp</button></div>
          ${state.s4PropSolved?'<div class="text-emerald-300">✅ Chính xác: 7 + 5 − 0 = 12!</div>':''}
        </div>
      </div>
      <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300"><strong class="text-amber-300">${T('notebookCue')} – III. Luyện tập:</strong> Trình bày tự luận các câu vừa làm vào vở (ghi rõ bước dạng mũ trước khi kết luận).</div>`;
      document.getElementById('btn-adv-e').addEventListener('click', () => { if(Number(document.getElementById('adv-l').value)===2 && Number(document.getElementById('adv-h').value)===3) { state.s4AdvEstDone=true; awardBadge('hypothesizer'); markStationComplete(4); renderS4Advanced(el); } else { sfxError(); recordWrongAttempt(); } });
      document.getElementById('btn-adv-prop').addEventListener('click', () => { if(document.getElementById('adv-prop').value.trim()==='12') { state.s4PropSolved=true; awardBadge('prover'); markStationComplete(4); renderS4Advanced(el); } else { sfxError(); recordWrongAttempt(); showToast('Gợi ý: a^(log_a M) = M, log_a(a^α) = α và log_a 1 = 0!', 'warn'); } });
    }

    function renderS4Debate(el) {
      const debates = [
        { id: 'd1', stmt: `<span class="math">${mLog('1','5')} = 5</span> vì 1⁵ = 5.`, isTrue: false, why: 'Sai! Cơ số a phải khác 1, và 1⁵ = 1 ≠ 5.' },
        { id: 'd2', stmt: `<span class="math">${mLog('2','(−4)')}</span> không tồn tại trong tập số thực.`, isTrue: true, why: 'Đúng! Vì 2ˣ > 0 với mọi x thực.' },
        { id: 'd3', stmt: `Với mọi a > 0, a ≠ 1 thì <span class="math">${mLog('a','1')} = 0</span>.`, isTrue: true, why: 'Đúng! Vì a⁰ = 1.' }
      ];
      el.innerHTML = `<div class="space-y-2 text-xs">${debates.map(d => `<div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center gap-2"><span>${d.stmt}</span><div class="flex gap-1 shrink-0"><button type="button" data-deb="${d.id}" data-v="true" class="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-200 font-bold cursor-pointer">Đúng</button><button type="button" data-deb="${d.id}" data-v="false" class="px-2.5 py-1 rounded bg-rose-500/20 text-rose-200 font-bold cursor-pointer">Sai</button></div></div>${state.s4DebateSolved[d.id]==='ok'?`<div class="px-2 text-emerald-300">${d.why}</div>`:state.s4DebateSolved[d.id]==='h'?`<div class="px-2 text-rose-300">Chưa đúng — em đối chiếu lại định nghĩa và điều kiện ở Trạm 3 nhé!</div>`:''}`).join('')}</div>
        <div class="p-3.5 rounded-xl bg-slate-900 border border-sky-500/35 space-y-2 text-xs"><div class="font-bold text-sky-300">🌍 Thư Liên văn hóa gửi Henry Briggs (London)</div><textarea id="s4-im" rows="2" placeholder="Dear Henry Briggs, I would like to share what I learned about logarithms..." class="w-full p-2 rounded bg-slate-950 border border-slate-700">${state.s4InterculturalMsg}</textarea><div class="flex justify-between"><button id="btn-s4-im" type="button" class="px-3.5 py-1.5 rounded-xl bg-sky-500 text-slate-950 font-bold cursor-pointer">Gửi thư</button><button id="btn-s4-go5" type="button" class="px-3.5 py-1.5 rounded-xl bg-rose-500 text-white font-bold cursor-pointer">Sang Hội Trường Công Bố →</button></div></div>`;
      el.querySelectorAll('[data-deb]').forEach(b => b.addEventListener('click', () => { const d=debates.find(x=>x.id===b.dataset.deb); if((b.dataset.v==='true')===d.isTrue){state.s4DebateSolved[d.id]='ok';sfxSuccess();if(Object.keys(state.s4DebateSolved).length>=2)awardBadge('corrector');}else{state.s4DebateSolved[d.id]='h';sfxError();recordWrongAttempt();} renderS4Debate(el); }));
      document.getElementById('btn-s4-im').addEventListener('click', () => { const m=document.getElementById('s4-im').value.trim(); if(m.length<8){sfxError();return;} state.s4InterculturalMsg=m; state.s4InterculturalDone=true; awardBadge('communicator'); markStationComplete(4); renderS4Debate(el); });
      document.getElementById('btn-s4-go5').addEventListener('click', () => { closeStationModal(); startAutoPathToStation(5); });
    }

    function renderStation5(body) {
      const labTitle = state.myLab ? `${state.myLab.name} (${state.myLab.members.map(m => m.name).join(', ')})` : `${state.playerName} (Tự học cá nhân)`;
      const rulesList = [...state.labRules, ...(state.customLabRule ? [state.customLabRule] : [])];
      const focusSolved = Object.values(state.s4FocusState).filter(s => s.solved).length;
      body.innerHTML = `${mentorBanner('napier', 'William Oughtred • Công Bố & Tự Đánh Giá', 'Trình bày Biên bản Lab, tự phân tích tiến độ 3 mức và nộp Vé rời phòng để nhận Mã khóa Tiết 2!')}
        <div class="p-3.5 rounded-xl bg-slate-900 border border-amber-400/35 space-y-1.5 text-xs">
          <div class="font-bold text-amber-300">📋 Biên bản Công bố Phòng Lab (Trình bày trước lớp)</div>
          <div><span class="text-slate-400">Nhóm nghiên cứu:</span> <strong class="text-white">${escapeHtml(labTitle)}</strong></div>
          <div><span class="text-slate-400">Quy tắc Lab đã cam kết:</span> <span class="text-emerald-300">${rulesList.length ? rulesList.map(escapeHtml).join(' • ') : 'Chưa chọn'}</span></div>
          <div><span class="text-slate-400">Ký hiệu đề xuất (Trạm 3):</span> <strong class="text-sky-300">${escapeHtml(state.s3ProposedName || 'Chưa nhập')}</strong> &nbsp;|&nbsp; <span class="text-slate-400">Trọng tâm:</span> <strong class="text-amber-300">${focusSolved}/3 bài</strong></div>
          ${state.peerTraps.length ? `<div class="pt-1 border-t border-slate-800"><span class="text-amber-300 font-semibold">🎯 Câu bẫy gửi đố Lab khác:</span> <span class="text-slate-200">${escapeHtml(state.peerTraps[0].stmt)}</span></div>` : ''}
        </div>

        <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700 space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-bold text-amber-300">🎟️ Vé rời phân hóa — Chọn 1 trong 2 hình thức</div>
            <div class="flex gap-1.5">
              <button type="button" data-s5-mode="A" class="px-3 py-1 rounded-lg font-bold cursor-pointer ${state.s5Mode!=='B' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 border border-slate-700'}">Lựa chọn A: 🌶️–🌶️🌶️ 3 câu chuẩn</button>
              <button type="button" data-s5-mode="B" class="px-3 py-1 rounded-lg font-bold cursor-pointer ${state.s5Mode==='B' ? 'bg-violet-400 text-slate-950' : 'bg-slate-800 text-slate-300 border border-slate-700'}">Lựa chọn B: 🌶️🌶️🌶️ Sáng tác câu bẫy</button>
            </div>
          </div>
          ${state.s5Mode !== 'B' ? `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-700 space-y-2"><div class="font-semibold">1. Viết <span class="math">${mPow('3','4')} = 81</span> sang logarit ${state.s5ExChecked ? (state.s5Ex1==='a' ? '✅' : '❌') : ''}</div><div class="grid grid-cols-2 gap-1.5">${[['a','log₃81 = 4'],['b','log₄81 = 3'],['c','log₈₁3 = 4'],['d','log₃4 = 81']].map(([v, label]) => `<button type="button" data-ex1="${v}" class="p-2 rounded-lg border font-bold cursor-pointer ${state.s5Ex1===v ? (state.s5ExitSolved ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-amber-500/20 border-amber-400 text-amber-200') : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">${label}</button>`).join('')}</div></div>
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-700 space-y-2"><div class="font-semibold">2. Tính <span class="math">${mLog('2', mFrac('1','8'))}</span> (làm ra vở trước) ${state.s5ExChecked ? (state.s5Ex2==='b' ? '✅' : '❌') : ''}</div><div class="grid grid-cols-2 gap-1.5">${[['a','3'],['b','−3'],['c','1/3'],['d','−1/3']].map(([v, label]) => `<button type="button" data-ex2="${v}" class="p-2 rounded-lg border font-bold cursor-pointer ${state.s5Ex2===v ? (state.s5ExitSolved ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-amber-500/20 border-amber-400 text-amber-200') : 'bg-slate-800 border-slate-700 hover:border-amber-400'}">${label}</button>`).join('')}</div></div>
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-700 space-y-2"><div class="font-semibold">3. Điều kiện của b trong <span class="math">${mLog('5','b')}</span> ${state.s5ExChecked ? (state.s5Ex3==='b>0' ? '✅' : '❌') : ''}</div><select id="ex-3" class="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-300 font-bold"><option value="">-- Chọn --</option><option value="b>0" ${state.s5Ex3==='b>0'?'selected':''}>b &gt; 0</option><option value="b>=0" ${state.s5Ex3==='b>=0'?'selected':''}>b ≥ 0</option><option value="b!=0" ${state.s5Ex3==='b!=0'?'selected':''}>b ≠ 0</option><option value="any" ${state.s5Ex3==='any'?'selected':''}>b tùy ý</option></select></div>
          </div>` : `
          <div class="p-3 rounded-xl bg-violet-500/10 border border-violet-400/35 space-y-2">
            <div class="text-violet-200">Tự sáng tác <strong>1 câu bẫy ĐKXĐ hoặc 1 tình huống thực tế</strong> dùng lôgarit (kèm lời giải chuẩn) để gửi lên Bảng Phản Biện của lớp:</div>
            <input id="s5-b-stmt" type="text" value="${(state.s5BStmt || '').replace(/"/g, '&quot;')}" placeholder="Đề bài / Câu bẫy (VD: log₁(7) = 7 đúng hay sai? Hoặc bài toán pH, lãi kép...)" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white" />
            <input id="s5-b-sol" type="text" value="${(state.s5BSol || '').replace(/"/g, '&quot;')}" placeholder="Lời giải & giải thích bằng định nghĩa aˣ = b và ĐKXĐ..." class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-emerald-200" />
          </div>`}
          <div class="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2 text-[11px]">
            <span class="font-bold text-emerald-300">🟢 Chấm chéo nhanh cùng bạn (Peer-Review):</span>
            <label class="flex items-center gap-1 cursor-pointer"><input id="pr-cond" type="checkbox" ${state.s5PeerChecks.cond?'checked':''} class="accent-emerald-400" /><span>Đúng ĐKXĐ (0&lt;a≠1, b&gt;0)</span></label>
            <label class="flex items-center gap-1 cursor-pointer"><input id="pr-exp" type="checkbox" ${state.s5PeerChecks.exp?'checked':''} class="accent-emerald-400" /><span>Đổi đúng aˣ = b</span></label>
            <label class="flex items-center gap-1 cursor-pointer"><input id="pr-lang" type="checkbox" ${state.s5PeerChecks.lang?'checked':''} class="accent-emerald-400" /><span>Giải thích rõ bằng từ khóa</span></label>
          </div>
        </div>

        <div class="p-3.5 rounded-xl bg-sky-500/10 border border-sky-400/35 space-y-2 text-xs">
          <div class="font-bold text-sky-300">📊 Sơ kết 3 câu & Tự đánh giá 3 mức (🌶️ / 🌶️🌶️ / 🌶️🌶️🌶️)</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label class="space-y-1"><span class="text-[11px] text-slate-300">🌶️ Mức 1: Đổi mũ ↔ logarit</span><select id="se-m1" class="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-emerald-300"><option value="vung" ${state.selfEval.m1==='vung'?'selected':''}>✅ Đã vững</option><option value="can_on" ${state.selfEval.m1==='can_on'?'selected':''}>🟡 Cần ôn thêm</option></select></label>
            <label class="space-y-1"><span class="text-[11px] text-slate-300">🌶️🌶️ Mức 2: ĐKXĐ & tính giá trị</span><select id="se-m2" class="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-amber-300"><option value="vung" ${state.selfEval.m2==='vung'?'selected':''}>✅ Đã vững</option><option value="can_on" ${state.selfEval.m2==='can_on'?'selected':''}>🟡 Cần ôn thêm</option></select></label>
            <label class="space-y-1"><span class="text-[11px] text-slate-300">🌶️🌶️🌶️ Mức 3: Ước lượng & phản biện</span><select id="se-m3" class="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-violet-300"><option value="vung" ${state.selfEval.m3==='vung'?'selected':''}>✅ Đã vững</option><option value="can_on" ${state.selfEval.m3==='can_on'?'selected':''}>🟡 Cần ôn thêm</option></select></label>
          </div>
          <input id="se-gap" type="text" value="${(state.selfEval.gapNote || '').replace(/"/g, '&quot;')}" placeholder="✍️ Chốt nhanh 1 điều em chắc chắn không bao giờ nhầm nữa (VD: a ≠ 1, b > 0)..." class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white" />
        </div>

        <div class="flex flex-wrap justify-between items-center gap-2">
          <button id="btn-export-report" type="button" class="px-3.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 font-bold text-xs cursor-pointer">📄 Xuất Phiếu Tiến Bộ Cá Nhân</button>
          <button id="btn-sub-ex" type="button" class="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer">Nộp Vé rời phòng & Nhận Mã khóa Tiết 2</button>
        </div>
        <div class="p-3.5 rounded-xl bg-violet-500/10 border border-violet-400/40 space-y-2 text-xs">
          <div class="font-bold text-violet-300">🏆 Thử thách Mở rộng cho em xong sớm (Could+ • Bài toán Bác An trang 10 SGK)</div>
          <p class="text-slate-200">Bác An gửi 100 triệu đồng lãi suất 6%/năm (lãi kép): sau t năm có <span class="math">100 · ${mPow('1,06','t')} = 150</span> (tức <span class="math">${mPow('1,06','t')} = 1,5</span>). Biểu diễn số năm <strong>t</strong> bằng lôgarit:</p>
          <div class="flex gap-2"><input id="cp-an" type="text" placeholder="Biểu diễn t bằng lôgarit..." value="${state.s5CouldPlusDone?'log_1.06(1.5)':''}" class="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-bold" /><button id="btn-cp-an" type="button" class="px-3 py-1.5 rounded bg-violet-500 text-white font-bold cursor-pointer">Kiểm tra</button></div>
          ${state.s5CouldPlusDone?'<div class="text-emerald-300">✅ Chính xác: t = log₁,₀₆(1,5)! Hãy xem bạn cùng bàn trong Lab có cần hỗ trợ giải thích lại không nhé!</div>':''}
        </div>
        <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-xs space-y-1 text-slate-300">
          <div><strong class="text-amber-300">${T('notebookCue')} – IV. Tổng kết:</strong> Tự tích ✓ vào 3 dòng Must / Should / Could ở Mục I đầu bài.</div>
          <div><strong class="text-emerald-300">V. Về nhà (phân hóa):</strong> <em>Must:</em> Bài 6.9a,b (tr.14) • <em>Should:</em> Bài 6.9c,d • <em>Could:</em> Đọc trước Mục 2 (Quy tắc tính lôgarit).</div>
        </div>
        <div id="ex-cert"  class="${state.s5ExitSolved?'':'hidden'} p-4 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-xs"><strong>🏆 Hoàn tất Tiết 1!</strong> Mã khóa nối sang Tiết 2 (Tính chất Logarit): <span class="px-2 py-0.5 rounded bg-slate-950 font-mono font-bold text-amber-300">BRIGGS-1617-LOG10</span>
        <div class="mt-2"><button id="btn-s5-open-ext" type="button" class="px-4 py-2 rounded-xl bg-violet-500 text-white font-extrabold cursor-pointer">⭐ Vào Thử thách mở rộng (cho HS xong sớm)</button></div></div>`;

      const saveSelfEval = () => {
        state.selfEval.m1 = document.getElementById('se-m1').value;
        state.selfEval.m2 = document.getElementById('se-m2').value;
        state.selfEval.m3 = document.getElementById('se-m3').value;
        state.selfEval.gapNote = document.getElementById('se-gap').value.trim();
        const w = document.getElementById('se-what'); if (w) state.selfEval.whatLearned = w.value.trim();
        const y = document.getElementById('se-why'); if (y) state.selfEval.whyUseful = y.value.trim();
        const h = document.getElementById('se-how'); if (h) state.selfEval.howLearned = h.value.trim();
        const bs = document.getElementById('s5-b-stmt'); if (bs) state.s5BStmt = bs.value.trim();
        const bsol = document.getElementById('s5-b-sol'); if (bsol) state.s5BSol = bsol.value.trim();
        const pc = document.getElementById('pr-cond'); if (pc) state.s5PeerChecks.cond = pc.checked;
        const pe = document.getElementById('pr-exp'); if (pe) state.s5PeerChecks.exp = pe.checked;
        const pl = document.getElementById('pr-lang'); if (pl) state.s5PeerChecks.lang = pl.checked;
      };
      body.querySelectorAll('[data-s5-mode]').forEach(btn => btn.addEventListener('click', () => {
        saveSelfEval(); state.s5Mode = btn.dataset.s5Mode; sfxClick(); renderStation5(body);
      }));
      const cpBtn = document.getElementById('btn-cp-an');
      if (cpBtn) cpBtn.addEventListener('click', () => {
        const v = document.getElementById('cp-an').value.trim().toLowerCase().replace(/,/g,'.').replace(/\s+/g,'');
        if (v.includes('log') && v.includes('1.06') && v.includes('1.5')) { state.s5CouldPlusDone = true; awardBadge('generalizer'); renderStation5(body); }
        else { sfxError(); showToast('Chưa đúng — đổi 1,06ᵗ = 1,5 sang logarit theo định nghĩa ở Trạm 3 rồi thử lại nhé!', 'warn'); }
      });
      const extBtn5 = document.getElementById('btn-s5-open-ext'); if (extBtn5) extBtn5.addEventListener('click', () => openExtensionModal());
      document.getElementById('btn-export-report').addEventListener('click', () => {
        saveSelfEval();
        const label = v => v === 'vung' ? 'Đã vững' : 'Cần ôn thêm';
        const txt = [
          'PHIẾU TIẾN BỘ CÁ NHÂN – TOÁN 11 KNTT (TIẾT 1: LOGARIT)',
          `Học sinh: ${state.playerName}`,
          `Phòng Lab: ${labTitle}`,
          `Tiến độ hoàn thành: ${getCompletedCount()}/5 trạm | Danh hiệu tư duy: ${Object.keys(state.badges).length}/${BADGES.length} | Thử thách mở rộng: ${Object.keys(state.extDone).length}/6`,
          `Mức phân hóa thích ứng: ${state.adaptiveTier} | Số lần thử sai: ${state.wrongAttempts}`,
          `Tự đánh giá 3 mức: Mức 1 (${label(state.selfEval.m1)}) • Mức 2 (${label(state.selfEval.m2)}) • Mức 3 (${label(state.selfEval.m3)})`,
          `Sơ kết 3 câu: Học gì: ${state.selfEval.whatLearned || '-'} | Để làm gì: ${state.selfEval.whyUseful || '-'} | Bằng cách nào/Lưu ý: ${state.selfEval.howLearned || '-'}`,
          `Hình thức Vé rời đã chọn: Lựa chọn ${state.s5Mode || 'A'}${state.s5Mode === 'B' && state.s5BStmt ? ' (' + state.s5BStmt + ' -> ' + state.s5BSol + ')' : ''}`,
          `Tự phân tích & mục tiêu Tiết 2: ${state.selfEval.gapNote || 'Không ghi chú thêm'}`,
          `Quy tắc Lab đã cam kết: ${rulesList.join('; ')}`,
          `Mã khóa Tiết 2: ${state.s5ExitSolved ? 'BRIGGS-1617-LOG10' : 'Chưa mở khóa'}`
        ].join('\n');
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `Phieu_Tien_Bo_${state.playerName.replace(/\s+/g,'_')}.txt`; a.click();
        URL.revokeObjectURL(url);
        sfxSuccess(); showToast('📄 Đã tải Phiếu Tiến Bộ Cá Nhân để gửi GV/Gia đình!', 'success');
      });
      body.querySelectorAll('[data-ex1]').forEach(btn => btn.addEventListener('click', () => { state.s5Ex1 = btn.dataset.ex1; sfxClick(); renderStation5(body); }));
      body.querySelectorAll('[data-ex2]').forEach(btn => btn.addEventListener('click', () => { state.s5Ex2 = btn.dataset.ex2; sfxClick(); renderStation5(body); }));
      document.getElementById('btn-sub-ex').addEventListener('click', () => {
        saveSelfEval();
        if (state.s5Mode === 'B') {
          if (state.s5BStmt.length >= 8 && state.s5BSol.length >= 8) {
            const s5Trap = { lab: state.myLab ? state.myLab.name : state.playerName, stmt: state.s5BStmt, answer: 'Học sinh sáng tác', explain: state.s5BSol };
            state.peerTraps.unshift(s5Trap); shareTrap(s5Trap);
            state.myTrapSubmitted = true;
            state.s5ExitSolved = true; state.s5ExChecked = true; markStationComplete(5); renderStation5(body);
            showToast('🏆 Tuyệt vời! Câu sáng tác của em đã lưu vào bảng lớp & mở khóa Tiết 2!', 'badge');
          } else {
            sfxError(); showToast('Hãy ghi rõ đề bài/câu bẫy và lời giải (tối thiểu vài từ) trước khi nộp nhé!', 'warn');
          }
          return;
        }
        const ex3El = document.getElementById('ex-3');
        state.s5Ex3 = ex3El ? ex3El.value : state.s5Ex3;
        if (state.s5Ex1==='a' && state.s5Ex2==='b' && state.s5Ex3==='b>0') {
          state.s5ExitSolved=true; state.s5ExChecked=true; markStationComplete(5); renderStation5(body); showToast('🏆 Chúc mừng hoàn tất Tiết 1!', 'badge');
        } else { sfxError(); state.s5ExChecked=true; renderStation5(body); showToast('Có câu chưa đúng — em kiểm tra lại các câu có dấu ❌ nhé!', 'warn'); }
      });
    }

    function openInfoModal(type) {
      sfxClick();
      const title = document.getElementById('info-modal-title'), body = document.getElementById('info-modal-body');
      if (type === 'objectives') {
        title.textContent = state.lang==='en' ? 'WALT & WILF • Lesson 1: Concept of Logarithms' : 'WALT / WILF • Mục tiêu Tiết 1: Khái niệm Lôgarit';
        body.innerHTML = `<div class="space-y-2.5 text-xs">
          <div class="p-3 rounded-xl bg-slate-900 border border-amber-400/35 text-slate-200"><strong class="text-amber-300">WALT (We Are Learning To):</strong> Hiểu bản chất, kí hiệu & điều kiện của lôgarit từ bài toán tìm số mũ.</div>
          <div class="p-3 rounded-xl bg-sky-500/10 border ${state.mscAchieved.m?'border-emerald-400':'border-sky-500/30'} flex justify-between gap-2"><div><strong class="text-sky-300">${T('mustTag')}:</strong> ${T('must')}</div><span>${state.mscAchieved.m?'✅':''}</span></div>
          <div class="p-3 rounded-xl bg-amber-500/10 border ${state.mscAchieved.s?'border-emerald-400':'border-amber-500/30'} flex justify-between gap-2"><div><strong class="text-amber-300">${T('shouldTag')}:</strong> ${T('should')}</div><span>${state.mscAchieved.s?'✅':''}</span></div>
          <div class="p-3 rounded-xl bg-violet-500/10 border ${state.mscAchieved.c?'border-emerald-400':'border-violet-500/30'} flex justify-between gap-2"><div><strong class="text-violet-300">${T('couldTag')}:</strong> ${T('could')}</div><span>${state.mscAchieved.c?'✅':''}</span></div>
          <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-slate-200 space-y-1">
            <div><strong class="text-emerald-300">📖 Mục tiêu Ngôn ngữ (CALP):</strong> Giải thích & phản biện đúng bằng 5 từ khóa (<em>cơ số, số mũ, lũy thừa, ĐKXĐ, lôgarit</em>).</div>
            <div><strong class="text-sky-300">🌍 CDTC & 💻 CDKTS:</strong> Tôn trọng di sản toán học liên văn hóa (1614); tự ước lượng dạng mũ trước khi bấm máy tính và giao tiếp văn minh trong Phòng Lab.</div>
          </div>
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-300"><strong class="text-amber-300">Dàn ý vở ghi:</strong> Tên bài → I. Mục tiêu (WALT/WILF) → II. Nội dung (Định nghĩa, ĐKXĐ, 4 tính chất, VD1) → III. Luyện tập → IV. Sơ kết → V. Về nhà.</div>
        </div>`;
      } else {
        title.textContent = 'Sổ tay Nhà Toán học & 7 Danh hiệu Tư duy';
        body.innerHTML = `<div class="p-3.5 rounded-xl bg-slate-900 border border-amber-500/30"><div class="math math-lg">${mLog('a','b')} = <span class="m-exp">x</span> &nbsp;⇔&nbsp; ${mPow('a','x')} = <span class="m-val">b</span></div><div class="text-xs text-slate-400 mt-1">Điểm tư duy: <strong class="text-emerald-300">${state.researchPoints}</strong> • Chặng: <strong>${getCompletedCount()}/5</strong></div></div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${BADGES.map(b => `<div class="p-2.5 rounded-xl border ${state.badges[b.id]?'bg-amber-500/15 border-amber-400/50':'bg-slate-900 border-slate-800 opacity-60'} flex gap-2 text-xs"><span class="text-lg">${b.icon}</span><div><div class="font-bold">${b.name} ${state.badges[b.id]?'✓':''}</div><div class="text-[11px] text-slate-400">${b.desc}</div></div></div>`).join('')}</div>`;
      }
      document.getElementById('info-modal').classList.remove('hidden');
    }


    // ================= STATION 6: Extension challenges (fast finishers) =================
    const EXT_TASKS = [
      { id: 'e1', type: 'short', title: 'Nhiệm vụ 1 • Lũy thừa âm', q: () => `Tính <span class="math">${mLog('2', mFrac('1','32'))}</span> (làm ra vở rồi điền kết quả)`, accept: ['-5', '−5'], hints: ['Phân số 1/32 viết thành lũy thừa cơ số 2 được không? Nhớ Bài 18: 1/aⁿ = a⁻ⁿ.', 'Ví dụ mẫu: log₂(1/8) = −3 vì 2⁻³ = 1/8. Em áp dụng tương tự.'] },
      { id: 'e2', type: 'mcq', title: 'Nhiệm vụ 2 • Tìm cơ số', q: () => `Tìm x biết <span class="math">${mLog('x','16')} = 2</span> (làm ra vở trước khi chọn)`, opts: [['2', false], ['4', true], ['8', false], ['16', false]], hints: ['Đổi logarit sang dạng mũ theo định nghĩa ở Trạm 3: x² = ?', 'Ví dụ mẫu: logₓ9 = 2 ⇔ x² = 9 ⇔ x = 3 (x > 0, x ≠ 1). Em làm tương tự ra vở.'] },
      { id: 'e3', type: 'mcq', title: 'Nhiệm vụ 3 • Ước lượng & so sánh', q: () => `So sánh <span class="math">${mLog('2','3')}</span> với 3/2 (làm ra vở: tính 2^(3/2) = 2√2 ≈ 2,83 rồi kết luận)`, opts: [['log₂3 < 3/2', false], ['log₂3 > 3/2', true], ['log₂3 = 3/2', false], ['Không so sánh được', false]], hints: ['Muốn so sánh log₂3 với 3/2, em so sánh 3 với 2^(3/2). Số nào lớn hơn?', 'Ví dụ mẫu: so sánh log₂5 với 2 — vì 2² = 4 < 5 nên log₂5 > 2. Em áp dụng cách này.'] },
      { id: 'e4', type: 'mcq', title: 'Nhiệm vụ 4 • Điều kiện có nghĩa', q: () => `<span class="math">${mLog('a−2','5')}</span> có nghĩa khi nào?`, opts: [['a > 2', false], ['a > 2 và a ≠ 3', true], ['a ≠ 2', false], ['Mọi a', false]], hints: ['Cơ số là (a − 2). Điều kiện của cơ số ở Trạm 3 là gì?', 'Ví dụ mẫu: log_{a−1}7 có nghĩa khi a − 1 > 0 và a − 1 ≠ 1, tức a > 1 và a ≠ 2. Em áp dụng tương tự.'] },
      { id: 'e5', type: 'short', title: 'Nhiệm vụ 5 • Ứng dụng: thang pH', q: () => `Thang pH: pH = −log₁₀[H⁺]. Nước chanh có [H⁺] = 10⁻³. Tính pH của nước chanh (làm ra vở rồi điền số)`, accept: ['3'], hints: ['Thay [H⁺] = 10⁻³ vào công thức: pH = −log₁₀(10⁻³). Tính log₁₀(10⁻³) trước.', 'Ví dụ mẫu: [H⁺] = 10⁻⁷ (nước tinh khiết) → pH = −(−7) = 7. Em làm tương tự.'] },
      { id: 'e6', type: 'create', title: 'Nhiệm vụ 6 • Sáng tác câu bẫy', q: () => `Sáng tác 1 câu bẫy Đúng/Sai mới về lôgarit cho lớp phản biện (ghi rõ đáp án + giải thích của Lab em)`, hints: ['Câu bẫy hay thường giấu lỗi ở: cơ số = 1, số trong log âm, hoặc nhầm logₐ1 với logₐa.', 'Ví dụ mẫu: "log₂(−8) = −3 — Đúng hay Sai? (Sai: số trong log phải dương)".'] }
    ];
    function openExtensionModal() {
      sfxClick(); state.activeModalStation = 6; state.activeInputEl = null;
      document.getElementById('modal-station-num').textContent = '⭐';
      document.getElementById('modal-station-step').textContent = 'Mở rộng • Sau Tiết 1';
      const stT = document.getElementById('modal-st-timer'); if (stT) stT.textContent = '∞';
      document.getElementById('modal-station-title').textContent = 'Thử thách Mở rộng — Hội Đồng';
      document.getElementById('btn-modal-prev').disabled = true;
      document.getElementById('btn-modal-next').disabled = true;
      renderStation6(document.getElementById('modal-body'));
      document.getElementById('station-modal').classList.remove('hidden');
    }
    function extComplete(id, body) {
      if (!state.extDone[id]) { state.extDone[id] = true; state.researchPoints += 10; sfxSuccess(); }
      if (Object.keys(state.extDone).length >= 6) { awardBadge('researcher'); showToast('🚀 Hoàn thành cả 6 thử thách mở rộng!', 'badge'); }
      updateHUD(); syncSendProgress(); renderStation6(body);
    }
    function renderStation6(body) {
      const doneN = Object.keys(state.extDone).length;
      body.innerHTML = `${mentorBanner('napier', 'Hội Đồng Mở Rộng • Thử thách cho HS xong sớm', 'Em đã hoàn tất Tiết 1! Sáu thử thách dưới đây vẫn trong Mục 1 — làm ra vở trước, điền đáp án sau.')}
        <div class="p-3 rounded-2xl bg-violet-500/10 border border-violet-400/40 text-xs flex justify-between items-center"><span class="font-bold text-violet-200">⭐ Tiến độ mở rộng</span><span class="font-mono font-extrabold text-violet-100">${doneN}/6 nhiệm vụ</span></div>
        ${EXT_TASKS.map(t => {
          const done = state.extDone[t.id]; const hN = state.extHints[t.id] || 0;
          const fb = state.extFb[t.id] || '';
          let inner = '';
          if (done) inner = `<div class="text-emerald-300 font-bold">✅ Đã hoàn thành</div>`;
          else if (t.type === 'mcq') inner = `<div class="grid grid-cols-2 gap-1.5">${t.opts.map(([label, ok], i) => `<button type="button" data-ext-mcq="${t.id}" data-ok="${ok ? 1 : 0}" class="p-2 rounded-lg border font-bold cursor-pointer bg-slate-800 border-slate-700 hover:border-violet-400">${'ABCD'[i]}. ${label}</button>`).join('')}</div>`;
          else if (t.type === 'short') inner = `<div class="flex gap-2"><input id="ext-in-${t.id}" type="text" inputmode="text" placeholder="📓 Làm ra vở rồi điền kết quả..." value="${state.extDraft?.[t.id] || ''}" class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-base" /><button type="button" data-ext-check="${t.id}" class="px-4 py-2 rounded-xl bg-violet-500 text-white font-bold cursor-pointer">Kiểm tra</button></div>`;
          else inner = `<textarea id="ext-in-${t.id}" rows="2" placeholder="Gõ phát biểu của Lab em (dạng: log_a(b) = ... — Đúng hay Sai?)" class="w-full p-2 rounded-xl bg-slate-950 border border-slate-700 text-base">${state.extDraft?.[t.id] || ''}</textarea>
            <div class="flex gap-2 items-center"><select id="ext-ans-${t.id}" class="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700"><option value="Sai">Đáp án: Sai</option><option value="Đúng">Đáp án: Đúng</option></select><input id="ext-exp-${t.id}" type="text" placeholder="Giải thích ngắn gọn..." class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-base" /><button type="button" data-ext-create="${t.id}" class="px-4 py-2 rounded-xl bg-violet-500 text-white font-bold cursor-pointer">Gửi câu bẫy</button></div>`;
          return `<div class="p-3.5 rounded-2xl bg-slate-900 border ${done ? 'border-emerald-500/50' : 'border-slate-700'} space-y-2 text-xs">
            <div class="font-bold text-violet-300">${t.title}</div>
            <div class="text-sm">${t.q()}</div>
            ${inner}
            ${fb ? `<div class="text-rose-300">${fb}</div>` : ''}
            ${hN > 0 ? `<div class="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/35 text-sky-200">💡 ${t.hints[Math.min(hN, 2) - 1]}</div>` : ''}
            ${done ? '' : `<button type="button" data-ext-hint="${t.id}" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-bold cursor-pointer">💡 Gợi ý (${hN}/2)</button>`}
          </div>`;
        }).join('')}
        ${doneN >= 6 ? `<div class="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-sm"><strong>🚀 Tuyệt vời!</strong> Em đã hoàn thành toàn bộ thử thách mở rộng. Hãy hỗ trợ bạn cùng Lab hoặc đọc trước Mục 2 (Quy tắc tính lôgarit) trong SGK.</div>` : ''}`;
      body.querySelectorAll('[data-ext-hint]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.extHint; state.extHints[id] = Math.min(2, (state.extHints[id] || 0) + 1); sfxClick(); renderStation6(body); }));
      body.querySelectorAll('[data-ext-mcq]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.extMcq;
        if (b.dataset.ok === '1') { state.extFb[id] = ''; extComplete(id, body); }
        else { sfxError(); recordWrongAttempt(); state.extFb[id] = 'Chưa đúng — em thử lại hoặc mở 💡 Gợi ý nhé!'; renderStation6(body); }
      }));
      body.querySelectorAll('[data-ext-check]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.extCheck; const t = EXT_TASKS.find(x => x.id === id);
        const v = document.getElementById(`ext-in-${id}`).value.trim().replace(/\s+/g, '').replace(',', '.');
        if (t.accept.includes(v)) { state.extFb[id] = ''; extComplete(id, body); }
        else { sfxError(); recordWrongAttempt(); state.extFb[id] = 'Chưa chính xác — em kiểm tra lại bài làm trong vở hoặc mở 💡 Gợi ý nhé!'; renderStation6(body); }
      }));
      body.querySelectorAll('[data-ext-create]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.extCreate;
        const stmt = document.getElementById(`ext-in-${id}`).value.trim();
        const explain = document.getElementById(`ext-exp-${id}`).value.trim();
        const answer = document.getElementById(`ext-ans-${id}`).value;
        if (stmt.length < 10 || explain.length < 5) { sfxError(); showToast('Câu bẫy cần phát biểu rõ ràng + giải thích ngắn gọn nhé!', 'warn'); return; }
        const extTrap = { lab: state.myLab ? state.myLab.name : state.playerName, stmt, answer, explain };
        state.peerTraps.unshift(extTrap); shareTrap(extTrap);
        state.myTrapSubmitted = true; state.extFb[id] = ''; extComplete(id, body);
        showToast('🎯 Đã gửi câu bẫy lên bảng phản biện của lớp!', 'success');
      }));
      body.querySelectorAll('input[id^="ext-in-"], textarea[id^="ext-in-"]').forEach(inp => inp.addEventListener('input', () => { state.extDraft = state.extDraft || {}; state.extDraft[inp.id.replace('ext-in-', '')] = inp.value; }));
    }

    function renderTVStats() {
      const live = syncLivePeers();
      const headcounts = live ? [1,2,3,4,5].map(id => live.filter(p => p.cur === id).length) : [0, 0, 0, 0, 0];   // chỉ hiện số liệu thật của lớp
      const stepsBar = document.getElementById('tv-steps-bar');
      stepsBar.classList.toggle('hidden', state.tvBoardOpen);
      stepsBar.innerHTML = STATIONS.map((s, idx) => `<div class="hud-pill px-2.5 py-2 rounded-xl border ${state.completedStations[s.id]?'border-emerald-400/60':'border-slate-700/70'}"><div class="flex justify-between text-xs font-bold"><span style="color:${s.color}">Trạm ${s.id}</span><span class="text-emerald-300">${headcounts[idx]} HS</span></div><div class="text-xs font-bold truncate text-white">${s.npc.name}</div></div>`).join('');

      const livePct = (key) => Math.round(100 * live.filter(p => p.msc && p.msc[key]).length / live.length);
      document.getElementById('tv-msc-bars').innerHTML = [
        { k: '🌶️ Must', short: 'Hiểu khái niệm lôgarit', pct: live ? livePct('m') : 0, c: 'bg-sky-400' },
        { k: '🌶️🌶️ Should', short: 'Tính lôgarit đơn giản', pct: live ? livePct('s') : 0, c: 'bg-amber-400' },
        { k: '🌶️🌶️🌶️ Could', short: 'ĐKXĐ & bài nâng cao', pct: live ? livePct('c') : 0, c: 'bg-violet-400' }
      ].map(m => `<div class="space-y-0.5"><div class="flex items-center justify-between text-xs"><span class="font-bold text-white whitespace-nowrap">${m.k} <span class="font-normal text-slate-300">• ${m.short}</span></span><span class="text-emerald-300 font-mono font-bold ml-1">${m.pct}%</span></div><div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden"><div class="h-full ${m.c}" style="width:${m.pct}%"></div></div></div>`).join('');

      const diffN = live ? { s: live.filter(p => p.tier === 'support').length, c: live.filter(p => p.tier === 'core').length, a: live.filter(p => p.tier === 'advanced').length } : { s: 0, c: 0, a: 0 };
      document.getElementById('tv-diff-dist').innerHTML = `
        <div class="p-2 rounded-xl bg-sky-500/15 border border-sky-400/30"><div class="text-2xl font-extrabold text-sky-300 leading-none">${diffN.s}</div><div class="text-[11px] text-slate-300 mt-1">Hỗ trợ</div></div>
        <div class="p-2 rounded-xl bg-amber-500/15 border border-amber-400/30"><div class="text-2xl font-extrabold text-amber-300 leading-none">${diffN.c}</div><div class="text-[11px] text-slate-300 mt-1">Trọng tâm</div></div>
        <div class="p-2 rounded-xl bg-violet-500/15 border border-violet-400/30"><div class="text-2xl font-extrabold text-violet-300 leading-none">${diffN.a}</div><div class="text-[11px] text-slate-300 mt-1">Nâng cao</div></div>`;

      const labs = live
        ? [...live].sort((a, b) => (b.done.length - a.done.length) || ((b.ext || 0) - (a.ext || 0))).slice(0, 4).map(p => ({ name: `🟢 ${p.name}${p.ext ? ` ⭐${p.ext}` : ''}`, progress: Math.round(p.done.length / 5 * 100) }))
        : [];
      document.getElementById('tv-group-board').innerHTML = !labs.length ? '<div class="px-2.5 py-2 rounded-xl bg-slate-950/85 border border-slate-800 text-xs text-slate-300">Chưa có HS nào nối vào phòng.</div>' : labs.map(g => `<div class="px-2.5 py-2 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1"><div class="flex justify-between text-xs"><span class="font-bold truncate">${escapeHtml(g.name)}</span><span class="text-emerald-300 font-bold ml-2">${g.progress}%</span></div><div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-amber-400" style="width:${g.progress}%"></div></div></div>`).join('');
    }
    // Phóng chữ của slide to nhất mà vẫn vừa khung: công thức ngắn không bao giờ bị ngắt, câu dài chỉ được xuống thêm tối đa 1 dòng
    function fitDeck() {
      const area = document.getElementById('tv-deck-area'), fit = document.getElementById('tv-deck-fit');
      if (!area || !fit || !area.clientHeight) return;
      area.style.justifyContent = 'flex-start'; fit.style.zoom = 1;
      const leaves = [...fit.querySelectorAll('div, button, td, th')].filter(e => e.textContent.trim() && !e.querySelector('div, button, table'));
      const lines = (e) => { const s = getComputedStyle(e); return Math.round((e.scrollHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / (parseFloat(s.lineHeight) || 1.3 * parseFloat(s.fontSize))); };
      const wide = (e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1;
      const short = leaves.filter(e => { const len = e.textContent.trim().length; if (len > (e.querySelector('.m-log, .m-pow') ? 32 : 20)) return false; e.style.whiteSpace = 'nowrap'; if (wide(e)) { e.style.whiteSpace = ''; return false; } return true; });
      const long = leaves.filter(e => !short.includes(e));
      long.forEach(e => { e.style.textWrap = getComputedStyle(e).textAlign === 'center' ? 'balance' : 'pretty'; });
      const base = new Map(long.map(e => [e, lines(e)]));
      let best = 1;
      for (let z = 1.05; z <= 2.8; z += 0.05) {
        fit.style.zoom = z;
        if (area.scrollHeight > area.clientHeight + 1 || area.scrollWidth > area.clientWidth + 1) break;
        if (short.some(wide) || long.some(e => wide(e) || lines(e) > base.get(e) + 1)) break;
        best = z;
      }
      fit.style.zoom = best; area.style.justifyContent = '';
    }
    let fitDeckTimer = null;
    window.addEventListener('resize', () => { clearTimeout(fitDeckTimer); fitDeckTimer = setTimeout(() => { if (state.mode === 'tv') fitDeck(); }, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (state.mode === 'tv') fitDeck(); });
    function renderTVMode() {
      renderTVStats();
      const wrap = document.getElementById('tv-spotlight-wrap');
      const spot = document.getElementById('tv-spotlight');
      const tag = document.getElementById('tv-board-tag');
      wrap.classList.toggle('hidden', !state.tvBoardOpen);
      const r3d = document.getElementById('tv-3d-rule-bar'); if (r3d) r3d.classList.toggle('hidden', state.tvBoardOpen);
      const isFs = !!(state.tvFullscreen && state.tvBoardOpen);
      const tvRoot = document.getElementById('tv-mode');
      if (tvRoot) tvRoot.classList.toggle('tv-fs-active', isFs);
      const topBar = document.getElementById('tv-top-bar');
      if (topBar) topBar.classList.toggle('hidden', isFs);
      const sideCol = document.getElementById('tv-side-col');
      if (sideCol) sideCol.classList.toggle('hidden', isFs);
      const stepsB = document.getElementById('tv-steps-bar');
      if (stepsB) stepsB.classList.toggle('hidden', isFs || state.tvBoardOpen);
      const botDock = document.getElementById('tv-bottom-dock');
      if (botDock) botDock.classList.toggle('hidden', isFs);
      const mainCol = document.getElementById('tv-main-col');
      if (mainCol) { mainCol.classList.toggle('lg:col-span-8', !isFs); mainCol.classList.toggle('lg:col-span-12', isFs); }
      const fsTimer = document.getElementById('tv-fs-timer');
      if (fsTimer) fsTimer.classList.toggle('hidden', !isFs);
      const btnFs = document.getElementById('btn-tv-fullscreen');
      if (btnFs) {
        btnFs.textContent = isFs ? '◱ Thu về TV chuẩn' : '⛶ Toàn màn hình';
        btnFs.className = isFs
          ? 'px-3.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold whitespace-nowrap cursor-pointer'
          : 'px-3.5 py-1 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold whitespace-nowrap cursor-pointer';
      }
      const unlockTvBtn = document.getElementById('btn-tv-unlock-class');
      if (unlockTvBtn) unlockTvBtn.classList.toggle('hidden', !state.teacherPaused);
      if (state.tvBoardOpen) {
        if (state.tvSlide === 'intro') {
          tag.textContent = '📌 I. Đặt vấn đề • Lâu đài Merchiston 1614 (0–5 phút)';
          const pws = [1,2,3,4,5,6,7,8,9,10];
          spot.innerHTML = `<div class="p-3.5 rounded-2xl bg-slate-950/90 border-l-4 border-amber-400 text-lg sm:text-xl text-slate-100 leading-snug">Năm 1614 chưa có máy tính: Làm sao tính nhanh <strong class="text-amber-300">32 × 16</strong> chỉ bằng phép <strong>CỘNG</strong>?</div>
            <div class="overflow-x-auto"><table class="w-full text-center border-collapse text-sm sm:text-base font-bold"><thead><tr class="bg-slate-800"><th class="p-2 border border-slate-700 text-amber-300">n</th>${pws.map(p=>`<th class="p-2 border border-slate-700 text-amber-300">${p}</th>`).join('')}</tr></thead><tbody><tr><td class="p-2 border border-slate-700 text-emerald-300"><span class="math">${mPow('2','n')}</span></td>${pws.map(p=>`<td class="p-2 border border-slate-700 text-white">${Math.pow(2,p)}</td>`).join('')}</tr></tbody></table></div>
            <div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/40 text-center space-y-1">
              <div class="text-xs font-bold uppercase text-rose-300">Câu hỏi mở dẫn dắt tiết học</div>
              <div class="text-2xl sm:text-3xl font-bold text-white">Nếu <span class="math">${mPow('2','x')} = 10</span> (x không nguyên) ⇒ biểu diễn số mũ <span class="text-amber-300">x</span> thế nào?</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-[1fr_150px] gap-2 items-stretch">
              <div class="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs sm:text-sm text-amber-100 leading-relaxed">
                📌 <strong>Quy định nhanh:</strong> nghĩ cá nhân 1 phút trước khi hỏi bạn • viết đủ bước vào vở • chọn <strong>🟢/🟡/🔴</strong> khi cần hỗ trợ.
              </div>
              <div class="rounded-xl bg-slate-950/80 border border-sky-400/35 p-2 text-center">
                <svg viewBox="0 0 150 78" class="w-full h-20" role="img" aria-label="Minh họa Lâu đài Merchiston tại Edinburgh năm 1614">
                  <rect width="150" height="78" rx="10" fill="#111827"/><circle cx="121" cy="17" r="8" fill="#fde68a" opacity=".9"/><path d="M12 63h126M26 63V35l12-9 12 9v28M50 63V29l13-10 13 10v34M76 63V38l10-8 10 8v25M102 63V33l12-8 12 8v30" fill="#92400e" stroke="#f59e0b" stroke-width="2"/><path d="M31 40h9v23h-9zM57 35h10v28H57zM83 43h7v20h-7zM108 39h9v24h-9z" fill="#fef3c7" opacity=".8"/><path d="M18 22l3 3 3-3-3-3zM90 13l3 3 3-3-3-3zM135 36l3 3 3-3-3-3z" fill="#bae6fd"/>
                </svg>
                <div class="text-[10px] text-sky-200 leading-tight">Minh họa không gian thiên văn tại Merchiston, Edinburgh 1614</div>
              </div>
            </div>`;
        } else if (state.tvSlide === 'standard') {
          const STD_QS = [
            { num: 'Câu hỏi chốt 1/3', q: 'Từ cách biểu diễn số mũ x của 2ˣ = 10, hãy phát biểu định nghĩa lôgarit cơ số a của M và viết dạng mũ tương đương?' },
            { num: 'Câu hỏi chốt 2/3', q: 'Cơ số a và số M cần điều kiện gì để logₐM có nghĩa? Giải thích vì sao a ≠ 1 và M > 0?' },
            { num: 'Câu hỏi chốt 3/3', q: '4 tính chất logₐ1, logₐa, a^(logₐM), logₐ(aᵅ) là kiến thức mới phải học vẹt, hay suy thẳng từ a⁰=1, a¹=a và định nghĩa?' }
          ];
          if (state.tvStdStep === 0) {
            tag.textContent = '📌 II. Kiểm nghiệm 3 ca giới hạn & 4 ca ĐKXĐ (Trạm 2 & 3 • 5–14 phút)';
            spot.innerHTML = `<div class="grid grid-cols-7 gap-2 text-center font-bold">${[0,1,2,3,4,5,6].map(p=>`<div class="p-2.5 rounded-xl bg-slate-950 border border-slate-700"><div class="text-amber-300 text-sm">x = ${p}</div><div class="text-emerald-300 text-3xl">${Math.pow(2,p)}</div></div>`).join('')}</div>
              <div class="grid grid-cols-3 gap-2.5 text-center text-2xl sm:text-3xl font-bold"><div class="p-4 rounded-xl bg-slate-950 border border-sky-500/35">${mPow('5','x')} = ${mFrac('1','5')}</div><div class="p-4 rounded-xl bg-slate-950 border border-sky-500/35">${mPow('4','x')} = 8</div><div class="p-4 rounded-xl bg-slate-950 border border-rose-500/40">${mPow('2','x')} = −4</div></div>
              <div class="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>📌 <strong>Quy định:</strong> Phút 5–10 tự làm Trạm 2 (bấm <strong>🟡/🔴 trên màn hình</strong> nếu vướng) • Phút 10–14: <strong>🧪 Cụm Lab 4 vai (đã ngồi sẵn đầu giờ)</strong> kiểm định 4 ca ĐKXĐ!</span>
                <button id="btn-std-next" type="button" class="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold whitespace-nowrap cursor-pointer">Mở 3 câu hỏi chốt Mục II →</button>
              </div>`;
          } else if (state.tvStdStep >= 1 && state.tvStdStep <= 3) {
            const item = STD_QS[state.tvStdStep - 1];
            tag.textContent = `📌 II. Chốt khái niệm trên Bảng phấn • ${item.num}`;
            spot.innerHTML = `<div class="p-5 rounded-2xl bg-slate-950/95 border border-amber-400/50 space-y-4">
                <div class="inline-block px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-sm font-extrabold uppercase">${item.num} — Mời đại diện các Lab phát biểu!</div>
                <div class="text-2xl sm:text-3xl font-bold text-white leading-snug">${item.q}</div>
                <div class="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-sm text-emerald-100">💡 <strong>Chốt bản chất:</strong> <em>"Muốn tính logₐb, ta tìm xem <strong>a mũ mấy thì bằng b</strong>."</em> — Cả lớp quan sát &amp; chép Mục II từ bảng phấn!</div>
                <div class="flex items-center justify-between pt-3 border-t border-slate-800">
                  <button id="btn-std-prev" type="button" class="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 text-sm font-bold whitespace-nowrap cursor-pointer">← Bước trước</button>
                  <button id="btn-std-next" type="button" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-sm font-extrabold whitespace-nowrap cursor-pointer">${state.tvStdStep===3 ? 'Sang Giơ tay "3–2–1" →' : 'Câu tiếp theo →'}</button>
                </div>
              </div>`;
          } else {
            tag.textContent = '📌 II. Kiểm tra nhanh cả lớp — Giơ tay ký hiệu đồng loạt "3–2–1"';
            spot.innerHTML = `<div class="p-5 rounded-2xl bg-sky-500/15 border-2 border-sky-400/60 text-center space-y-3">
                <div class="inline-block px-3 py-1 rounded-full bg-sky-500/25 text-sky-200 text-sm font-extrabold uppercase">✋ Giơ tay ký hiệu đồng loạt "3–2–1"</div>
                <div class="text-3xl sm:text-4xl font-bold text-white leading-snug">Giá trị của <span class="math">${mLog('1','5')}</span> là bao nhiêu?</div>
                <div class="grid grid-cols-4 gap-2 text-sm sm:text-base font-bold pt-1">
                  <div class="p-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-slate-100">☝️ 1 ngón<br><span class="text-amber-300">Bằng 5</span></div>
                  <div class="p-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-slate-100">✌️ 2 ngón<br><span class="text-amber-300">Bằng 1</span></div>
                  <div class="p-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-slate-100">🤟 3 ngón<br><span class="text-amber-300">Bằng 0</span></div>
                  <div class="p-2.5 rounded-xl bg-slate-950/90 border border-emerald-400/50 text-emerald-200">✊ Nắm tay<br><span class="text-emerald-300">Không tồn tại</span></div>
                </div>
                <div class="text-sm sm:text-base text-sky-200">10 giây nghĩ thầm — nghe hiệu lệnh <strong>"3–2–1"</strong> cả lớp đồng loạt giơ tay ngang ngực!</div>
              </div>
              <div class="flex items-center justify-between gap-2">
                <button id="btn-std-prev" type="button" class="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 text-sm font-bold whitespace-nowrap cursor-pointer">← Quay lại câu hỏi</button>
                <button id="btn-std-to-practice" type="button" class="px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 text-sm font-extrabold whitespace-nowrap cursor-pointer">▶ Mở khóa máy HS &amp; sang III. Luyện tập 3D</button>
              </div>`;
          }
          const sp = document.getElementById('btn-std-prev');
          if (sp) sp.addEventListener('click', () => { state.tvStdStep = Math.max(0, state.tvStdStep - 1); sfxClick(); renderTVMode(); syncPublishCtrl(); });
          const sn = document.getElementById('btn-std-next');
          if (sn) sn.addEventListener('click', () => { state.tvStdStep = Math.min(4, state.tvStdStep + 1); sfxClick(); renderTVMode(); syncPublishCtrl(); });
          const stp = document.getElementById('btn-std-to-practice');
          if (stp) stp.addEventListener('click', () => unlockAndContinueClass());
        } else if (state.tvSlide === 'deck') {
          const totalSlides = 14;
          const idx = Math.max(0, Math.min(totalSlides - 1, state.tvDeckIdx || 0));
          const step = state.tvDeckStep || 0;
          const SLIDE_NAMES = [
            '1. Bài toán 32 × 16', '2. Tìm x: 2ˣ = 10', '3. Tên bài học', '4. Mục tiêu WALT/WILF',
            '5. Đo nhanh 2 phút (Đề)', '6. Đáp án & Chọn nhóm', '7. Nhiệm vụ 3 nhóm', '8. 4 Quy định vàng',
            '9. II.1 Định nghĩa & ĐKXĐ', '10. II.2 4 Tính chất', '11. II.3 Ví dụ & Bẫy', '12. III. Luyện tập Nhóm 3',
            '13. IV. Vé rời Hội tụ', '14. Sơ kết & BTVN'
          ];
          tag.textContent = `📽️ BÀI GIẢNG TRÌNH CHIẾU • Slide ${idx + 1}/${totalSlides}: ${SLIDE_NAMES[idx].replace(/^\d+\.\s*/, '')}`;
          let bodyHtml = '';

          if (idx === 0) {
            // Slide 1: 32 x 16
            const pws = [1,2,3,4,5,6,7,8,9,10];
            bodyHtml = `
              <div class="p-4 rounded-2xl bg-slate-950/90 border-l-4 border-amber-400 text-xl sm:text-2xl text-white font-bold leading-snug">
                Năm 1614 chưa có máy tính: Làm sao tính nhanh <span class="text-amber-300">32 × 16</span> chỉ bằng phép <span class="text-emerald-300">CỘNG</span>?
              </div>
              <div class="overflow-x-auto"><table class="w-full text-center border-collapse text-base font-bold"><thead><tr class="bg-slate-800"><th class="p-2 border border-slate-700 text-amber-300">n</th>${pws.map(p=>`<th class="p-2 border border-slate-700 text-amber-300">${p}</th>`).join('')}</tr></thead><tbody><tr><td class="p-2 border border-slate-700 text-emerald-300">${mPow('2','n')}</td>${pws.map(p=>`<td class="p-2 border border-slate-700 text-white">${Math.pow(2,p)}</td>`).join('')}</tr></tbody></table></div>
              ${step >= 1
                ? `<div class="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-lg text-emerald-100 text-center font-bold">💡 32 = ${mPow('2','5')}, &nbsp;16 = ${mPow('2','4')} &nbsp;⇒&nbsp; 32 × 16 = ${mPow('2','5 + 4')} = ${mPow('2','9')} = <span class="text-amber-300">512</span>!</div>`
                : `<button type="button" data-deck-step="1" class="self-center px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">💡 Hiện gợi ý tách lũy thừa</button>`}`;
          } else if (idx === 1) {
            // Slide 2: Tìm x trong 2^x = 10 (Bước 0: HS đoán; Bước 1: 4 phương án; Bước 2: Câu hỏi định hướng & Ký hiệu)
            bodyHtml = `
              <div class="p-5 rounded-2xl bg-slate-950/95 border-2 border-rose-400/50 text-center space-y-2">
                <div class="text-xs font-extrabold uppercase text-rose-300">Thử thách mở đầu • Hãy dự đoán!</div>
                <div class="text-3xl sm:text-4xl font-extrabold text-white">Tìm số thực <span class="text-amber-300">x</span> thỏa mãn: &nbsp; ${mPow('2','x')} = 10</div>
                <div class="text-sm text-slate-300 italic">(Chưa dùng máy tính — Theo em x bằng bao nhiêu hoặc nằm trong khoảng nào?)</div>
              </div>
              ${step === 0 ? `<div class="flex justify-center"><button type="button" data-deck-step="1" class="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">💡 Hiện gợi ý (4 phương án lựa chọn)</button></div>` : ''}
              ${step >= 1 ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-bold">
                <div class="p-3 rounded-xl bg-slate-950 border border-slate-700 text-lg text-white">A. &nbsp; x = 3</div>
                <div class="p-3 rounded-xl bg-slate-950 border ${step >= 2 ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 text-white'} text-lg">B. &nbsp; 3 &lt; x &lt; 4</div>
                <div class="p-3 rounded-xl bg-slate-950 border border-slate-700 text-lg text-white">C. &nbsp; x = 4</div>
                <div class="p-3 rounded-xl bg-slate-950 border border-slate-700 text-lg text-white">D. &nbsp; x = 5</div>
              </div>` : ''}
              ${step === 1 ? `<div class="flex justify-center"><button type="button" data-deck-step="2" class="px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-sm cursor-pointer">🎯 Hiện câu hỏi định hướng &amp; Ký hiệu</button></div>` : ''}
              ${step >= 2 ? `<div class="p-4 rounded-2xl bg-sky-500/15 border border-sky-400/50 space-y-1.5 text-center">
                <div class="text-base sm:text-lg font-bold text-white">❓ Vì ${mPow('2','3')} = 8 &lt; 10 &lt; 16 = ${mPow('2','4')}, số mũ x nằm giữa 3 và 4 biểu diễn thế nào?</div>
                <div class="text-base text-emerald-200 font-bold">👉 Quy ước ký hiệu: <span class="text-amber-300 text-xl whitespace-nowrap">x = ${mLog('2','10')}</span></div>
                <div class="text-base text-emerald-200 font-bold"><em>"Muốn tính <span class="whitespace-nowrap">${mLog('a','b')}</span>, tìm xem a mũ mấy bằng b!"</em></div>
              </div>` : ''}`;
          } else if (idx === 2) {
            // Slide 3: Tên bài học
            bodyHtml = `
              <div class="p-8 rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950/60 border-2 border-amber-400/50 text-center space-y-4">
                <div class="inline-block px-4 py-1 rounded-full bg-amber-500/20 text-amber-300 text-sm font-extrabold uppercase tracking-wider">Toán 11 • Kết nối tri thức với cuộc sống</div>
                <div class="font-serif-title text-4xl sm:text-5xl font-extrabold text-white">BÀI 19: LÔGARIT</div>
                <div class="text-xl sm:text-2xl font-bold text-sky-300">Tiết 1: Khái niệm Lôgarit</div>
                <div class="text-sm text-slate-300 pt-2">Cả lớp ghi Tên bài &amp; Mục I (2ˣ = 10 ⇒ x = log₂10) vào vở giấy.</div>
              </div>`;
          } else if (idx === 3) {
            // Slide 4: Mục tiêu học tập WALT/WILF
            bodyHtml = `
              <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-base text-amber-100 font-bold text-center">🎯 WALT: Hiểu bản chất khái niệm, ký hiệu, ĐKXĐ và tính được giá trị lôgarit đơn giản.</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="p-4 rounded-2xl bg-slate-950 border border-sky-400/40 space-y-1.5"><div class="text-sm font-extrabold text-sky-300">🌶️ Mức 1 (Must)</div><div class="text-sm text-slate-100">Phát biểu định nghĩa <span class="whitespace-nowrap">α = ${mLog('a','b')} ⇔ ${mPow('a','α')} = b</span>, điều kiện <span class="whitespace-nowrap">0 &lt; a ≠ 1,</span> <span class="whitespace-nowrap">b &gt; 0</span> và 4 tính chất.</div></div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-amber-400/40 space-y-1.5"><div class="text-sm font-extrabold text-amber-300">🌶️🌶️ Mức 2 (Should)</div><div class="text-sm text-slate-100">Tính chính xác giá trị lôgarit (số mũ nguyên, âm, phân số) không bấm máy.</div></div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-violet-400/40 space-y-1.5"><div class="text-sm font-extrabold text-violet-300">🌶️🌶️🌶️ Mức 3 (Could)</div><div class="text-sm text-slate-100">Ước lượng, xét ĐKXĐ chứa tham số và sáng tác câu bẫy phản biện.</div></div>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-emerald-200 text-center">🗣️ <strong>5 Từ khóa (CALP):</strong> Cơ số (base) • Số mũ (exponent) • Lũy thừa (power) • ĐKXĐ (domain) • Lôgarit</div>`;
          } else if (idx === 4) {
            // Slide 5: Đo nhanh 2 phút (Ask)
            bodyHtml = `
              <div class="text-center text-base font-bold text-sky-200">⏱️ Không mở máy tính — Tự làm nhanh ra giấy nháp 3 câu sau trong 2 phút:</div>
              <div class="grid grid-cols-3 gap-3 text-center">
                <div class="p-5 rounded-2xl bg-slate-950 border border-sky-400/40 space-y-2"><div class="text-xs font-bold text-sky-300 uppercase">Câu 1 • Cơ bản</div><div class="text-3xl font-extrabold text-white">${mLog('2','16')} = ?</div></div>
                <div class="p-5 rounded-2xl bg-slate-950 border border-amber-400/40 space-y-2"><div class="text-xs font-bold text-amber-300 uppercase">Câu 2 • Số mũ âm</div><div class="text-3xl font-extrabold text-white">${mLog('3', mFrac('1','27'))} = ?</div></div>
                <div class="p-5 rounded-2xl bg-slate-950 border border-rose-400/40 space-y-2"><div class="text-xs font-bold text-rose-300 uppercase">Câu 3 • ĐKXĐ</div><div class="text-2xl font-extrabold text-white">${mLog('1','5')} có tồn tại không?</div></div>
              </div>`;
          } else if (idx === 5) {
            // Slide 6: Đáp án đo nhanh & Gợi ý chọn nhóm
            bodyHtml = `
              <div class="grid grid-cols-3 gap-3 text-center">
                <div class="p-3.5 rounded-2xl bg-slate-950 border border-emerald-400/50 space-y-1"><div class="text-xs text-slate-400">Câu 1: log₂16</div><div class="text-2xl font-extrabold text-emerald-300">= 4</div><div class="text-xs text-slate-300">Vì 2⁴ = 16</div></div>
                <div class="p-3.5 rounded-2xl bg-slate-950 border border-emerald-400/50 space-y-1"><div class="text-xs text-slate-400">Câu 2: log₃(1/27)</div><div class="text-2xl font-extrabold text-emerald-300">= −3</div><div class="text-xs text-slate-300">Vì 3⁻³ = 1/27</div></div>
                <div class="p-3.5 rounded-2xl bg-slate-950 border border-rose-400/50 space-y-1"><div class="text-xs text-slate-400">Câu 3: log₁5</div><div class="text-xl font-extrabold text-rose-300">Không tồn tại</div><div class="text-xs text-slate-300">Vì 1ˣ = 1 ≠ 5 ∀x</div></div>
              </div>
              <div class="grid grid-cols-3 gap-3 text-sm">
                <div class="p-3.5 rounded-2xl bg-sky-500/15 border border-sky-400/50"><strong class="text-sky-300">Đúng 1–2/3:</strong><br>👉 Vào <strong>Nhóm 1 (Game 3D)</strong> tự khám phá trực quan.</div>
                <div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/50"><strong class="text-amber-300">Đúng 3/3:</strong><br>👉 Vào <strong>Nhóm 2 (Phiếu nâng cao)</strong> + Answer Key góc bàn.</div>
                <div class="p-3.5 rounded-2xl bg-violet-500/15 border border-violet-400/50"><strong class="text-violet-300">Sai ≥ 2/3 hoặc thích nghe giảng:</strong><br>👉 Ngồi <strong>Nhóm 3</strong> học trực tiếp cùng Thầy.</div>
              </div>`;
          } else if (idx === 6) {
            // Slide 7: Nhiệm vụ bắt buộc 3 nhóm trước phút 32
            bodyHtml = `
              <div class="grid grid-cols-3 gap-3 text-sm">
                <div class="p-4 rounded-2xl bg-slate-950 border border-sky-400/50 space-y-2"><div class="font-extrabold text-sky-300 text-base">🎮 Nhóm 1: Game 3D</div><div>Vượt Trạm 2 → 3 → 4 trên máy.</div><div class="p-2 rounded-lg bg-sky-500/15 text-xs text-sky-100"><strong>Bắt buộc:</strong> Chép đủ Định nghĩa, 4 tính chất &amp; 3 bài mẫu vào vở trước phút 32.</div></div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-amber-400/50 space-y-2"><div class="font-extrabold text-amber-300 text-base">📝 Nhóm 2: Phiếu 8+2</div><div>Làm Phần I–III (8đ) + tự check đáp án úp góc bàn.</div><div class="p-2 rounded-lg bg-amber-500/15 text-xs text-amber-100"><strong>Bắt buộc:</strong> Sáng tác 1 câu bẫy &amp; chọn Hướng A (3 ớt+) hoặc Hướng B (Cố vấn + ký tên).</div></div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-violet-400/50 space-y-2"><div class="font-extrabold text-violet-300 text-base">🏫 Nhóm 3: Cùng Thầy</div><div>15' nghe thầy giảng chắc gốc + 10' luyện 6 bài cơ bản tại chỗ.</div><div class="p-2 rounded-lg bg-violet-500/15 text-xs text-violet-100"><strong>Mục tiêu:</strong> Hiểu 100% gốc để phút 32 tự tin làm bài chốt chung.</div></div>
              </div>`;
          } else if (idx === 7) {
            // Slide 8: 4 Quy định vàng
            bodyHtml = `
              <div class="grid grid-cols-2 gap-3 text-base">
                <div class="p-4 rounded-2xl bg-slate-950 border border-slate-700"><strong class="text-amber-300">1. Chọn trung thực:</strong> Dựa trên 3 câu đo nhanh, ổn định chỗ ngồi trong 30 giây.</div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-slate-700"><strong class="text-sky-300">2. Âm lượng vừa đủ:</strong> Giữ yên tĩnh cho Nhóm 3 nghe giảng và Nhóm 2 làm đề.</div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-slate-700"><strong class="text-emerald-300">3. Tự chủ kiểm chứng:</strong> Nhóm 1 dùng gợi ý &amp; nút 🟢/🟡/🔴; Nhóm 2 dùng Tờ Đáp án.</div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-rose-400/50"><strong class="text-rose-300">4. Quy tắc đổi nhóm 1 chiều:</strong> Không chạy qua lại! Bí thật sự mới xách vở sang hẳn Nhóm 3.</div>
              </div>`;
          } else if (idx === 8) {
            // Slide 9: II.1 Định nghĩa & ĐKXĐ (Giảng Nhóm 3 từng bước)
            bodyHtml = `
              <div class="p-4 rounded-2xl bg-slate-950 border border-amber-400/50 text-center space-y-1.5">
                <div class="text-xs font-bold text-amber-300 uppercase">II.1 Định nghĩa (Nhóm 3 ghi vở)</div>
                <div class="text-2xl sm:text-3xl font-extrabold text-white">Với 0 &lt; a ≠ 1, b &gt; 0: &nbsp; <span class="text-amber-300 whitespace-nowrap">α = ${mLog('a','b')} &nbsp;⇔&nbsp; ${mPow('a','α')} = b</span></div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="p-4 rounded-2xl bg-slate-950 border border-sky-400/40 space-y-1.5">
                  <div class="font-bold text-sky-300">❓ Vì sao phải có b &gt; 0?</div>
                  ${step >= 1 ? `<div class="text-sm text-white">Với a &gt; 0, lũy thừa aˣ luôn dương nên <strong>2ˣ = 0</strong> và <strong>2ˣ = −8</strong> đều vô nghiệm!</div>` : `<button type="button" data-deck-step="1" class="px-3 py-1.5 rounded-lg bg-sky-500/25 text-sky-200 text-xs font-bold cursor-pointer">Hiện giải thích b &gt; 0</button>`}
                </div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-rose-400/40 space-y-1.5">
                  <div class="font-bold text-rose-300">❓ Vì sao phải có a ≠ 1?</div>
                  ${step >= 2 ? `<div class="text-sm text-white">Vì 1ˣ luôn bằng 1 nên <strong>1ˣ = 5</strong> vô nghiệm, còn <strong>1ˣ = 1</strong> có vô số nghiệm!</div>` : `<button type="button" data-deck-step="2" class="px-3 py-1.5 rounded-lg bg-rose-500/25 text-rose-200 text-xs font-bold cursor-pointer">Hiện giải thích a ≠ 1</button>`}
                </div>
              </div>
              ${step >= 2 ? `<div class="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400 text-center text-sm font-extrabold text-rose-200">🚫 CHỐT ĐỎ: Không có lôgarit của số âm và số 0!</div>` : ''}`;
          } else if (idx === 9) {
            // Slide 10: II.2 4 Tính chất trực tiếp (chống học vẹt, hiện từng thẻ)
            const props = [
              { t: `${mLog('a','1')} = 0`, d: 'Suy thẳng từ a⁰ = 1' },
              { t: `${mLog('a','a')} = 1`, d: 'Suy thẳng từ a¹ = a' },
              { t: `${mPow('a', mLog('a','b'))} = b`, d: 'Vì logₐb là số mũ để a thành b' },
              { t: `${mLog('a', mPow('a','α'))} = α`, d: 'Hỏi a mũ mấy bằng aᵅ? Là α!' }
            ];
            bodyHtml = `
              <div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-base font-bold text-amber-100 text-center">
                ❓ 4 tính chất này là kiến thức mới phải học vẹt, hay suy thẳng từ <strong>a⁰ = 1, a¹ = a</strong> và định nghĩa?
              </div>
              <div class="grid grid-cols-2 gap-2.5 text-center">
                ${props.map((pr, k) => step >= k + 1
                  ? `<div class="p-4 rounded-2xl bg-slate-950 border border-emerald-400/50 space-y-1.5"><div class="text-xs text-emerald-300 font-bold">Tính chất ${k+1}</div><div class="text-xl font-extrabold text-white">${pr.t}</div><div class="text-xs text-slate-300">${pr.d}</div></div>`
                  : `<button type="button" data-deck-step="${k + 1}" class="p-4 rounded-2xl bg-slate-900 border border-dashed border-slate-600 hover:border-amber-400 text-amber-300 font-bold text-sm cursor-pointer">Hiện Tính chất ${k+1}</button>`
                ).join('')}
              </div>`;
          } else if (idx === 10) {
            // Slide 11: II.3 Ví dụ mẫu (I do) + Stop & Think 20s + 3 Bẫy
            bodyHtml = `
              <div class="grid grid-cols-2 gap-3">
                <div class="p-4 rounded-2xl bg-slate-950 border border-emerald-400/40 space-y-2">
                  <div class="font-extrabold text-emerald-300 text-sm uppercase">✍️ Ví dụ mẫu (I do &amp; Stop-and-Think)</div>
                  <div class="text-lg font-bold text-white"><span class="whitespace-nowrap">1) ${mLog('2','8')} = 3</span> <span class="text-sm font-normal text-slate-300 whitespace-nowrap">(vì 2³ = 8)</span></div>
                  ${step >= 1
                    ? `<div class="text-lg font-bold text-white"><span class="whitespace-nowrap">2) ${mLog('3', mFrac('1','27'))} = −3</span> <span class="text-sm font-normal text-emerald-300 whitespace-nowrap">(vì 3⁻³ = 1/27)</span></div>`
                    : `<div class="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400 text-sm text-amber-100 space-y-1.5"><div>⏸ <strong>Dừng 20 giây:</strong> ${mLog('3', mFrac('1','27'))} âm hay dương? (Giơ ngón cái!)</div><button type="button" data-deck-step="1" class="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer">Hiện đáp án VD2</button></div>`}
                  ${step >= 2
                    ? `<div class="text-lg font-bold text-white"><span class="whitespace-nowrap">3) ${mLog('4','2')} = ${mFrac('1','2')}</span> <span class="text-sm font-normal text-slate-300 whitespace-nowrap">(vì √4 = 2)</span></div>`
                    : (step === 1 ? `<button type="button" data-deck-step="2" class="px-3 py-1 rounded-lg bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer">Hiện VD3: log₄2</button>` : '')}
                </div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-rose-400/40 space-y-2">
                  <div class="font-extrabold text-rose-300 text-sm uppercase">⚠️ 3 Bẫy kinh điển (Không tồn tại)</div>
                  ${step >= 3
                    ? `<div class="space-y-1.5 text-base text-white">
                        <div><span class="whitespace-nowrap">• <strong>${mLog('1','5')}</strong>: vô nghĩa</span> <span class="whitespace-nowrap text-slate-300">(cơ số a = 1)</span></div>
                        <div><span class="whitespace-nowrap">• <strong>${mLog('2','(−4)')}</strong>: vô nghĩa</span> <span class="whitespace-nowrap text-slate-300">(b = −4 &lt; 0)</span></div>
                        <div><span class="whitespace-nowrap">• <strong>${mLog('3','0')}</strong>: vô nghĩa</span> <span class="whitespace-nowrap text-slate-300">(b = 0)</span></div>
                      </div>`
                    : `<button type="button" data-deck-step="3" class="px-4 py-2 rounded-xl bg-rose-500/25 border border-rose-400 text-rose-200 font-bold text-xs cursor-pointer">⚠️ Hiện 3 bẫy cần tránh</button>`}
                </div>
              </div>`;
          } else if (idx === 11) {
            // Slide 12: III. 6 Bài thực hành Nhóm 3 (22-32')
            const p3 = [
              { q: `1) ${mLog('2','32')}`, a: '= 5' }, { q: `2) ${mLog('5', mFrac('1','25'))}`, a: '= −2' }, { q: `3) ${mLog('9','3')}`, a: '= 1/2' },
              { q: `4) ${mLog('7','1')} + ${mLog('7','7')}`, a: '= 1' }, { q: `5) ${mPow('3', mLog('3','5'))}`, a: '= 5' }, { q: `6) ${mLog('10','0,01')}`, a: '= −2' }
            ];
            bodyHtml = `
              <div class="text-sm text-sky-200 text-center font-bold">⏱️ Phút 22–32 • Nhóm 3 giải vào vở đủ bước aˣ = b (Thầy đi kiểm tra Nhóm 1 &amp; 2)</div>
              <div class="grid grid-cols-3 gap-2.5 text-center">
                ${p3.map(item => `<div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-700"><div class="text-xl font-extrabold text-white">${item.q}</div>${step >= 1 ? `<div class="text-base font-bold text-emerald-300 mt-1">${item.a}</div>` : ''}</div>`).join('')}
              </div>
              <div class="flex justify-center">${step === 0 ? `<button type="button" data-deck-step="1" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer">👁️ Hiện đáp án chốt nhanh</button>` : `<span class="text-xs text-emerald-300 font-bold">✓ Đã hiện đáp án đối chiếu</span>`}</div>`;
          } else if (idx === 12) {
            // Slide 13: IV. Hội tụ cả 3 nhóm (32-40')
            bodyHtml = `
              <div class="text-center text-sm font-bold text-rose-200">🔒 Phút 32: Cả 3 nhóm khóa máy, cất phiếu — Làm chung 3 câu sau trong 3 phút!</div>
              <div class="grid grid-cols-3 gap-3 text-center">
                <div class="p-4 rounded-2xl bg-slate-950 border border-sky-400/50 space-y-1.5"><div class="text-xs text-sky-300 font-bold">Câu A • Cơ bản</div><div class="text-2xl font-extrabold text-white">${mLog('5','125')} = ?</div>${step >= 1 ? `<div class="text-base font-bold text-emerald-300">= 3 (vì 5³=125)</div>` : ''}</div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-amber-400/50 space-y-1.5"><div class="text-xs text-amber-300 font-bold">Câu B • Mũ âm/phân số</div><div class="text-xl font-extrabold text-white"><div>${mLog('2',mFrac('1','8'))} = ?</div><div>${mLog('4','2')} = ?</div></div>${step >= 1 ? `<div class="text-base font-bold text-emerald-300">= −3 và 1/2</div>` : ''}</div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-rose-400/50 space-y-1.5"><div class="text-xs text-rose-300 font-bold">Câu C • ĐKXĐ</div><div class="text-xl font-extrabold text-white"><div>${mLog('3','(−9)')}</div><div>có nghĩa không?</div></div>${step >= 1 ? `<div class="text-sm font-bold text-rose-300">Không (vì 3ˣ &gt; 0 ∀x)</div>` : ''}</div>
              </div>
              <div class="flex justify-center">${step === 0 ? `<button type="button" data-deck-step="1" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer">👁️ Hiện đáp án Vé rời</button>` : `<span class="text-xs text-emerald-300 font-bold">✓ Mời Nhóm 2 đọc 1 câu bẫy phản biện!</span>`}</div>`;
          } else {
            // Slide 14: Sơ kết & BTVN
            bodyHtml = `
              <div class="grid grid-cols-2 gap-3">
                <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/50 space-y-2 text-sm">
                  <div class="font-extrabold text-emerald-300 uppercase">📋 3 Câu chốt trước khi rời lớp</div>
                  <div><strong>1. Học gì?</strong> <span class="whitespace-nowrap">α = ${mLog('a','b')} ⇔ ${mPow('a','α')} = b</span> <span class="whitespace-nowrap">(0 &lt; a ≠ 1, b &gt; 0)</span> và 4 tính chất.</div>
                  <div><strong>2. Dùng làm gì?</strong> Tìm số mũ chưa biết trong aˣ = b &amp; thực tế.</div>
                  <div><strong>3. Tránh sai gì?</strong> Không có lôgarit số âm, số 0 &amp; cơ số 1.</div>
                </div>
                <div class="p-4 rounded-2xl bg-slate-950 border border-amber-400/50 space-y-2 text-sm">
                  <div class="font-extrabold text-amber-300 uppercase">🏠 Bài tập về nhà phân hóa</div>
                  <div>• <strong>🌶️ Must:</strong> Bài 6.9a, 6.9b (SGK tr.14)</div>
                  <div>• <strong>🌶️🌶️ Should:</strong> Làm thêm 6.9c, 6.9d</div>
                  <div>• <strong>🌶️🌶️🌶️ Could:</strong> Đọc trước Mục 2 (Quy tắc tính lôgarit)</div>
                </div>
              </div>`;
          }

          spot.innerHTML = `
            <div id="tv-deck-area" class="flex-1 min-h-0 flex flex-col justify-center overflow-hidden"><div id="tv-deck-fit" class="shrink-0 flex flex-col justify-center gap-3">${bodyHtml}</div></div>
            <div class="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <button id="btn-deck-prev" type="button" ${idx === 0 ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-xl bg-slate-800 disabled:opacity-40 text-slate-100 text-xs sm:text-sm font-bold cursor-pointer">◀ Slide trước</button>
              <div class="flex items-center gap-1 overflow-x-auto max-w-[60%] px-1">
                ${SLIDE_NAMES.map((nm, i) => `<button type="button" data-deck-go="${i}" title="${nm}" class="px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${i === idx ? 'bg-amber-400 text-slate-950 font-extrabold' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}">${i + 1}</button>`).join('')}
              </div>
              <button id="btn-deck-next" type="button" ${idx === totalSlides - 1 ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-xl bg-amber-400 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer">Slide tiếp ▶</button>
            </div>`;

          spot.querySelectorAll('[data-deck-step]').forEach(b => b.addEventListener('click', () => deckSet(state.tvDeckIdx, Number(b.dataset.deckStep))));
          spot.querySelectorAll('[data-deck-go]').forEach(b => b.addEventListener('click', () => deckSet(Number(b.dataset.deckGo), 0)));
          fitDeck(); [40, 160, 420].forEach(ms => setTimeout(fitDeck, ms));   // kiểu chữ được sinh sau một nhịp nên đo lại
          const dp = document.getElementById('btn-deck-prev');
          if (dp) dp.addEventListener('click', () => { if (state.tvDeckIdx > 0) deckSet(state.tvDeckIdx - 1, 0); });
          const dn = document.getElementById('btn-deck-next');
          if (dn) dn.addEventListener('click', () => { if (state.tvDeckIdx < totalSlides - 1) deckSet(state.tvDeckIdx + 1, 0); });
        } else {
          tag.textContent = '📌 IV. Phản biện Câu bẫy & Sơ kết (35–40 phút)';
          const traps = state.peerTraps.length ? state.peerTraps : [{ lab: 'Lab Edinburgh', stmt: 'log₁(5) = 5 vì 1⁵ = 5 — Đúng hay Sai?', answer: 'Sai', explain: 'Cơ số a phải khác 1 vì 1ˣ = 1 với mọi x.' }];
          state.tvTrapIdx = Math.max(0, Math.min(traps.length - 1, state.tvTrapIdx || 0));
          const tr = traps[state.tvTrapIdx];
          const lm = state.labMissions || {};
          const pieces = [
            { k: 'observer', ic: '🔭', name: 'Quan sát', def: 'Quy luật 2ˣ' },
            { k: 'challenger', ic: '⚖️', name: 'Phản biện', def: 'Ca bẫy ĐKXĐ' },
            { k: 'verifier', ic: '🧮', name: 'Kiểm chứng', def: 'Thử ngược a^(logₐb)' },
            { k: 'scribe', ic: '📜', name: 'Thư ký', def: 'Ký hiệu Lab' }
          ];
          spot.innerHTML = `<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div class="p-4 rounded-2xl bg-slate-950 border border-amber-400/50 flex flex-col justify-between gap-3">
                <div class="space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-xs font-bold text-amber-300 uppercase">🎯 Câu bẫy ${state.tvTrapIdx + 1}/${traps.length} • ${tr.lab}</div>
                    ${traps.length > 1 ? `<div class="flex gap-1"><button id="btn-tv-trap-prev" type="button" class="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer">◀</button><button id="btn-tv-trap-next" type="button" class="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer">▶</button></div>` : ''}
                  </div>
                  <div class="text-2xl font-bold text-white leading-snug">${tr.stmt}</div>
                  <div class="text-xs text-sky-200">💬 Đúng hay Sai? Dùng định nghĩa <em>aˣ = b</em> hoặc ĐKXĐ để phản biện.</div>
                </div>
                ${state.tvTrapReveal ? `<div class="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-sm text-emerald-200"><strong>Đáp án: ${tr.answer}</strong> — ${tr.explain}</div>` : `<button id="btn-tv-reveal-trap" type="button" class="self-start px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs whitespace-nowrap cursor-pointer">Hiện đáp án</button>`}
              </div>
              <div class="flex flex-col gap-2.5">
                <div class="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 space-y-1.5 text-xs">
                  <div class="font-bold text-emerald-300 uppercase">📋 Sơ kết 3 câu &amp; Mã khóa Tiết 2</div>
                  <div class="text-sm text-white leading-snug">1️⃣ Hôm nay học gì? &nbsp;•&nbsp; 2️⃣ Dùng để làm gì? &nbsp;•&nbsp; 3️⃣ Lưu ý tránh sai gì?</div>
                  <div class="text-emerald-200 text-xs font-semibold">🟢 <strong>Quy định:</strong> 90 giây chấm chéo vở giấy bằng <strong>bút xanh lá</strong> (đủ bước aˣ = b &amp; ĐKXĐ) trước khi nộp Vé rời!</div>
                  <div class="text-amber-300 font-mono text-xs">🔑 Mã khóa Tiết 2: <strong>BRIGGS-1617-LOG10</strong></div>
                </div>
                <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-700 space-y-2 flex-1">
                  <div class="text-xs font-bold text-sky-300 uppercase">🧩 Hộ chiếu 4 Mảnh ghép Lab ${state.myLab ? '(' + state.myLab.name + ')' : ''}</div>
                  <div class="grid grid-cols-2 gap-1.5">${pieces.map(p => {
                    const rec = lm[p.k];
                    return `<div class="p-2 rounded-xl border ${rec && rec.done ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-slate-900 border-slate-800'} text-xs">
                      <div class="font-bold truncate ${rec && rec.done ? 'text-emerald-200' : 'text-slate-400'}">${p.ic} ${p.name}</div>
                      <div class="text-[11px] text-white truncate mt-0.5">${rec && rec.done ? escapeHtml(rec.text) : `<span class="italic text-slate-500">${p.def}</span>`}</div>
                    </div>`;
                  }).join('')}</div>
                </div>
              </div>
            </div>`;
          const rev = document.getElementById('btn-tv-reveal-trap');
          if (rev) rev.addEventListener('click', () => { state.tvTrapReveal = true; sfxSuccess(); renderTVMode(); });
          const tp = document.getElementById('btn-tv-trap-prev');
          if (tp) tp.addEventListener('click', () => { state.tvTrapIdx = Math.max(0, (state.tvTrapIdx || 0) - 1); state.tvTrapReveal = false; sfxClick(); renderTVMode(); });
          const tn = document.getElementById('btn-tv-trap-next');
          if (tn) tn.addEventListener('click', () => { state.tvTrapIdx = Math.min(traps.length - 1, (state.tvTrapIdx || 0) + 1); state.tvTrapReveal = false; sfxClick(); renderTVMode(); });
        }
      }

    }

    function renderTeacherRoom() {
      const ctrl = document.getElementById('teacher-station-controls');
      ctrl.innerHTML = STATIONS.map(s => `<div class="p-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center text-xs"><span class="font-bold truncate">${s.icon} ${s.id}. ${s.name}</span><button type="button" data-tl="${s.id}" class="px-2.5 py-1 rounded-lg font-bold cursor-pointer ${state.unlockedStations[s.id]?'bg-emerald-500/20 text-emerald-300':'bg-rose-500/20 text-rose-300'}">${state.unlockedStations[s.id]?'🔓 Mở':'🔒 Khóa'}</button></div>`).join('');
      ctrl.querySelectorAll('[data-tl]').forEach(b => b.addEventListener('click', () => { const id=Number(b.dataset.tl); state.unlockedStations[id]=!state.unlockedStations[id]; sfxClick(); renderTeacherRoom(); updateHUD(); syncPublishCtrl(); }));
      document.getElementById('btn-teacher-pause-toggle').textContent = state.teacherPaused ? '▶ Mở khóa máy HS' : '⏸ Khóa máy HS';
      const uBtn = document.getElementById('btn-teacher-unlock-continue');
      if (uBtn) uBtn.classList.toggle('hidden', !state.teacherPaused);
      if (typeof highlightTeacherPhase === 'function') highlightTeacherPhase(40 * 60 - state.timerSeconds);
      const remoteNow = document.getElementById('remote-now');
      if (remoteNow) remoteNow.textContent = state.tvSlide === 'deck' && state.tvBoardOpen ? `${getLiveSlideSummary().tag}${DECK_STEPS[state.tvDeckIdx] ? ` (bước ${state.tvDeckStep}/${DECK_STEPS[state.tvDeckIdx]})` : ''}` : 'Bấm ▶ để mở bộ 14 slide';
      document.getElementById('btn-teacher-hints-toggle').textContent = `💡 Gợi ý cho HS: ${state.hintsEnabled?'BẬT':'TẮT'}`;
      const myPct = Math.round((getCompletedCount()/5)*100);
      const tierLabel = { locked: 'Đang khám phá chung', support: '🌱 Hỗ trợ (Cơ bản)', core: '★ Trọng tâm', advanced: '🚀 Nâng cao' }[state.adaptiveTier];
      const livePeers = syncLivePeers();
      const tierName = { locked: 'Đang khám phá chung', support: '🌱 Hỗ trợ', core: '★ Trọng tâm', advanced: '🚀 Nâng cao' };
      const sigIcon = { red: '🔴', yellow: '🟡', green: '🟢' };
      const sigOrder = { red: 0, yellow: 1, green: 2 };
      const sigBorder = { red: 'border-rose-500/70 bg-rose-950/25', yellow: 'border-amber-400/60 bg-amber-950/20', green: 'border-emerald-500/30 bg-slate-950' };
      document.getElementById('teacher-groups-table').innerHTML = livePeers
        ? [...livePeers].sort((a, b) => (sigOrder[a.sig || 'green'] - sigOrder[b.sig || 'green']) || (b.done.length - a.done.length)).map(p => {
            const sg = p.sig || 'green';
            return `<div class="p-3 rounded-xl ${sigBorder[sg]} border flex justify-between text-xs"><div><div class="font-bold">${sigIcon[sg]} ${escapeHtml(p.name)}</div><div class="text-amber-300">${escapeHtml(tierName[p.tier] || p.tier)} • đang ở ${p.cur >= 6 ? 'mở rộng ⭐' : 'Trạm ' + p.cur}</div></div><span class="font-mono font-bold text-emerald-300">${p.done.length}/5 trạm${p.ext ? ` • ⭐${p.ext}/6` : ''}</span></div>`;
          }).join('')
        : `<div class="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">${state.roomCode ? `Chưa có HS nào nối vào phòng <strong class="text-white font-mono">${escapeHtml(state.roomCode)}</strong>. HS nhập mã này ở màn hình vào game.` : 'Chưa có phòng lớp. Bấm <strong class="text-white">Tạo mã phòng</strong> ở trên rồi đọc mã cho HS.'}</div>`;
      document.getElementById('teacher-common-errors').innerHTML = `<li class="p-2 rounded bg-slate-950 border border-slate-800">• Nhầm cơ số & kết quả khi viết dạng mũ.</li><li class="p-2 rounded bg-slate-950 border border-slate-800">• Quên điều kiện a ≠ 1, b &gt; 0.</li><li class="p-2 rounded bg-slate-950 border border-slate-800">• Lần thử lại phiên này: <strong class="text-amber-300">${state.wrongAttempts}</strong>.</li>`;
      const sigEl = document.getElementById('teacher-signals-list');
      const sigCnt = document.getElementById('teacher-sig-count');
      if (sigCnt) sigCnt.textContent = String(state.studentSignals.length);
      if (sigEl) sigEl.innerHTML = state.studentSignals.length ? state.studentSignals.map(s => `<div class="p-2 rounded-lg bg-rose-950/50 border border-rose-500/35"><span class="font-mono text-rose-300">[${escapeHtml(s.time)}]</span> <strong>${escapeHtml(s.who)}:</strong> ${escapeHtml(s.text)}</div>`).join('') : '<div class="text-slate-500 italic">Chưa có tín hiệu cần hỗ trợ mới từ học sinh.</div>';
      const trapEl = document.getElementById('teacher-traps-list');
      if (trapEl) trapEl.innerHTML = state.peerTraps.map(tr => `<div class="p-2 rounded-lg bg-slate-950 border border-amber-500/30"><div class="text-amber-300 font-bold">${escapeHtml(tr.lab)}</div><div class="text-slate-100">${escapeHtml(tr.stmt)}</div><div class="text-emerald-300 text-[11px]">→ ${escapeHtml(tr.answer)}: ${escapeHtml(tr.explain)}</div></div>`).join('');
      document.getElementById('teacher-dc-log').innerHTML = state.dcLog.map(i => `<div class="p-1.5 rounded bg-slate-950 border border-slate-800"><span class="font-mono text-emerald-400 mr-1">[${i.time}]</span>${i.text}</div>`).join('');
    }


    // ================= SYNC: ĐỒNG BỘ LỚP HỌC (MQTT) =================
    // Mỗi máy nối CÙNG LÚC tới mọi máy chủ trung gian còn sống, gửi lên tất cả và bỏ bản tin trùng.
    // Nhờ vậy hai máy luôn thấy nhau miễn là có chung ít nhất một máy chủ; một máy chủ chết không làm lạc phòng.
    // Kênh công cộng, không mật khẩu: chỉ dùng cho điều phối trong giờ học, không dùng cho điểm chính thức.
    const SYNC = {
      links: [], connected: false, clientId: 'mv' + Math.random().toString(36).slice(2, 10),
      progTimer: null, posTimer: null, sweepTimer: null, beatTimer: null, readyTimer: null,
      joinAt: 0, rev: 0, src: '', acceptAt: 0, ready: false, dirty: false,
      lastCtrlAt: 0, tvSeenAt: 0, lastPosAt: 0, msgN: 0, seen: new Set(), outbox: [], pointerDown: false
    };
    const CTRL_STALE_MS = 50 * 60 * 1000;   // lệnh còn lưu trên máy chủ quá 50 phút là của tiết trước
    const PEER_TTL_MS = 20000;              // quá 20 giây không thấy thì ẩn nhân vật
    const TEACHER_TTL_MS = 30000;           // quá 30 giây không nghe GV thì coi là GV vắng phòng
    const clip = (v, n) => String(v ?? '').slice(0, n);
    const cidOk = (v) => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/.test(v);
    const roomTopic = (kind) => `mv1614/${state.roomCode}/${kind}`;
    document.addEventListener('pointerdown', () => { SYNC.pointerDown = true; }, true);
    ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => { setTimeout(() => { SYNC.pointerDown = false; }, 80); }, true));
    // Không vẽ lại màn GV/TV đúng lúc thầy đang bấm nút (nếu vẽ lại giữa chừng thì cú bấm bị mất)
    function whenNotPressing(fn) { if (!SYNC.pointerDown) fn(); else setTimeout(() => whenNotPressing(fn), 150); }

    function syncBrokers() {
      const q = new URLSearchParams(location.search).get('mqtt');
      if (q) return q.split(',').map(s => s.trim()).filter(Boolean);
      return ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081'];
    }
    function mqttEncLen(n) { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 0x80; out.push(b); } while (n > 0); return out; }
    function mqttStr(s) { const e = new TextEncoder().encode(s); return [(e.length >> 8) & 255, e.length & 255, ...e]; }
    function mqttPacket(type, payload) { return new Uint8Array([type, ...mqttEncLen(payload.length), ...payload]); }
    function linkSend(link, bytes) { if (link.ws && link.ws.readyState === 1) { try { link.ws.send(bytes); } catch (e) {} } }
    function mqttPublish(topic, text, retain) {
      const pkt = mqttPacket(retain ? 0x31 : 0x30, [...mqttStr(topic), ...new TextEncoder().encode(text)]);
      SYNC.links.forEach(l => { if (l.ok) linkSend(l, pkt); });
    }
    function linkOpen(link) {
      clearTimeout(link.timer);
      if (!SYNC.links.includes(link) || (link.ws && link.ws.readyState <= 1)) return;
      link.buf = new Uint8Array(0);
      let ws;
      try { ws = new WebSocket(link.url, 'mqtt'); } catch (e) { linkRetry(link); return; }
      link.ws = ws; link.triedAt = Date.now(); ws.binaryType = 'arraybuffer';
      clearTimeout(link.openTimer);
      link.openTimer = setTimeout(() => { if (!link.ok) { try { ws.close(); } catch (e) {} linkDown(link, ws); } }, 9000);
      ws.onopen = () => linkSend(link, mqttPacket(0x10, [...mqttStr('MQTT'), 4, 2, 0, 60, ...mqttStr(SYNC.clientId)]));
      ws.onmessage = (ev) => { if (link.ws === ws) linkHandle(link, new Uint8Array(ev.data)); };
      ws.onclose = () => linkDown(link, ws);
      ws.onerror = () => { try { ws.close(); } catch (e) {} };
    }
    function linkDown(link, ws) {
      if (link.ws !== ws) return;
      link.ws = null; link.ok = false; clearTimeout(link.openTimer); clearInterval(link.ping);
      SYNC.connected = SYNC.links.some(l => l.ok); state.syncConnected = SYNC.connected; syncStatusUI();
      linkRetry(link);
    }
    function linkRetry(link) {
      if (!SYNC.links.includes(link)) return;
      clearTimeout(link.timer);
      const wait = Math.min(60000, 1500 * Math.pow(2, Math.min(link.retry++, 6))) * (0.8 + Math.random() * 0.4);
      link.timer = setTimeout(() => linkOpen(link), wait);
    }
    function linkHandle(link, bytes) {
      link.lastRx = Date.now();
      const all = new Uint8Array(link.buf.length + bytes.length); all.set(link.buf); all.set(bytes, link.buf.length); link.buf = all;
      while (link.buf.length >= 2) {
        let mult = 1, len = 0, i = 1, complete = false;
        while (i < link.buf.length && i < 5) { const b = link.buf[i++]; len += (b & 127) * mult; mult *= 128; if (!(b & 128)) { complete = true; break; } }
        if (!complete || link.buf.length < i + len) break;
        const head = link.buf[0], type = head >> 4, body = link.buf.slice(i, i + len);
        link.buf = link.buf.slice(i + len);
        if (type === 2) { // CONNACK
          if (body[1] !== 0) { try { link.ws.close(); } catch (e) {} return; }
          linkReady(link);
        } else if (type === 3) { // PUBLISH
          const tl = (body[0] << 8) | body[1];
          const topic = new TextDecoder().decode(body.slice(2, 2 + tl));
          const off = 2 + tl + (((head >> 1) & 3) ? 2 : 0);
          let m = null;
          try { m = JSON.parse(new TextDecoder().decode(body.slice(off))); } catch (e) { continue; }
          try { syncDispatch(topic, m, !!(head & 1)); } catch (e) { console.warn('sync', e); }
        }
      }
    }
    function linkReady(link) {
      const firstLink = !SYNC.connected;
      clearTimeout(link.openTimer);
      link.ok = true; link.retry = 0; SYNC.connected = true; state.syncConnected = true;
      clearInterval(link.ping);
      link.ping = setInterval(() => {
        linkSend(link, new Uint8Array([0xC0, 0]));
        if (Date.now() - link.lastRx > 55000) { const ws = link.ws; try { ws.close(); } catch (e) {} linkDown(link, ws); }
      }, 20000);
      const topics = state.syncRole === 'student' ? ['ctrl', 'pos/+', 'lab', 'tug', 'trap', 'chat', 'bye'] : ['ctrl', 'prog/+', 'tug', 'sig', 'trap', 'bye'];
      topics.forEach(t => linkSend(link, mqttPacket(0x82, [0, 7, ...mqttStr(roomTopic(t)), 0])));
      if (state.syncRole === 'student') { syncSendProgress(); syncSendPos(); }
      else if (!SYNC.ready && !SYNC.readyTimer) SYNC.readyTimer = setTimeout(syncTeacherReady, 1600); // chờ nhận trạng thái sẵn có của phòng trước khi phát lệnh
      else if (SYNC.ready) syncBeat();
      if (firstLink) { const q = SYNC.outbox.splice(0); q.forEach(x => syncEvent(x.kind, x.obj)); }
      syncStatusUI();
    }
    function syncDispatch(topic, m, retained) {
      if (!m || typeof m !== 'object' || !topic.startsWith(`mv1614/${state.roomCode}/`)) return;
      const kind = topic.split('/')[2];
      if (kind === 'ctrl') { applyCtrl(m, retained); return; }
      if (!cidOk(m.cid) || m.cid === SYNC.clientId) return;
      if (kind === 'pos') { applyPeerPos(m); return; }
      if (kind === 'prog') { applyProgress(m); return; }
      if (m.mid) { // tin sự kiện: cùng một tin đến từ nhiều máy chủ chỉ xử lý một lần
        const id = clip(m.mid, 60);
        if (SYNC.seen.has(id)) return;
        SYNC.seen.add(id);
        if (SYNC.seen.size > 800) SYNC.seen.delete(SYNC.seen.values().next().value);
      }
      if (kind === 'tug') applyTugEvent(m);
      else if (kind === 'sig') applySignal(m);
      else if (kind === 'trap') applyTrap(m);
      else if (kind === 'chat') applyChat(m);
      else if (kind === 'lab') applyLabMission(m);
      else if (kind === 'bye') { delete world.liveLabPos[m.cid]; delete state.peers[m.cid]; syncRebuildLabs(); syncLabTeammates(); }
    }
    // Gửi 1 tin sự kiện. Mất mạng thì giữ lại, có mạng sẽ tự gửi. Trả về: 'sent' | 'queued' | 'solo'
    function syncEvent(kind, obj) {
      if (!state.roomCode) return 'solo';
      const msg = { ...obj, cid: SYNC.clientId, mid: obj.mid || `${SYNC.clientId}.${++SYNC.msgN}.${Date.now().toString(36)}`, ts: Date.now() };
      if (!SYNC.connected) { SYNC.outbox.push({ kind, obj: msg }); if (SYNC.outbox.length > 12) SYNC.outbox.shift(); return 'queued'; }
      mqttPublish(roomTopic(kind), JSON.stringify(msg));
      return 'sent';
    }
    function syncJoin(room, role) {
      syncLeaveRoom();
      state.roomCode = room; state.syncRole = role;
      Object.assign(SYNC, { joinAt: Date.now(), rev: 0, src: '', acceptAt: 0, ready: false, dirty: false, lastCtrlAt: 0, tvSeenAt: 0, readyTimer: null, outbox: [] });
      state.peerTraps = state.peerTraps.filter(t => !t.sample);   // vào phòng thật thì bỏ câu bẫy minh họa
      SYNC.seen.clear(); state.peers = {}; world.liveLabPos = {}; state.liveLabs = {}; syncLabTeammates();
      const el = document.getElementById('sync-room-code'); if (el) el.textContent = room;
      SYNC.links = syncBrokers().map(url => ({ url, ws: null, ok: false, buf: new Uint8Array(0), retry: 0, timer: null, openTimer: null, ping: null, lastRx: 0, triedAt: 0 }));
      SYNC.links.forEach(linkOpen);
      SYNC.progTimer = setInterval(syncSendProgress, 10000);
      SYNC.posTimer = setInterval(syncSendPos, 1200);
      SYNC.sweepTimer = setInterval(syncSweep, 3000);
      SYNC.beatTimer = setInterval(syncBeat, 8000);
      syncStatusUI();
    }
    function syncLeaveRoom() {
      ['progTimer', 'posTimer', 'sweepTimer', 'beatTimer'].forEach(k => { clearInterval(SYNC[k]); SYNC[k] = null; });
      clearTimeout(SYNC.readyTimer); SYNC.readyTimer = null;
      const old = SYNC.links; SYNC.links = []; SYNC.connected = false; state.syncConnected = false;
      old.forEach(l => { clearTimeout(l.timer); clearTimeout(l.openTimer); clearInterval(l.ping); const ws = l.ws; l.ws = null; l.ok = false; if (ws) { try { ws.close(); } catch (e) {} } });
    }
    function syncWake() { // có mạng lại hoặc mở lại màn hình: nối ngay, không chờ
      SYNC.links.forEach(l => { if (!l.ok && !l.ws && Date.now() - l.triedAt > 2500) { l.retry = 0; linkOpen(l); } });
    }
    window.addEventListener('online', syncWake);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncWake(); });

    // ----- Lệnh điều phối: máy GV và máy chiếu TV luôn giữ chung một trạng thái -----
    function ctrlSnapshot() {
      const now = Date.now(), elapsed = 2400 - state.timerSeconds;
      return {
        v: 2, rev: SYNC.rev, src: SYNC.src, from: SYNC.clientId, tv: state.mode === 'tv', ts: now,
        paused: !!state.teacherPaused, pauseCp: state.currentPauseCp || 0,
        headline: document.getElementById('pause-headline').textContent, message: document.getElementById('pause-message').textContent,
        locks: state.unlockedStations, hints: state.hintsEnabled,
        plan: state.classPlanMode, skipS1: state.classPlanMode === 'B',
        slide: state.tvSlide, board: !!state.tvBoardOpen, deckIdx: state.tvDeckIdx || 0, deckStep: state.tvDeckStep || 0, stdStep: state.tvStdStep || 0,
        run: !!state.timerRunning, elapsed, timerStartAt: state.timerRunning ? now - elapsed * 1000 : null,
        autoPause: !!state.autoPauseEnabled, ap1: !!state.autoPausedCp1, ap2: !!state.autoPausedCp2, cp1: state.cp1TargetSec, cp2: state.cp2TargetSec,
        tugActive: !!state.tugActive, tugLeft: state.tugActive ? Math.max(0, state.tugEndAt - now) : 0, tugEndAt: state.tugEndAt || 0, tugRed: state.tugRed || 0, tugBlue: state.tugBlue || 0
      };
    }
    function syncPublishCtrl() {
      if (state.syncRole !== 'teacher') return;
      if (!SYNC.ready) { SYNC.dirty = true; return; }
      SYNC.rev += 1; SYNC.src = SYNC.clientId; SYNC.acceptAt = Date.now();
      if (SYNC.connected) mqttPublish(roomTopic('ctrl'), JSON.stringify(ctrlSnapshot()), true);
    }
    function syncBeat() { // nhắc lại trạng thái để máy vào trễ hoặc vừa rớt mạng bắt kịp
      if (state.syncRole !== 'teacher' || !SYNC.ready || !SYNC.connected) return;
      mqttPublish(roomTopic('ctrl'), JSON.stringify(ctrlSnapshot()), true);
    }
    function syncTeacherReady() {
      SYNC.readyTimer = null; SYNC.ready = true;
      const adopted = !!SYNC.src && !SYNC.dirty;
      SYNC.dirty = false;
      if (adopted) syncBeat(); else syncPublishCtrl();
      syncStatusUI();
    }
    function applyCtrl(m, retained) {
      if (m.from === SYNC.clientId) return;
      const now = Date.now(), legacy = m.v !== 2;
      const age = Math.max(0, now - (Number(m.ts) || 0));
      const rev = Number(m.rev) || 0, src = clip(m.src || m.from, 32);
      if (retained && age > CTRL_STALE_MS) { if (state.syncRole === 'teacher') SYNC.rev = Math.max(SYNC.rev, rev); return; }
      if (legacy && state.syncRole === 'teacher') return;
      if (!retained) { SYNC.lastCtrlAt = now; if (m.tv) SYNC.tvSeenAt = now; }
      if (state.syncRole === 'teacher' && !SYNC.ready && SYNC.dirty) { SYNC.rev = Math.max(SYNC.rev, rev); return; } // GV vừa bấm gì đó trước khi nhận trạng thái cũ: giữ ý GV
      const newer = rev > SYNC.rev || (rev === SYNC.rev && src > SYNC.src);
      const same = rev === SYNC.rev && src === SYNC.src;
      const lost = now - SYNC.acceptAt > 20000; // nguồn lệnh cũ đã im lâu: nhận nguồn mới
      if (!legacy && !newer && !same && !lost) return;
      if (!legacy) { SYNC.rev = rev; SYNC.src = src; }
      SYNC.acceptAt = now;
      const lag = retained ? age : 0;
      applyCtrlTimer(m, lag);
      if (same && !legacy) { syncTugScore(m); syncStatusUI(); return; }
      if (state.syncRole === 'student') applyCtrlStudent(m, lag);
      else if (state.syncRole === 'teacher') applyCtrlTeacher(m, lag);
      syncStatusUI();
    }
    function paintTimers() {
      const t = formatTime(state.timerSeconds);
      ['hud-timer', 'tv-timer', 'tv-fs-timer', 'teacher-timer'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = t; });
    }
    function applyCtrlTimer(m, lag) {
      let sec = null;
      if (typeof m.elapsed === 'number') sec = 2400 - Math.round(m.elapsed + (m.run && !m.paused ? lag / 1000 : 0));
      else if (m.timerStartAt) sec = 2400 - Math.floor((Date.now() - m.timerStartAt) / 1000);
      if (sec === null) return;
      sec = Math.max(0, Math.min(2400, sec));
      state.timerRunning = typeof m.run === 'boolean' ? m.run : true;
      if (Math.abs(sec - state.timerSeconds) > 2) { state.timerSeconds = sec; paintTimers(); }
    }
    function applyCtrlSlide(m) {
      if (!m.slide) return;
      state.tvSlide = clip(m.slide, 12);
      if (typeof m.board === 'boolean') state.tvBoardOpen = m.board;
      if (typeof m.deckIdx === 'number') state.tvDeckIdx = Math.max(0, Math.min(13, m.deckIdx));
      if (typeof m.deckStep === 'number') state.tvDeckStep = Math.max(0, Math.min(6, m.deckStep));
      if (typeof m.stdStep === 'number') state.tvStdStep = Math.max(0, Math.min(4, m.stdStep));
      updateAcademyBoardTex();
      if (!document.getElementById('student-slide-modal').classList.contains('hidden')) refreshStudentSlideModal();
    }
    function applyCtrlStudent(m, lag) {
      if (typeof m.hints === 'boolean') { state.hintsEnabled = m.hints; document.body.classList.toggle('hints-off', !m.hints); }
      applyCtrlSlide(m);
      const plan = m.plan === 'A' || m.plan === 'B' ? m.plan : (typeof m.skipS1 === 'boolean' ? (m.skipS1 ? 'B' : 'A') : null);
      if (plan) {
        state.classPlanMode = plan;
        if (plan === 'B') {
          document.getElementById('lab-modal').classList.add('hidden');
          if (!state.completedStations[1]) { state.completedStations[1] = true; showToast('🧭 Chế độ 3 Nhóm: Đã xong Khởi động cùng lớp — Mời em vào thẳng Trạm 2!', 'info'); syncSendProgress(); }
        }
      }
      applyTugState(m, lag);
      if (m.locks) [1, 2, 3, 4, 5].forEach(id => { if (typeof m.locks[id] === 'boolean') state.unlockedStations[id] = m.locks[id]; });
      const rb = document.getElementById('btn-resume-from-pause');
      if (m.paused) {
        state.remotePaused = true; state.teacherPaused = true;
        if (m.headline) document.getElementById('pause-headline').textContent = clip(m.headline, 160);
        if (m.message) document.getElementById('pause-message').textContent = clip(m.message, 260);
        if (rb) rb.textContent = '⏸ Chờ GV cho tiếp tục…';
        if (state.mode === 'student') document.getElementById('teacher-pause-overlay').classList.remove('hidden');
      } else if (state.remotePaused) {
        state.remotePaused = false; state.teacherPaused = false;
        if (rb) rb.textContent = 'Tiếp tục nghiên cứu';
        document.getElementById('teacher-pause-overlay').classList.add('hidden');
        showToast('▶ GV cho lớp tiếp tục nghiên cứu!', 'success');
      }
      updateHUD();
    }
    function applyCtrlTeacher(m, lag) {
      state.teacherPaused = !!m.paused; state.currentPauseCp = Number(m.pauseCp) || 0;
      if (m.headline) document.getElementById('pause-headline').textContent = clip(m.headline, 160);
      if (m.message) document.getElementById('pause-message').textContent = clip(m.message, 260);
      if (!m.paused) document.getElementById('teacher-pause-overlay').classList.add('hidden');
      if (m.locks) [1, 2, 3, 4, 5].forEach(id => { if (typeof m.locks[id] === 'boolean') state.unlockedStations[id] = m.locks[id]; });
      if (typeof m.hints === 'boolean') { state.hintsEnabled = m.hints; document.getElementById('btn-sync-hints').textContent = m.hints ? '💡 Gợi ý: Bật' : '🚫 Gợi ý: Tắt'; }
      if (m.plan === 'A' || m.plan === 'B') state.classPlanMode = m.plan;
      state.autoPauseEnabled = !!m.autoPause; state.autoPausedCp1 = !!m.ap1; state.autoPausedCp2 = !!m.ap2;
      if (m.cp1) state.cp1TargetSec = m.cp1;
      if (m.cp2) state.cp2TargetSec = m.cp2;
      paintPlanUI();
      applyCtrlSlide(m);
      applyTugState(m, lag);
      updateTvDockHighlight(state.tvBoardOpen ? state.tvSlide : 'none');
      whenNotPressing(() => { if (state.mode === 'tv') renderTVMode(); else if (state.mode === 'teacher') renderTeacherRoom(); });
    }

    // ----- Bạn cùng phòng, Lab, tiến độ, tín hiệu -----
    function syncSendPos() {
      if (state.syncRole !== 'student' || !SYNC.connected || state.mode !== 'student') return;
      SYNC.lastPosAt = Date.now();
      const me = state.myLab ? state.myLab.members.find(m => m.isMe) : null;
      mqttPublish(roomTopic(`pos/${SYNC.clientId}`), JSON.stringify({
        cid: SYNC.clientId, name: state.playerName, lab: state.myLab ? state.myLab.name : '', labAt: state.myLab ? (state.myLab.at || 0) : 0,
        roleId: normalizeRoleId(me && me.roleId),
        x: Math.round(world.avatarPos.x * 100) / 100, z: Math.round(world.avatarPos.z * 100) / 100, yaw: Math.round(world.avatarYaw * 100) / 100
      }));
    }
    function applyPeerPos(m) {
      if (state.syncRole !== 'student') return;
      const old = world.liveLabPos[m.cid];
      if (!old && Object.keys(world.liveLabPos).length >= 60) return;
      const num = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-40, Math.min(40, n)) : 0; };
      const p = { cid: m.cid, name: clip(m.name || 'Học sinh', 30), lab: clip(m.lab, 40), labAt: Number(m.labAt) || 0, roleId: normalizeRoleId(m.roleId), x: num(m.x), z: num(m.z), yaw: num(m.yaw), seen: Date.now() };
      world.liveLabPos[m.cid] = p;
      const joinedMyLab = state.myLab && p.lab === state.myLab.name && (!old || old.lab !== p.lab);
      if (!old && Date.now() - SYNC.lastPosAt > 400) syncSendPos();   // bạn mới vào thấy mình ngay
      if (joinedMyLab) LAB_ROLES.forEach(r => { const d = state.labMissions[r.id]; if (d && d.done) syncEvent('lab', { lab: state.myLab.name, rid: r.id, by: d.by, text: d.text }); });
      if (!old || old.name !== p.name || old.lab !== p.lab || old.roleId !== p.roleId) { syncRebuildLabs(); syncLabTeammates(); syncStatusUI(); }
    }
    function syncRebuildLabs() {
      const labs = {};
      Object.values(world.liveLabPos).forEach(p => { if (p.lab) (labs[p.lab] = labs[p.lab] || { id: p.lab, name: p.lab, members: [] }).members.push({ cid: p.cid, name: p.name, roleId: p.roleId, labAt: p.labAt }); });
      if (state.myLab) {
        const me = state.myLab.members.find(x => x.isMe) || { name: state.playerName, roleId: 'observer', isMe: true };
        me.cid = SYNC.clientId;
        const live = SYNC.connected ? (labs[state.myLab.name] ? labs[state.myLab.name].members : []) : state.myLab.members.filter(x => !x.isMe && !x.guest);
        const guests = state.myLab.members.filter(x => x.guest && !live.some(p => p.name === x.name));
        // Hai bạn cùng bấm vào chỗ cuối: ai vào sau thì được mời chọn Lab khác
        const order = [...live.map(p => ({ cid: p.cid, at: p.labAt || 0 })), { cid: SYNC.clientId, at: state.myLab.at || 0 }].sort((a, b) => a.at - b.at || (a.cid < b.cid ? -1 : 1));
        if (SYNC.connected && order.length > 4 && order.findIndex(o => o.cid === SYNC.clientId) >= 4) {
          const full = state.myLab.name; state.myLab = null; syncSendPos(); updateHUD();
          showToast(`Phòng ${full} vừa đủ 4 bạn — em chọn Lab khác nhé!`, 'warn');
        } else {
          state.myLab.members = [me, ...live, ...guests].slice(0, 4);
          labs[state.myLab.name] = { id: state.myLab.name, name: state.myLab.name, members: state.myLab.members };
        }
      }
      state.liveLabs = labs;
      const modal = document.getElementById('lab-modal');
      if (modal && !modal.classList.contains('hidden') && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#lab-modal input'))) whenNotPressing(renderLabModal);
    }
    function applyLabMission(m) {
      const rid = normalizeRoleId(m.rid);
      if (!state.myLab || m.lab !== state.myLab.name || !state.labMissions[rid] || state.labMissions[rid].done) return;
      state.labMissions[rid] = { done: true, by: clip(m.by, 30), text: clip(m.text, 120) };
      updateHUD();
      if (!document.getElementById('lab-modal').classList.contains('hidden')) renderLabModal();
    }
    function syncSweep() {
      const now = Date.now(); let gone = false;
      Object.keys(world.liveLabPos).forEach(cid => { if (now - world.liveLabPos[cid].seen > PEER_TTL_MS) { delete world.liveLabPos[cid]; gone = true; } });
      if (gone) { syncRebuildLabs(); syncLabTeammates(); }
      syncStatusUI();
    }
    function syncSendProgress() {
      if (state.syncRole !== 'student' || !SYNC.connected) return;
      const done = [1, 2, 3, 4, 5].filter(id => state.completedStations[id]);
      const cur = [1, 2, 3, 4, 5].find(id => !state.completedStations[id]) || 6;
      mqttPublish(roomTopic(`prog/${SYNC.clientId}`), JSON.stringify({ cid: SYNC.clientId, name: state.playerName, done, cur, tier: state.adaptiveTier, msc: state.mscAchieved, ext: Object.keys(state.extDone).length, pts: state.researchPoints, sig: state.mySignal, ts: Date.now() }), false);
    }
    let lastPeerRender = 0, peerRenderTimer = null;
    function applyProgress(m) {
      if (state.syncRole !== 'teacher') return;
      const isNew = !state.peers[m.cid];
      if (isNew && Object.keys(state.peers).length >= 80) return;
      const msc = m.msc && typeof m.msc === 'object' ? m.msc : {};
      state.peers[m.cid] = {
        cid: m.cid, name: clip(m.name || 'Học sinh', 30),
        done: Array.isArray(m.done) ? [1, 2, 3, 4, 5].filter(i => m.done.includes(i)) : [],
        cur: Math.max(1, Math.min(6, Number(m.cur) || 1)),
        tier: ['locked', 'support', 'core', 'advanced'].includes(m.tier) ? m.tier : 'locked',
        msc: { m: !!msc.m, s: !!msc.s, c: !!msc.c }, ext: Math.max(0, Math.min(6, Number(m.ext) || 0)),
        sig: ['green', 'yellow', 'red'].includes(m.sig) ? m.sig : 'green', seen: Date.now()
      };
      if (peerRenderTimer) return;
      peerRenderTimer = setTimeout(() => {
        peerRenderTimer = null; lastPeerRender = Date.now();
        whenNotPressing(() => { if (state.mode === 'teacher') renderTeacherRoom(); else if (state.mode === 'tv') renderTVStats(); });
        syncStatusUI();
      }, Math.max(50, 2000 - (Date.now() - lastPeerRender)));
    }
    // Tín hiệu / tin nhắn của HS gửi GV
    function pushStudentSignal(text) {
      const e = 40 * 60 - state.timerSeconds;
      const time = `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`;
      const stNum = state.activeModalStation || (world.nearStation ? world.nearStation.id : (MAIN_QUESTS.find(q => !q.check())?.stationId || 1));
      const who = state.myLab ? `${state.playerName} (${state.myLab.name}) • Trạm ${stNum}` : `${state.playerName} • Trạm ${stNum}`;
      state.studentSignals.unshift({ time, who, text });
      return syncEvent('sig', { time, who, text });
    }
    function toastSignalResult(res) {
      if (res === 'sent') showToast('🙋 Đã gửi tới màn hình của GV!', 'info');
      else if (res === 'queued') showToast('📡 Đang mất mạng — tin sẽ tự gửi khi có mạng. Em giơ tay gọi thầy luôn nhé!', 'warn');
      else showToast('Em đang học độc lập (chưa vào phòng lớp) — hãy giơ tay gọi thầy nhé!', 'warn');
    }
    function applySignal(m) {
      if (state.syncRole !== 'teacher') return;
      const s = { time: clip(m.time, 5), who: clip(m.who, 80), text: clip(m.text, 140) };
      state.studentSignals.unshift(s);
      if (state.studentSignals.length > 60) state.studentSignals.length = 60;
      if (state.mode === 'teacher') { if (!s.text.startsWith('🎯')) { sfxBadge(); showToast(`🙋 ${s.who}: ${s.text}`, 'badge'); } whenNotPressing(renderTeacherRoom); }
    }
    function shareTrap(t) { return syncEvent('trap', { lab: t.lab, stmt: t.stmt, answer: t.answer, explain: t.explain }); }
    function applyTrap(m) {
      state.peerTraps.unshift({ lab: clip(m.lab, 40), stmt: clip(m.stmt, 200), answer: clip(m.answer, 40), explain: clip(m.explain, 200) });
      if (state.peerTraps.length > 40) state.peerTraps.length = 40;
      if (state.mode === 'teacher') { showToast(`🎯 ${clip(m.lab, 40)} vừa gửi 1 câu bẫy`, 'badge'); whenNotPressing(renderTeacherRoom); }
      else if (state.mode === 'tv' && state.tvSlide === 'traps') whenNotPressing(renderTVMode);
    }
    function applyChat(m) {
      if (!state.myLab || m.lab !== state.myLab.name) return;
      state.chatLog.push({ sender: clip(m.name, 30), text: clip(m.text, 80) });
      renderChat();
    }
    function syncLivePeers() { const now = Date.now(); const arr = Object.values(state.peers).filter(p => now - p.seen < 25000); return arr.length ? arr : null; }
    function syncTeacherHere() { return Date.now() - SYNC.lastCtrlAt < TEACHER_TTL_MS; }
    function syncStatusUI() {
      const live = syncLivePeers(); const n = live ? live.length : 0;
      const waited = SYNC.joinAt ? Date.now() - SYNC.joinAt : 0;
      let txt;
      if (!state.roomCode) txt = '⚪ Chưa nối phòng lớp';
      else if (!state.syncConnected) txt = waited > 15000 ? '🔴 Chưa nối được phòng (mạng có thể chặn) — vẫn học độc lập, GV điều phối bằng lời' : '🟡 Đang nối phòng…';
      else if (state.syncRole === 'teacher') txt = `🟢 Phòng ${state.roomCode} • ${n} HS đang nối${state.mode === 'teacher' ? (Date.now() - SYNC.tvSeenAt < TEACHER_TTL_MS ? ' • 📺 Máy chiếu đã nối' : '') : ''}`;
      else if (syncTeacherHere()) txt = `🟢 Phòng ${state.roomCode} • có GV • ${Object.keys(world.liveLabPos).length} bạn cùng phòng`;
      else txt = waited > 14000 ? `🟠 Chưa thấy GV trong phòng ${state.roomCode} — em kiểm tra lại mã phòng` : `🟡 Đã vào phòng ${state.roomCode}, đang tìm GV…`;
      ['sync-status-student', 'sync-status-teacher', 'sync-status-tv'].forEach(id => { const el = document.getElementById(id); if (el && el.textContent !== txt) el.textContent = state.lang === 'en' && typeof translateStrToEN === 'function' ? translateStrToEN(txt) : txt; });
      const rc = document.getElementById('sync-room-code'); if (rc && state.roomCode) rc.textContent = state.roomCode;
    }
    function getRoomCodeFromUrl() {
      const code = new URLSearchParams(location.search).get('room') || '';
      return /^[A-Z0-9]{3,8}$/i.test(code) ? code.toUpperCase() : '';
    }
    function typedRoomCode() { return document.getElementById('input-room-code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }
    if (getRoomCodeFromUrl()) document.getElementById('input-room-code').value = getRoomCodeFromUrl();

    function switchMode(m) {
      state.mode = m;
      document.getElementById('login-screen').classList.toggle('hidden', m !== 'login');
      document.getElementById('student-hud').classList.toggle('hidden', m !== 'student');
      document.getElementById('tv-mode').classList.toggle('hidden', m !== 'tv');
      document.getElementById('teacher-mode').classList.toggle('hidden', m !== 'teacher');
      if (m === 'student') { state.timerRunning = true; updateHUD(); resizeWorld(); }
      else if (m === 'tv') { paintPlanUI(); renderTVMode(); } else if (m === 'teacher') { paintPlanUI(); renderTeacherRoom(); }
      syncStatusUI();
    }

    function readSavedSession() {
      try {
        const snap = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
        if (!snap || !snap.playerName || !snap.savedAt) return null;
        const maxAge = snap.roomCode ? 3 * 3600e3 : 14 * 86400e3;   // phiên trên lớp: 3 giờ; tự học ở nhà: 14 ngày
        return Date.now() - snap.savedAt < maxAge ? snap : null;
      } catch (e) { return null; }
    }
    document.getElementById('btn-enter-student').addEventListener('click', () => {
      const inpName = document.getElementById('input-student-name');
      const n = inpName.value.trim().replace(/\s+/g, ' ');
      if (!n) { sfxError(); inpName.focus(); inpName.classList.add('ring-2', 'ring-rose-400'); showToast('✍️ Em nhập tên thật của mình trước nhé!', 'warn'); return; }
      state.playerName = n;
      const rc = typedRoomCode();
      // Cùng tên, cùng phòng với phiên vừa lưu (rớt mạng, lỡ tải lại trang): học tiếp đúng chỗ, không mất bài
      const snap = readSavedSession();
      if (snap && snap.playerName.trim().toLowerCase() === n.toLowerCase() && (snap.roomCode || '') === rc && Date.now() - snap.savedAt < 3 * 3600e3) { restoreSession(snap, rc); return; }
      if (rc) syncJoin(rc, 'student');
      document.getElementById('tag-player-name').textContent = state.playerName;
      world.camYaw = 0; world.camPitch = 0.44; world.camDist = 17; sfxSuccess();
      try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
      const chkSkip = document.getElementById('chk-skip-s1');
      if (chkSkip && chkSkip.checked) { state.completedStations[1] = true; }
      switchMode('student');
      if (state.completedStations[1]) {
        showToast(`Chào mừng ${state.playerName}! Đã xong Khởi động cùng lớp — Mời em vào thẳng Trạm 2 (Kéo thanh trượt 2ˣ) và chép vở trước phút 32.`, 'info');
      } else {
        showToast(`Chào mừng ${state.playerName}! Hãy gặp John Napier (dấu ! vàng) để nhận nhiệm vụ đầu tiên.`, 'info');
      }
    });
    document.getElementById('btn-sync-new-room').addEventListener('click', () => {
      const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let code = '';
      for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      if (state.syncRole === 'teacher' && state.roomCode && syncLivePeers() && !confirm(`Đang có HS trong phòng ${state.roomCode}. Tạo mã mới thì HS phải nhập lại mã. Tiếp tục?`)) return;
      sfxClick(); syncJoin(code, 'teacher'); showToast(`Mã phòng lớp: ${code} — HS nhập mã này ở màn hình vào game!`, 'info');
    });
    document.getElementById('btn-open-ext').addEventListener('click', () => openExtensionModal());
    document.getElementById('btn-sync-hints').addEventListener('click', (e) => { state.hintsEnabled = !state.hintsEnabled; e.currentTarget.textContent = state.hintsEnabled ? '💡 Gợi ý: Bật' : '🚫 Gợi ý: Tắt'; sfxClick(); syncPublishCtrl(); showToast(state.hintsEnabled ? 'Đã bật gợi ý cho cả lớp' : 'Đã tắt gợi ý cho cả lớp (chế độ kiểm tra)', 'info'); });
    function joinAsTeacher(rc) { if (rc && (state.syncRole !== 'teacher' || state.roomCode !== rc)) syncJoin(rc, 'teacher'); }
    document.getElementById('btn-enter-tv').addEventListener('click', () => { sfxClick(); state.timerRunning = true; if (state.classPlanMode === 'B') { state.tvSlide = 'deck'; state.tvBoardOpen = true; } joinAsTeacher(typedRoomCode()); switchMode('tv'); });
    document.getElementById('btn-enter-teacher').addEventListener('click', () => { sfxClick(); joinAsTeacher(typedRoomCode()); switchMode('teacher'); });
    document.getElementById('sync-status-tv').addEventListener('click', () => { const c = (prompt('Nhập mã phòng lớp cho máy chiếu:', state.roomCode || '') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); joinAsTeacher(c); });

    document.querySelectorAll('.cam-mode-btn').forEach(btn => btn.addEventListener('click', () => setCameraMode(Number(btn.dataset.camMode))));
    document.getElementById('btn-toggle-quest-panel').addEventListener('click', () => {
      state.questPanelCollapsed = !state.questPanelCollapsed;
      document.getElementById('quest-panel-body').classList.toggle('hidden', state.questPanelCollapsed);
      document.getElementById('quest-collapse-arrow').textContent = state.questPanelCollapsed ? '▶' : '◀';
      sfxClick();
    });
    document.getElementById('tab-quest-main').addEventListener('click', () => { state.questTab = 'main'; sfxClick(); renderQuestPanel(); });
    document.getElementById('tab-quest-side').addEventListener('click', () => { state.questTab = 'side'; sfxClick(); renderQuestPanel(); });
    document.getElementById('btn-cancel-autopath').addEventListener('click', cancelAutoPath);

    document.getElementById('btn-ctx-action').addEventListener('click', () => { if (world.nearStation) openStationModal(world.nearStation.id); });
    document.getElementById('btn-open-lab').addEventListener('click', openLabModal);
    document.getElementById('btn-open-lab-quick').addEventListener('click', openLabModal);
    document.getElementById('btn-close-lab').addEventListener('click', () => document.getElementById('lab-modal').classList.add('hidden'));

    document.getElementById('btn-toggle-chat').addEventListener('click', () => { sfxClick(); document.getElementById('chat-box').classList.toggle('hidden'); });
    document.getElementById('btn-toggle-signal').addEventListener('click', () => { sfxClick(); document.getElementById('signal-box').classList.toggle('hidden'); });
    function sendStudentSignal(rawText) {
      const res = pushStudentSignal(rawText);
      document.getElementById('signal-box').classList.add('hidden');
      sfxSuccess(); toastSignalResult(res);
    }
    document.querySelectorAll('#signal-box [data-sig]').forEach(btn => btn.addEventListener('click', () => sendStudentSignal(btn.dataset.sig)));
    document.getElementById('btn-send-custom-signal').addEventListener('click', () => {
      const inp = document.getElementById('inp-custom-signal');
      const txt = inp.value.trim(); if (!txt) return;
      inp.value = ''; sendStudentSignal(`✋ ${txt}`);
    });
    document.getElementById('btn-send-chat').addEventListener('click', () => { const inp = document.getElementById('chat-input'), txt = inp.value.trim(); if (!txt) return; state.chatLog.push({ sender: state.playerName, text: txt }); if (state.myLab) syncEvent('chat', { lab: state.myLab.name, name: state.playerName, text: txt }); inp.value = ''; renderChat(); sfxClick(); });

    document.getElementById('btn-toggle-drawer').addEventListener('click', () => { sfxClick(); document.getElementById('utility-drawer').classList.toggle('hidden'); });
    document.getElementById('btn-close-drawer').addEventListener('click', () => document.getElementById('utility-drawer').classList.add('hidden'));
    document.getElementById('btn-open-objectives').addEventListener('click', () => openInfoModal('objectives'));
    document.getElementById('btn-open-notebook').addEventListener('click', () => openInfoModal('notebook'));
    document.getElementById('btn-close-info').addEventListener('click', () => document.getElementById('info-modal').classList.add('hidden'));
    document.getElementById('btn-toggle-sound').addEventListener('click', () => { state.soundOn = !state.soundOn; document.getElementById('sound-icon-text').textContent = state.soundOn ? '🔊' : '🔇'; });
    document.getElementById('btn-toggle-fullscreen').addEventListener('click', () => { try { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(()=>{}); else document.exitFullscreen().catch(()=>{}); } catch(e){} });
    document.getElementById('btn-reset-camera').addEventListener('click', () => { world.camYaw = 0; world.camPitch = 0.44; world.camDist = 17; setCameraMode(3); });
    document.getElementById('btn-switch-tv').addEventListener('click', () => { document.getElementById('utility-drawer').classList.add('hidden'); switchMode('tv'); });
    document.getElementById('btn-switch-teacher').addEventListener('click', () => { document.getElementById('utility-drawer').classList.add('hidden'); switchMode('teacher'); });

    document.getElementById('btn-close-modal').addEventListener('click', closeStationModal);
    document.getElementById('btn-modal-prev').addEventListener('click', () => { if (state.activeModalStation > 1) openStationModal(state.activeModalStation - 1); });
    document.getElementById('btn-modal-next').addEventListener('click', () => { if (state.activeModalStation < 5) openStationModal(state.activeModalStation + 1); });
    function setTeacherPaused(v, headline, message) {
      state.teacherPaused = v;
      if (headline) document.getElementById('pause-headline').textContent = headline;
      if (message) document.getElementById('pause-message').textContent = message;
      if (v && state.mode === 'student') document.getElementById('teacher-pause-overlay').classList.remove('hidden');
      if (!v) document.getElementById('teacher-pause-overlay').classList.add('hidden');
      syncPublishCtrl();
    }
    document.getElementById('btn-resume-from-pause').addEventListener('click', () => {
      if (state.remotePaused) { showToast('GV đang tạm dừng cả lớp — chờ GV cho tiếp tục nhé!', 'warn'); return; }
      setTeacherPaused(false);
    });

    document.getElementById('btn-tv-timer-toggle').addEventListener('click', () => { state.timerRunning = !state.timerRunning; if (state.timerRunning) state.timerStartAt = Date.now() - (2400 - state.timerSeconds) * 1000; sfxClick(); syncPublishCtrl(); });
    document.getElementById('btn-tv-to-teacher').addEventListener('click', () => switchMode('teacher'));
    document.getElementById('btn-tv-to-student').addEventListener('click', () => switchMode('student'));
    document.getElementById('btn-teacher-to-tv').addEventListener('click', () => switchMode('tv'));
    document.getElementById('btn-teacher-to-student').addEventListener('click', () => { switchMode('student'); if (state.teacherPaused) document.getElementById('teacher-pause-overlay').classList.remove('hidden'); });
    function updateTvDockHighlight(boardKey) {
      document.querySelectorAll('.tv-dock-btn').forEach(x => {
        const act = x.dataset.tvBoard === boardKey;
        x.className = `tv-dock-btn px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer ${act ? 'bg-amber-400 text-slate-950 font-extrabold' : 'bg-slate-800 text-slate-200'}${state.classPlanMode === 'B' && ['intro', 'standard', 'traps'].includes(x.dataset.tvBoard) ? ' hidden' : ''}`;
      });
    }
    function setStudentSignal(sig) {
      state.mySignal = sig;
      const badge = document.getElementById('student-signal-badge');
      const map = {
        green: { txt: '🟢 Đang ổn', cls: 'px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200' },
        yellow: { txt: '🟡 Hơi vướng', cls: 'px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-100' },
        red: { txt: '🔴 Cần Thầy', cls: 'px-1.5 py-0.5 rounded bg-rose-500/35 text-rose-100 animate-pulse' }
      };
      if (badge && map[sig]) { badge.textContent = map[sig].txt; badge.className = map[sig].cls; }
      document.querySelectorAll('#student-signal-bar .sig-btn').forEach(btn => {
        const active = btn.dataset.sig === sig;
        const activeCls = sig === 'green' ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 font-extrabold' : (sig === 'yellow' ? 'bg-amber-500/35 border-amber-400 text-amber-100 font-extrabold' : 'bg-rose-500/35 border-rose-400 text-rose-100 font-extrabold');
        btn.className = `sig-btn py-1 rounded-lg border text-[10px] cursor-pointer ${active ? activeCls : 'bg-slate-800 border-slate-700 text-slate-300 font-bold'}`;
      });
      if (sig === 'red') pushStudentSignal('🔴 Đang bật tín hiệu Cần Thầy hỗ trợ!');
      syncSendProgress();
      sfxClick();
    }
    document.querySelectorAll('#student-signal-bar .sig-btn').forEach(btn => btn.addEventListener('click', () => setStudentSignal(btn.dataset.sig)));

    function highlightTeacherPhase(elapsed) {
      const isB = state.classPlanMode === 'B';
      let pid, lbl;
      if (isB) {
        pid = 'b1'; lbl = "Chặng 1 • 00–07' (cả lớp)";
        if (elapsed >= 32 * 60) { pid = 'b4'; lbl = "Chặng 4 • 32–40' (hội tụ)"; }
        else if (elapsed >= 22 * 60) { pid = 'b3'; lbl = "Chặng 3 • 22–32' (đi lướt 3 nhóm)"; }
        else if (elapsed >= 7 * 60) { pid = 'b2'; lbl = "Chặng 2 • 07–22' (giảng Nhóm 3)"; }
      } else {
        pid = 'p1'; lbl = "Chặng 1 • 00–05'";
        if (elapsed >= 35 * 60) { pid = 'p6'; lbl = "Chặng 6 • 35–40'"; }
        else if (elapsed >= 19 * 60) { pid = 'p5'; lbl = "Chặng 5 • 19–35' (16')"; }
        else if (elapsed >= 14 * 60) { pid = 'p4'; lbl = "Chặng 4 • 14–19' (Tạm dừng 1)"; }
        else if (elapsed >= 10 * 60) { pid = 'p3'; lbl = "Chặng 3 • 10–14'"; }
        else if (elapsed >= 5 * 60) { pid = 'p2'; lbl = "Chặng 2 • 05–10'"; }
      }
      const badge = document.getElementById('teacher-phase-badge');
      if (badge) badge.textContent = lbl;
      document.querySelectorAll('#teacher-playbook-list [data-phase], #teacher-playbook-b [data-phase]').forEach(el => {
        const act = el.dataset.phase === pid;
        el.classList.toggle('ring-2', act);
        el.classList.toggle('ring-amber-400', act);
        el.classList.toggle('bg-amber-500/10', act);
      });
    }
    function unlockAndContinueClass() {
      const wasCp = state.currentPauseCp;
      state.currentPauseCp = 0;
      setTeacherPaused(false);
      state.timerRunning = true;
      state.timerStartAt = Date.now() - (2400 - state.timerSeconds) * 1000;
      if (wasCp === 1) {
        state.tvBoardOpen = false;
        state.lastAutoTvPhase = 'none';
        updateTvDockHighlight('none');
      } else if (wasCp === 2 && state.classPlanMode === 'A') {
        state.tvSlide = 'traps'; state.tvBoardOpen = true;
        state.lastAutoTvPhase = 'traps';
        updateTvDockHighlight('traps');
      }
      sfxSuccess(); renderTVMode(); renderTeacherRoom(); syncPublishCtrl();
      showToast('▶ Đã MỞ KHÓA máy HS! Đồng hồ & Slide tiếp tục chạy tự động.', 'success');
    }

    document.getElementById('btn-teacher-pause-toggle').addEventListener('click', () => {
      if (state.teacherPaused) unlockAndContinueClass();
      else { setTeacherPaused(true, '⏸ Giáo viên đang tạm dừng lớp', 'Cả lớp tạm đặt máy xuống, lắng nghe hướng dẫn của thầy.'); sfxClick(); renderTeacherRoom(); renderTVMode(); }
    });
    // Nút, nhãn và kịch bản theo Phương án đang chọn (không gửi lệnh — dùng cho cả lúc nhận lệnh từ máy kia)
    function paintPlanUI() {
      const isB = state.classPlanMode === 'B';
      const bA = document.getElementById('btn-plan-mode-a');
      const bB = document.getElementById('btn-plan-mode-b');
      if (bA && bB) {
        bA.className = isB ? 'py-1.5 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-bold cursor-pointer' : 'py-1.5 px-2 rounded-lg bg-emerald-400 text-slate-950 border border-emerald-300 text-[11px] font-extrabold cursor-pointer';
        bB.className = isB ? 'py-1.5 px-2 rounded-lg bg-amber-400 text-slate-950 border border-amber-300 text-[11px] font-extrabold cursor-pointer' : 'py-1.5 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-bold cursor-pointer';
      }
      const btnAP = document.getElementById('btn-teacher-autopause');
      if (btnAP) { btnAP.textContent = state.autoPauseEnabled ? '🔒 Tự khóa 2 mốc: BẬT' : (isB ? '🔓 Tự khóa 2 mốc: TẮT (3 nhóm)' : '🔓 Tự khóa 2 mốc: TẮT'); btnAP.classList.toggle('hidden', isB); }
      const btnCp1 = document.getElementById('btn-stop-checkpoint1'); if (btnCp1) btnCp1.classList.toggle('hidden', isB);
      const btnCp2 = document.getElementById('btn-stop-checkpoint2');
      if (btnCp2) { btnCp2.textContent = isB ? '⏸ Khóa máy Hội tụ (32\')' : '⏸ Tạm dừng 2: Phản biện (35\')'; btnCp2.classList.toggle('col-span-2', isB); }
      const btnTugT = document.getElementById('btn-teacher-tug-toggle');
      if (btnTugT) { btnTugT.classList.toggle('hidden', isB); btnTugT.textContent = state.tugActive ? '⏹ Kết thúc Đấu trường Kéo co 2 Phe' : '🪢 Mở Đấu trường Kéo co 2 Phe (4 phút • Phương án A)'; }
      document.querySelectorAll('.tv-dock-btn, .tv-slide-btn').forEach(b => { const k = b.dataset.tvBoard || b.dataset.tvSlide; if (['intro', 'standard', 'traps'].includes(k)) b.classList.toggle('hidden', isB); if (k === 'none') b.textContent = isB ? '🏰 Toàn cảnh 3D' : (b.dataset.tvBoard ? "3. III. Luyện tập 3D (22–35')" : '3. III. Luyện tập 3D'); });
      const h4 = document.getElementById('tv-quick-title'); if (h4) h4.textContent = isB ? 'Mở nhanh trên Màn chiếu TV' : 'Mở nhanh 4 Slide trên Màn chiếu TV';
      const pa = document.getElementById('teacher-playbook-list'), pb = document.getElementById('teacher-playbook-b');
      if (pa) pa.classList.toggle('hidden', isB);
      if (pb) pb.classList.toggle('hidden', !isB);
      highlightTeacherPhase(40 * 60 - state.timerSeconds);
    }
    function setClassPlanMode(mode) {
      state.classPlanMode = mode;
      const isB = mode === 'B';
      state.autoPauseEnabled = !isB;
      state.cp2TargetSec = isB ? 32 * 60 : 35 * 60;
      if (isB) { state.tugActive = false; document.getElementById('tug-modal').classList.add('hidden'); state.tvSlide = 'deck'; }
      paintPlanUI(); renderTeacherRoom();
      syncPublishCtrl();
      sfxClick();
      showToast(isB ? '🧭 Đã chuyển Phương án B (3 Nhóm): Tắt tự khóa & cho HS vào thẳng Trạm 2!' : '🎮 Đã chuyển Phương án A (Full Game): Bật tự khóa 2 mốc & bắt đầu từ Trạm 1!', 'success');
    }
    const btnPlanA = document.getElementById('btn-plan-mode-a');
    const btnPlanB = document.getElementById('btn-plan-mode-b');
    if (btnPlanA) btnPlanA.addEventListener('click', () => setClassPlanMode('A'));
    if (btnPlanB) btnPlanB.addEventListener('click', () => setClassPlanMode('B'));

    const btnAutoP = document.getElementById('btn-teacher-autopause');
    if (btnAutoP) btnAutoP.addEventListener('click', () => {
      state.autoPauseEnabled = !state.autoPauseEnabled;
      paintPlanUI(); sfxClick(); syncPublishCtrl();
    });
    const btnUnlockTeacher = document.getElementById('btn-teacher-unlock-continue');
    if (btnUnlockTeacher) btnUnlockTeacher.addEventListener('click', unlockAndContinueClass);
    const btnUnlockTv = document.getElementById('btn-tv-unlock-class');
    if (btnUnlockTv) btnUnlockTv.addEventListener('click', unlockAndContinueClass);
    const btnApDelay = document.getElementById('btn-ap-delay');
    if (btnApDelay) btnApDelay.addEventListener('click', () => {
      const w = document.getElementById('tv-autopause-warn');
      if (w && w.dataset.cp === '1') state.cp1TargetSec += 60; else state.cp2TargetSec += 60;
      if (w) w.classList.add('hidden');
      sfxClick(); showToast('⏱ Đã lùi mốc Tạm dừng thêm 1 phút!', 'info');
    });
    const btnApNow = document.getElementById('btn-ap-now');
    if (btnApNow) btnApNow.addEventListener('click', () => {
      const w = document.getElementById('tv-autopause-warn');
      const cp = w ? w.dataset.cp : '1';
      if (w) w.classList.add('hidden');
      document.getElementById(cp === '1' ? 'btn-stop-checkpoint1' : 'btn-stop-checkpoint2').click();
    });

    document.getElementById('btn-stop-checkpoint1').addEventListener('click', () => {
      state.autoPausedCp1 = true; state.currentPauseCp = 1;
      state.tvSlide = 'standard'; state.tvBoardOpen = true; state.tvStdStep = 1;
      setTeacherPaused(true, '⏸ Tạm dừng 1 (Phút 14): Chốt Mục II & Giơ tay đồng loạt "3–2–1"!', 'Cả lớp tạm đặt máy xuống, hướng lên bảng phấn cùng thầy chốt Định nghĩa, ĐKXĐ & 4 tính chất.');
      updateTvDockHighlight('standard'); sfxBadge(); renderTeacherRoom(); renderTVMode();
    });
    document.getElementById('btn-stop-checkpoint2').addEventListener('click', () => {
      state.autoPausedCp2 = true; state.currentPauseCp = 2; state.tvBoardOpen = true;
      if (state.classPlanMode === 'B') { // Phương án B: cả 3 nhóm hội tụ, màn chiếu mở Slide 13 (Vé rời)
        state.tvSlide = 'deck'; state.tvDeckIdx = 12; state.tvDeckStep = 0;
        setTeacherPaused(true, '⏸ Hội tụ cả lớp: dừng máy, hướng lên bảng!', 'Nhóm 1 dừng game, Nhóm 2 cất phiếu, Nhóm 3 dừng bài tập — cả lớp làm chung 3 câu Vé rời trên màn chiếu.');
      } else {
        state.tvSlide = 'traps'; state.tvTrapReveal = false;
        setTeacherPaused(true, '⏸ Tạm dừng 2 (Phút 35): Phản biện Câu bẫy & Chấm chéo bút xanh lá!', 'Cả lớp tạm đặt máy xuống để phản biện Câu bẫy của các Phòng Lab và chấm chéo nhanh.');
      }
      updateTvDockHighlight(state.tvSlide); updateAcademyBoardTex(); sfxBadge(); renderTeacherRoom(); renderTVMode();
    });
    document.getElementById('btn-teacher-hints-toggle').addEventListener('click', () => { document.getElementById('btn-sync-hints').click(); renderTeacherRoom(); });
    document.getElementById('btn-teacher-timer-reset').addEventListener('click', () => {
      state.timerSeconds = 40 * 60; state.timerStartAt = Date.now(); state.timerRunning = true;
      state.lastAutoTvPhase = ''; state.autoPausedCp1 = false; state.autoPausedCp2 = false; state.currentPauseCp = 0;
      state.cp1TargetSec = 14 * 60; state.cp2TargetSec = (state.classPlanMode === 'B' ? 32 : 35) * 60;
      state.reminderDismissed = {};
      paintTimers(); highlightTeacherPhase(0); sfxClick(); syncPublishCtrl();
      showToast('▶ Đồng hồ tiết học chạy lại từ 40:00', 'success');
    });
    document.querySelectorAll('.tv-slide-btn').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.tvSlide;
      if (k === 'none') { state.tvBoardOpen = false; }
      else { state.tvSlide = k; state.tvBoardOpen = true; }
      updateTvDockHighlight(k); updateAcademyBoardTex(); sfxClick();
      if (state.mode === 'teacher' && Date.now() - SYNC.tvSeenAt < TEACHER_TTL_MS) { renderTeacherRoom(); showToast('📺 Đã đổi slide trên máy chiếu', 'success'); } // máy chiếu là máy khác: điều khiển từ xa
      else switchMode('tv');
      syncPublishCtrl();
    }));
    // Điều khiển bộ 14 slide (dùng chung cho nút trên TV, điện thoại GV, phím mũi tên và bút trình chiếu)
    const DECK_STEPS = [1, 2, 0, 0, 0, 0, 0, 0, 2, 4, 3, 1, 1, 0];
    function deckSet(idx, step) {
      state.tvDeckIdx = Math.max(0, Math.min(13, idx));
      state.tvDeckStep = Math.max(0, Math.min(DECK_STEPS[state.tvDeckIdx], step));
      state.tvSlide = 'deck'; state.tvBoardOpen = true;
      sfxClick(); updateTvDockHighlight('deck'); renderTVMode(); updateAcademyBoardTex(); syncPublishCtrl();
      if (state.mode === 'teacher') renderTeacherRoom();
    }
    function deckNext() { if (state.tvDeckStep < DECK_STEPS[state.tvDeckIdx]) deckSet(state.tvDeckIdx, state.tvDeckStep + 1); else if (state.tvDeckIdx < 13) deckSet(state.tvDeckIdx + 1, 0); }
    function deckPrev() { if (state.tvDeckStep > 0) deckSet(state.tvDeckIdx, state.tvDeckStep - 1); else if (state.tvDeckIdx > 0) deckSet(state.tvDeckIdx - 1, 0); }
    document.getElementById('btn-remote-next').addEventListener('click', deckNext);
    document.getElementById('btn-remote-prev').addEventListener('click', deckPrev);
    document.addEventListener('keydown', (e) => {
      if (state.mode !== 'tv' || !state.tvBoardOpen || state.tvSlide !== 'deck') return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); deckNext(); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); deckPrev(); }
    }, true);


    // ================= MATH KEYPAD (log_a b) & TUG-OF-WAR (PLAN A ONLY) =================
    let lastFocusedInput = null;
    document.addEventListener('focusin', (e) => {
      const el = e.target;
      if (el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (!el.type || el.type === 'text' || el.type === 'search'))) && !el.closest('#mathpad-popup')) {
        lastFocusedInput = el;
      }
    });
    function toSubscript(str) {
      const map = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','a':'ₐ','e':'ₑ','x':'ₓ','m':'ₘ','n':'ₙ','(':'₍',')':'₎' };
      const mapped = [...String(str)].map(ch => map[ch] || null);
      return mapped.every(Boolean) ? mapped.join('') : `_{${str}}`;
    }
    function insertAtFocusedInput(txt) {
      if (lastFocusedInput && document.body.contains(lastFocusedInput)) {
        const s = lastFocusedInput.selectionStart ?? lastFocusedInput.value.length;
        const e = lastFocusedInput.selectionEnd ?? lastFocusedInput.value.length;
        lastFocusedInput.value = lastFocusedInput.value.slice(0, s) + txt + lastFocusedInput.value.slice(e);
        lastFocusedInput.focus();
        try { lastFocusedInput.setSelectionRange(s + txt.length, s + txt.length); } catch (err) {}
        lastFocusedInput.dispatchEvent(new Event('input', { bubbles: true }));
        showToast(`Đã chèn: ${txt}`, 'info');
      } else {
        try { navigator.clipboard.writeText(txt); } catch (err) {}
        showToast(`Đã sao chép "${txt}" — bấm Ctrl+V vào ô trả lời!`, 'info');
      }
      sfxClick();
    }
    const btnOpenMP = document.getElementById('btn-open-mathpad');
    const mpPop = document.getElementById('mathpad-popup');
    if (btnOpenMP && mpPop) btnOpenMP.addEventListener('click', () => { mpPop.classList.toggle('hidden'); sfxClick(); });
    const btnCloseMP = document.getElementById('btn-close-mathpad');
    if (btnCloseMP && mpPop) btnCloseMP.addEventListener('click', () => { mpPop.classList.add('hidden'); sfxClick(); });
    const btnInsertLog = document.getElementById('btn-mp-insert-log');
    if (btnInsertLog) btnInsertLog.addEventListener('click', () => {
      const a = (document.getElementById('mp-base')?.value || 'a').trim();
      const b = (document.getElementById('mp-val')?.value || 'b').trim();
      insertAtFocusedInput(`log${toSubscript(a)}(${b})`);
    });
    document.querySelectorAll('.mp-sym').forEach(b => b.addEventListener('click', () => insertAtFocusedInput(b.dataset.mpSym)));

    // --- TUG-OF-WAR 2 TEAMS (PLAN A ONLY) ---
    const TUG_QS = [
      { type: 'mc', q: 'Giá trị của log₂(16) bằng bao nhiêu?', opts: ['2', '4', '8', '16'], ans: '4' },
      { type: 'mc', q: 'Giá trị của log₃(1/27) bằng bao nhiêu?', opts: ['3', '-3', '1/3', '-9'], ans: '-3' },
      { type: 'tf', q: 'Phát biểu: "Biểu thức log₁(5) có giá trị bằng 5" là Đúng hay Sai?', opts: ['Đúng', 'Sai'], ans: 'Sai' },
      { type: 'tf', q: 'Phát biểu: "Với 0 < a ≠ 1, luôn có logₐ(1) = 0" là Đúng hay Sai?', opts: ['Đúng', 'Sai'], ans: 'Đúng' },
      { type: 'mc', q: 'Giá trị của 5^(log₅ 7) bằng bao nhiêu?', opts: ['1', '5', '7', '35'], ans: '7' },
      { type: 'short', q: 'Điền số thích hợp: log₅(125) = ?', ans: '3' },
      { type: 'short', q: 'Điền số thích hợp: log₂(1/8) = ?', ans: '-3' },
      { type: 'mc', q: 'Giá trị của log₄(2) bằng bao nhiêu?', opts: ['2', '1/2', '-2', '-1/2'], ans: '1/2' },
      { type: 'tf', q: 'Phát biểu: "Biểu thức log₂(-4) có nghĩa trên tập số thực" là Đúng hay Sai?', opts: ['Đúng', 'Sai'], ans: 'Sai' },
      { type: 'mc', q: 'Biểu thức log₂(x - 3) có nghĩa khi nào?', opts: ['x > 3', 'x ≥ 3', 'x ≠ 3', 'x > 0'], ans: 'x > 3' },
      { type: 'short', q: 'Điền số thích hợp: log₁₀(1000) = ?', ans: '3' },
      { type: 'mc', q: 'Giá trị của log₇(1) + log₇(7) bằng bao nhiêu?', opts: ['0', '1', '7', '8'], ans: '1' }
    ];
    state.tugActive = false; state.tugEndAt = 0; state.tugRed = 0; state.tugBlue = 0;
    state.tugMyTeam = 'red'; state.tugMyRight = 0; state.tugMyWrong = 0; state.tugCurQ = null;
    // Trạng thái Kéo co nhận từ GV (máy HS và máy chiếu TV đều mở bảng; điện thoại GV thì không)
    function applyTugState(m, lag) {
      if (typeof m.tugActive !== 'boolean') return;
      const was = !!state.tugActive, now = m.tugActive && state.classPlanMode === 'A';
      state.tugActive = now;
      if (now) state.tugEndAt = typeof m.tugLeft === 'number' ? Date.now() + m.tugLeft - (lag || 0) : (m.tugEndAt || Date.now() + 240000);
      if (now && !was) {
        state.tugRed = Number(m.tugRed) || 0; state.tugBlue = Number(m.tugBlue) || 0; state.tugMyRight = 0; state.tugMyWrong = 0;
        if (state.mode === 'student' || state.mode === 'tv') { openTugModal(); if (state.mode === 'student') showToast('🪢 Thầy vừa mở Đấu trường Kéo co 2 Phe (4 phút)!', 'badge'); }
      } else if (!now && was) document.getElementById('tug-modal').classList.add('hidden');
    }
    function syncTugScore(m) { // chỉnh lại điểm nếu máy này bị lệch so với máy GV
      if (!state.tugActive || typeof m.tugRed !== 'number') return;
      if (Math.abs(m.tugRed - state.tugRed) > 2 || Math.abs(m.tugBlue - state.tugBlue) > 2) { state.tugRed = m.tugRed; state.tugBlue = m.tugBlue; updateTugUI(); }
    }
    function tugOver() { return !state.tugActive || !state.tugEndAt || Date.now() >= state.tugEndAt; }
    function assignMyTugTeam() {
      const ids = [SYNC.clientId, ...Object.keys(world.liveLabPos)].sort();   // xếp theo mã máy rồi chia xen kẽ: hai phe luôn lệch nhau tối đa 1 bạn
      state.tugMyTeam = ids.indexOf(SYNC.clientId) % 2 === 0 ? 'red' : 'blue';
    }
    function updateTugUI() {
      const rEl = document.getElementById('tug-score-red'), bEl = document.getElementById('tug-score-blue');
      if (rEl) rEl.textContent = String(state.tugRed);
      if (bEl) bEl.textContent = String(state.tugBlue);
      const diff = Math.max(-15, Math.min(15, state.tugBlue - state.tugRed));
      const pct = 50 + (diff / 15) * 44;
      const m = document.getElementById('tug-rope-marker'); if (m) m.style.left = pct + '%';
      const tb = document.getElementById('tug-my-team-badge');
      if (tb) {
        if (state.mode === 'teacher' || state.mode === 'tv') { tb.textContent = '👀 Chế độ quan sát GV'; tb.className = 'px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[11px] font-bold'; }
        else if (state.tugMyTeam === 'red') { tb.textContent = '🔴 Em thuộc PHE ĐỎ'; tb.className = 'px-2.5 py-0.5 rounded-full bg-rose-500/30 text-rose-200 text-[11px] font-extrabold'; }
        else { tb.textContent = '🔵 Em thuộc PHE XANH'; tb.className = 'px-2.5 py-0.5 rounded-full bg-sky-500/30 text-sky-200 text-[11px] font-extrabold'; }
      }
      const st = document.getElementById('tug-my-stats');
      if (st) st.textContent = `Cá nhân: ${state.tugMyRight} đúng • ${state.tugMyWrong} sai`;
    }
    function nextTugQuestion() {
      if (tugOver()) return;
      const q = TUG_QS[Math.floor(Math.random() * TUG_QS.length)];
      state.tugCurQ = q;
      const tLbl = { mc: 'Trắc nghiệm 4 phương án', tf: 'Đúng / Sai', short: 'Trả lời ngắn' }[q.type];
      document.getElementById('tug-q-type').textContent = tLbl;
      document.getElementById('tug-q-text').textContent = q.q;
      const box = document.getElementById('tug-q-inputs');
      const fb = document.getElementById('tug-q-feedback');
      fb.textContent = '';
      if (state.mode === 'teacher' || state.mode === 'tv') {
        box.innerHTML = '<div class="text-xs text-slate-400 italic">Học sinh đang trả lời câu hỏi ngẫu nhiên trên máy cá nhân để kéo dây trực tiếp.</div>';
        return;
      }
      if (q.type === 'short') {
        box.innerHTML = `<div class="flex gap-2"><input id="tug-short-inp" type="text" placeholder="Nhập đáp án số..." class="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-mono" /><button id="tug-short-sub" type="button" class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">Kéo dây!</button></div>`;
        const sub = () => handleTugAnswer((document.getElementById('tug-short-inp')?.value || '').trim());
        document.getElementById('tug-short-sub').addEventListener('click', sub);
        document.getElementById('tug-short-inp').addEventListener('keydown', (e) => { if (e.key === 'Enter') sub(); });
      } else {
        box.innerHTML = `<div class="grid grid-cols-2 gap-2">${q.opts.map(o => `<button type="button" data-tug-opt="${o}" class="tug-opt-btn py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-bold text-sm cursor-pointer">${o}</button>`).join('')}</div>`;
        box.querySelectorAll('.tug-opt-btn').forEach(b => b.addEventListener('click', () => handleTugAnswer(b.dataset.tugOpt)));
      }
    }
    function handleTugAnswer(val) {
      if (!state.tugCurQ || tugOver()) return;
      const norm = (t) => String(t).replace(/[−–]/g, '-').replace(/\s+/g, '').replace(',', '.').toLowerCase();
      const q = state.tugCurQ; state.tugCurQ = null;   // mỗi câu chỉ tính một lần bấm
      const ok = norm(val) === norm(q.ans);
      const delta = ok ? 1 : -1;
      if (ok) { state.tugMyRight++; sfxSuccess(); } else { state.tugMyWrong++; sfxError(); }
      if (state.tugMyTeam === 'red') state.tugRed = Math.max(0, state.tugRed + delta);
      else state.tugBlue = Math.max(0, state.tugBlue + delta);
      syncEvent('tug', { team: state.tugMyTeam, delta });
      const fb = document.getElementById('tug-q-feedback');
      fb.textContent = ok ? '✅ Chính xác! +1 lực kéo cho phe mình!' : `❌ Chưa đúng (đáp án: ${q.ans}) • −1 lực kéo!`;
      fb.className = `text-xs font-bold min-h-[18px] ${ok ? 'text-emerald-300' : 'text-rose-300'}`;
      updateTugUI();
      setTimeout(nextTugQuestion, 650);
    }
    function applyTugEvent(m) {
      if (!m || m.cid === SYNC.clientId || !state.tugActive) return;
      const d = Number(m.delta) > 0 ? 1 : -1;
      if (m.team === 'red') state.tugRed = Math.max(0, state.tugRed + d);
      else if (m.team === 'blue') state.tugBlue = Math.max(0, state.tugBlue + d);
      updateTugUI();
    }
    function openTugModal() {
      assignMyTugTeam();
      document.getElementById('tug-modal').classList.remove('hidden');
      updateTugUI();
      nextTugQuestion();
    }
    setInterval(() => {
      if (!state.tugActive || !state.tugEndAt) return;
      const rem = Math.max(0, Math.floor((state.tugEndAt - Date.now()) / 1000));
      const el = document.getElementById('tug-timer');
      if (el) el.textContent = `${String(Math.floor(rem/60)).padStart(2,'0')}:${String(rem%60).padStart(2,'0')}`;
      if (rem === 0 && !document.getElementById('tug-modal').classList.contains('hidden')) {
        const win = state.tugRed > state.tugBlue ? '🔴 PHE ĐỎ CHIẾN THẮNG!' : (state.tugBlue > state.tugRed ? '🔵 PHE XANH CHIẾN THẮNG!' : '🤝 HAI PHE HÒA NHAU!');
        document.getElementById('tug-q-text').textContent = `🏁 HẾT GIỜ! ${win} (${state.tugRed} – ${state.tugBlue})`;
        document.getElementById('tug-q-inputs').innerHTML = '';
      }
    }, 500);
    const btnTugStudent = document.getElementById('btn-open-tug-student');
    if (btnTugStudent) btnTugStudent.addEventListener('click', openTugModal);
    const btnCloseTug = document.getElementById('btn-close-tug');
    if (btnCloseTug) btnCloseTug.addEventListener('click', () => document.getElementById('tug-modal').classList.add('hidden'));
    const btnTugTeacher = document.getElementById('btn-teacher-tug-toggle');
    if (btnTugTeacher) btnTugTeacher.addEventListener('click', () => {
      state.tugActive = !state.tugActive;
      if (state.tugActive) {
        state.tugRed = 0; state.tugBlue = 0; state.tugEndAt = Date.now() + 4 * 60 * 1000;
        openTugModal();
      } else {
        document.getElementById('tug-modal').classList.add('hidden');
      }
      paintPlanUI(); syncPublishCtrl(); sfxBadge();
    });


    function refreshStudentSlideModal() {
      const info = getLiveSlideSummary();
      const t = document.getElementById('ssm-tag'), m = document.getElementById('ssm-main'), s = document.getElementById('ssm-sub'), n = document.getElementById('ssm-note');
      if (t) t.textContent = '📺 ' + info.tag;
      if (m) m.textContent = info.main;
      if (s) s.textContent = info.sub;
      if (n) n.textContent = info.note;
    }
    const btnStuSlide = document.getElementById('btn-student-view-slide');
    if (btnStuSlide) btnStuSlide.addEventListener('click', () => { refreshStudentSlideModal(); document.getElementById('student-slide-modal').classList.remove('hidden'); sfxClick(); });
    const btnCloseSsm = document.getElementById('btn-close-ssm');
    if (btnCloseSsm) btnCloseSsm.addEventListener('click', () => document.getElementById('student-slide-modal').classList.add('hidden'));

    // ===== FULL-SYSTEM LOSSLESS VI <-> EN TRANSLATION ENGINE =====
    const EN_PAIRS = [
      // Login screen & session
      ['Toán 11 KNTT • Logarit', 'Grade 11 Math • Logarithms'],
      ['Lâu đài Merchiston 1614 – Canon Mirificus', 'Merchiston Castle 1614 – Canon Mirificus'],
      ['Lâu đài Merchiston 1614', 'Merchiston Castle 1614'],
      ['Edinburgh, Scotland — Dự án Canon Mirificus • John Napier', 'Edinburgh, Scotland — Canon Mirificus Project • John Napier'],
      ['Nhập tên của bạn', 'Enter your name'],
      ['VD: Minh Anh...', 'e.g., Alex...'],
      ['Mã phòng lớp (GV cho — để đồng bộ tạm dừng & tiến độ)', 'Class Room Code (from teacher — syncs pause & progress)'],
      ['VD: AB12 (bỏ trống = học độc lập)', 'e.g., AB12 (leave blank for solo study)'],
      ['Bối cảnh lấy cảm hứng từ sự kiện thật tại ', 'Inspired by real historical events at '],
      ['1614 tại Lâu đài Merchiston, Edinburgh', '1614 at Merchiston Castle, Edinburgh'],
      ['. Cả 5 nhân vật đều ', '. All 5 scholars are '],
      ['có thật', 'real historical figures'],
      [' — tiểu sử ở các bảng quanh sảnh; một số tình tiết được hư cấu cho mục đích sư phạm.', ' — read their biographies around the hall; some scenes are adapted for teaching.'],
      ['🔄 Phát hiện phiên học trước', '🔄 Previous session detected'],
      ['Xóa phiên cũ', 'Clear saved'],
      ['▶ Tiếp tục đúng chỗ vừa học (không mất bài)', '▶ Resume exactly where you left off'],
      ['Vào Lâu đài Merchiston 3D', 'Enter 3D Merchiston Castle'],
      ['📺 Trình chiếu TV', '📺 TV Projector'],
      ['🎛️ Phòng Giáo Viên', '🎛️ Teacher Room'],
      ['Phiên đã lưu:', 'Saved session:'],
      ['• Xong ', '• Done '],
      ['/5 trạm', '/5 stations'],
      ['• Phòng ', '• Room '],

      // HUD, Drawer, Quest Panel, Context Prompts
      ['Chưa ghép Phòng Lab', 'No Lab Team Yet'],
      ['Chạm để lập đội 4 người', 'Tap to form a 4-student Lab'],
      ['Mục tiêu Must / Should / Could', 'Objectives (Must / Should / Could)'],
      ['🙋 Cần GV', '🙋 Need Teacher'],
      ['💬 Thảo luận', '💬 Lab Chat'],
      ['Gửi tín hiệu tới GV', 'Send Signal to Teacher (3e)'],
      ['🆘 Mời thầy qua hỗ trợ tại trạm đang làm', '🆘 Please come help at my current station'],
      ['💡 Có câu hỏi / đề xuất trao đổi cùng lớp', '💡 I have a question / idea for the class'],
      ['Gõ nhanh điều em đang vướng...', 'Briefly type what you need help with...'],
      ['❓ Cần giải thích lại bước dạng mũ', '❓ Need review on exponential form'],
      ['🚀 Muốn nhận thêm thử thách nâng cao', '🚀 Ready for an extra challenge'],
      ['💡 Nhóm có câu hỏi muốn hỏi cả lớp', '💡 Our Lab has a question for the class'],
      ['Nhắn trao đổi...', 'Message Lab...'],
      ['✦ Bản đồ Lâu đài Merchiston', '✦ Merchiston Castle Map'],
      ['🌤️ Không gian (Tự động theo 40\')', '🌤️ Atmosphere (Auto 40-min arc)'],
      ['⏱ Tự động', '⏱ Auto'],
      ['🌅 Bình minh', '🌅 Dawn'],
      ['☀️ Chính ngọ', '☀️ Noon'],
      ['🌇 Hoàng hôn', '🌇 Sunset'],
      ['🌌 Đêm sao', '🌌 Starry Night'],
      ['❄️ Đông', '❄️ Winter'],
      ['🌸 Xuân', '🌸 Spring'],
      ['🌿 Hạ', '🌿 Summer'],
      ['🍁 Thu', '🍁 Autumn'],
      ['Đặt lại Camera', 'Reset Camera'],
      ['Toàn màn hình', 'Fullscreen'],
      ['📺 Màn hình TV', '📺 TV View'],
      ['🎛️ Phòng GV', '🎛️ Teacher'],
      ['Mở/Thu gọn Thanh Nhiệm vụ', 'Expand/Collapse Quest Panel'],
      ['Nhiệm vụ', 'Quests'],
      ['Phân hóa', 'Tiered'],
      ['Chính', 'Main'],
      ['🧭 Đang dẫn đường...', '🧭 Auto-walking...'],
      ['⭐ Thử thách mở rộng (HS xong sớm)', '⭐ Extension Challenges (Fast Finishers)'],
      ['⚪ Chưa nối phòng lớp', '⚪ Not connected to class room'],
      ['Mở (E)', 'Open (E)'],
      ['Đọc hồ sơ', 'Read Document'],
      ['Kéo điều khiển nhân vật', 'Drag to move character'],
      ['🧪 Phòng Lab', '🧪 Lab Room'],

      // Goal popup & Teacher Pause Overlay
      ['✓ ĐẠT MỤC TIÊU', '✓ GOAL REACHED'],
      ['🎉 ĐẠT ', '🎉 ACHIEVED '],
      ['Gõ ngắn chỗ em còn chưa rõ...', 'Briefly note what is still unclear...'],
      ['Gửi GV', 'Send'],
      ['👍 Em đã hiểu rõ', '👍 I understand clearly'],
      ['❓ Còn chỗ chưa rõ', '❓ Still have a question'],
      ['⏸ Tạm dừng lớp • Chốt kiến thức & Thảo luận', '⏸ Class Pause • Synthesis & Discussion'],
      ['Cả lớp tạm dừng màn hình để thảo luận chung', 'Screens paused for whole-class discussion'],
      ['Cả lớp tạm đặt máy xuống, quan sát bảng và ghi nội dung chính vào vở cùng giáo viên.', 'Please put devices down, look at the board, and copy key notes into your notebook with the teacher.'],
      ['Tiếp tục nghiên cứu', 'Resume Exploration'],

      // Stations & Quests
      ['Bàn Hồ Sơ 1614', '1614 Archive Desk'],
      ['Phòng Thí Nghiệm Số Mũ', 'Exponent Lab'],
      ['Đài Hỗn Thiên Nghi', 'Armillary Sphere Observatory'],
      ['Giảng Đường Phân Hóa', 'Differentiated Practice Hall'],
      ['Hội Trường Công Bố', 'Publication Council Hall'],
      ['Khởi động & Mục tiêu', 'Warm-up & Objectives'],
      ['Quy luật & Giới hạn', 'Patterns & Limits'],
      ['Đặt tên & Chuẩn hóa SGK', 'Naming & Standard Definition'],
      ['Luyện tập theo năng lực', 'Tiered Practice'],
      ['Hội đồng & Vé rời', 'Council & Exit Ticket'],
      ['Bước 1 & 2 • 0–5 phút', 'Steps 1 & 2 • 0–5 min'],
      ['Bước 3A • 5–15 phút', 'Step 3A • 5–15 min'],
      ['Bước 3B • 15–22 phút', 'Step 3B • 15–22 min'],
      ['Bước 4 • 22–35 phút', 'Step 4 • 22–35 min'],
      ['Bước 5 • 35–40 phút', 'Step 5 • 35–40 min'],
      ['Chủ trì Dự án 1614', '1614 Project Lead'],
      ['Thợ đồng hồ & Nhà toán học', 'Clockmaker & Mathematician'],
      ['Hội đồng Chuẩn hóa', 'Standardization Council'],
      ['Nhà xuất bản bảng số', 'Log Table Publisher'],
      ['Chủ tịch Hội Đồng Công Bố', 'Council Chair'],
      ['Gặp John Napier nhận hồ sơ 1614', 'Meet John Napier for the 1614 Archive'],
      ['Gặp Jost Bürgi làm thí nghiệm bảng 2ˣ', 'Meet Jost Bürgi for the 2ˣ Lab'],
      ['Gặp GS. Henry Briggs chuẩn hóa Logarit', 'Meet Prof. Henry Briggs to Standardize Logs'],
      ['Gặp Adriaan Vlacq luyện tập Phân hóa', 'Meet Adriaan Vlacq for Tiered Practice'],
      ['Gặp William Oughtred công bố Lab & Vé rời', 'Meet William Oughtred for Council & Exit Ticket'],

      // CALP Glossary
      ['📖 Từ khóa', '📖 Keywords'],
      ['📖 Từ khóa Học thuật (VI–EN • Hỗ trợ diễn đạt)', '📖 Academic Math Keywords (CALP VI–EN)'],
      ['Cơ số (Base)', 'Base (Cơ số)'],
      ['Số mũ (Exponent)', 'Exponent (Số mũ)'],
      ['Lũy thừa (Power)', 'Power (Lũy thừa)'],
      ['ĐKXĐ (Domain)', 'Domain (ĐKXĐ)'],
      ['Lôgarit (Logarithm)', 'Logarithm (Lôgarit)'],
      ['ở dưới trong aˣ hay logₐb (0 < a ≠ 1).', 'at the bottom of aˣ or logₐb (0 < a ≠ 1).'],
      ['ở trên trong aˣ — chính là kết quả của logₐb.', 'at the top of aˣ — the result of logₐb.'],
      ['Giá trị ', 'Value '],
      ['(luôn dương: b > 0).', '(always positive: b > 0).'],
      ['logₐb có nghĩa khi 0 < a ≠ 1 và b > 0.', 'logₐb is defined when 0 < a ≠ 1 and b > 0.'],
      ['(VD: log₂8 = 3 vì 2³ = 8).', '(e.g., log₂8 = 3 since 2³ = 8).'],
      ['Ẩn ✕', 'Hide ✕'],

      // Lab Modal
      ['Vận hành như Phòng Lab Nghiên Cứu thực sự', 'Operate like a real Research Lab'],
      ['Sảnh Ghép Nhóm Lab & Tự Phân Vai (Tối đa 4 người)', 'Lab Team Lobby & Role Assignment (Max 4)'],
      ['Nguyên tắc Lab (Chung kiến thức – Phân vai điều phối):', 'Lab Principle (Shared Mastery – Coordinated Roles):'],
      ['Cách 1: Tự lập Phòng Lab mới (Cùng bàn 3–4 bạn)', 'Option 1: Create a New Lab (3–4 tablemates)'],
      ['Tạo Lab', 'Create Lab'],
      ['Cách 2: Gia nhập Phòng Lab có sẵn (Tối đa 4 người)', 'Option 2: Join an Existing Lab (Max 4)'],
      ['Gia nhập', 'Join'],
      ['Học ở nhà hoặc bàn lẻ người?', 'Studying at home or solo?'],
      ['Tự học cá nhân (kiêm 4 vai trò)', 'Solo Mode (all 4 roles)'],
      ['Rời Lab', 'Leave Lab'],
      ['1. Thành viên Phòng Lab', '1. Lab Members'],
      ['Nhập tên bạn cùng bàn để mời vào Lab...', 'Enter teammate name to add...'],
      ['+ Thêm', '+ Add'],
      ['✓ Phòng Lab đã đủ 4 thành viên sẵn sàng công bố!', '✓ Lab has all 4 members ready!'],
      ['2. Thống nhất Quy tắc vận hành Lab (30 giây)', '2. Agree on Lab Norms (30s • 2c/2e)'],
      ['Tự nghĩ 1 phút trước khi hỏi bạn', 'Think 1 min solo before asking'],
      ['Không bấm máy trước khi chốt dạng mũ', 'Write exponential form before calculator'],
      ['Xoay chỗ ngồi nhìn rõ bảng & nghe nhau', 'Face teammates & listen actively'],
      ['Mọi thành viên đều phải giải thích được', 'Every member can explain the answer'],
      ['Thêm quy tắc riêng của nhóm (nếu có)...', 'Add a custom team norm (optional)...'],
      ['3. Chọn vai trò điều phối của bạn trong Lab', '3. Choose Your Lab Role'],
      ['Người phát hiện dữ kiện', 'Data Observer'],
      ['Người đặt giả thuyết & Phản biện', 'Hypothesizer & Challenger'],
      ['Người kiểm chứng (Giữ khóa Máy tính)', 'Verifier (Calculator Keyholder)'],
      ['Thư ký & Người trình bày', 'Scribe & Presenter'],
      ['4. Hộ chiếu Nhiệm vụ 4 Vai trò', '4. 4-Role Lab Passport'],
      ['💬 Khung câu: BẬT (bấm để tự lập)', '💬 Sentence Frames: ON (tap to fade)'],
      ['💬 Tự lập (hiện lại khung câu)', '💬 Independent (show frames)'],
      ['Dùng khung', 'Use Frame'],
      ['Chốt mảnh', 'Lock Piece'],
      ['Kiêm vai', 'Help Fill'],
      ['Cập nhật', 'Update'],
      ['★ Vai của bạn', '★ Your Role'],
      ['Có thể kiêm hỗ trợ', 'Can assist'],
      ['mảnh', 'pieces'],
      ['Chốt quy luật bảng lũy thừa 2ˣ', 'Summarize the 2ˣ table pattern'],
      ['Chỉ ra 1 ca bẫy ĐKXĐ (a=1, a<0 hoặc b≤0)', 'Spot 1 domain trap (a=1, a<0, or b≤0)'],
      ['Kiểm chứng ngược công thức a^(logₐ b) = b', 'Verify reverse identity a^(logₐ b) = b'],
      ['Chốt ký hiệu đại diện của Lab gửi lên TV', 'Finalize Lab notation to send to TV'],

      // Station 2, 3, 4, 5, 6
      ['Đài Hỗn Thiên Nghi • Chuẩn Hóa SGK', 'Armillary Observatory • Standard Definition'],
      ['Hãy đề xuất ký hiệu cho số mũ x trước khi chuẩn hóa định nghĩa Logarit!', 'Propose your own notation for exponent x before standardizing the Logarithm definition!'],
      ['Đề xuất ký hiệu cho x...', 'Propose a symbol for x...'],
      ['Lưu đề xuất', 'Save Proposal'],
      ['CHUẨN HÓA SGK TOÁN 11 KẾT NỐI TRI THỨC', 'GRADE 11 STANDARD DEFINITION'],
      ['Điều kiện xác định:', 'Domain Conditions:'],
      ['Cơ số a =', 'Base a ='],
      ['Số mũ x =', 'Exponent x ='],
      ['Kiểm tra nhanh Đúng / Sai', 'Quick True / False Check'],
      ['Mục tiêu Tiết 1: Khái niệm Lôgarit', 'Lesson 1 Objectives: Concept of Logarithms'],
      ['WALT / WILF • Mục tiêu Tiết 1: Khái niệm Lôgarit', 'WALT & WILF • Lesson 1: Concept of Logarithms'],
      ['Sổ tay Nhà Toán học & 7 Danh hiệu Tư duy', 'Mathematician Notebook & 7 Thinking Badges'],
      ['Sổ tay Nhà Toán học', 'Mathematician Notebook'],
      ['Điểm tư duy:', 'Thinking Points:'],
      ['Chặng:', 'Stations:'],
      ['🌱 Hỗ trợ (Cơ bản)', '🌱 Support (Foundation)'],
      ['★ Chính: Trọng tâm', '★ Core Practice'],
      ['🎯 Đố Lab khác', '🎯 Lab Trap Challenge (3b)'],
      ['🚀 Nâng cao', '🚀 Extension (Advanced)'],
      ['🌍 Phản biện & Liên VH', '🌍 Debate & Global Context'],
      ['Dự đoán', 'Predict'],
      ['Kiểm chứng', 'Verify'],
      ['Viết dạng mũ a^x = b', 'Write exponential form a^x = b'],
      ['Dự đoán x...', 'Predict x...'],
      ['Bảng tra hỗ trợ:', 'Support Reference Table:'],
      ['Tự tạo 1 "Câu bẫy Logarit" để đố Lab khác (Danielson 3b & 3c)', 'Create 1 "Logarithm Trap" to challenge other Labs (Danielson 3b & 3c)'],
      ['Gửi đố Hội Đồng →', 'Submit to Council →'],
      ['Thư Liên văn hóa gửi Henry Briggs (London)', 'Intercultural Note to Henry Briggs (London)'],
      ['Gửi thư', 'Send Note'],
      ['Sang Hội Trường Công Bố →', 'Go to Publication Council →'],
      ['Biên bản Công bố Phòng Lab (Trình bày trước lớp)', 'Lab Publication Record (Present to Class)'],
      ['Vé rời phân hóa — Chọn 1 trong 2 hình thức thể hiện hiểu bài (CIS 5.3)', 'Differentiated Exit Ticket — Choose 1 of 2 Formats (CIS 5.3)'],
      ['Lựa chọn A: 🌶️–🌶️🌶️ 3 câu chuẩn', 'Option A: 🌶️–🌶️🌶️ 3 Standard Checks'],
      ['Lựa chọn B: 🌶️🌶️🌶️ Sáng tác câu bẫy', 'Option B: 🌶️🌶️🌶️ Create a Trap / Real Problem'],
      ['🟢 Chấm chéo nhanh cùng bạn (Peer-Review):', '🟢 Quick Peer-Review Checklist:'],
      ['Đúng ĐKXĐ (0<a≠1, b>0)', 'Valid domain (0<a≠1, b>0)'],
      ['Đổi đúng aˣ = b', 'Correct aˣ = b conversion'],
      ['Giải thích rõ bằng từ khóa', 'Clear keyword explanation'],
      ['📊 Sơ kết 3 câu & Tự đánh giá 3 mức (🌶️ / 🌶️🌶️ / 🌶️🌶️🌶️)', '📊 3-Question Reflection & Self-Assessment (🌶️ / 🌶️🌶️ / 🌶️🌶️🌶️)'],
      ['🌶️ Mức 1: Đổi mũ ↔ logarit', '🌶️ Level 1: Exp ↔ Log'],
      ['🌶️🌶️ Mức 2: ĐKXĐ & tính giá trị', '🌶️🌶️ Level 2: Domain & Values'],
      ['🌶️🌶️🌶️ Mức 3: Ước lượng & phản biện', '🌶️🌶️🌶️ Level 3: Estimate & Debate'],
      ['✅ Đã vững', '✅ Confident'],
      ['🟡 Cần ôn thêm', '🟡 Need more practice'],
      ['1. Hôm nay học gì? (VD: Khái niệm logₐb)', '1. What did I learn today?'],
      ['2. Để làm gì? (VD: Tìm số mũ, tính lãi/pH)', '2. Why is it useful?'],
      ['3. Học bằng cách nào / lưu ý tránh sai?', '3. How did I learn / key mistake to avoid?'],
      ['Ghi chú thêm cho Tiết 2 (không bắt buộc)...', 'Extra note for Lesson 2 (optional)...'],
      ['📄 Xuất Phiếu Tiến Bộ Cá Nhân', '📄 Export Progress Report (4b)'],
      ['Nộp Vé rời phòng & Nhận Mã khóa Tiết 2', 'Submit Exit Ticket & Unlock Lesson 2 Code'],
      ['🏆 Thử thách Mở rộng cho em xong sớm (Could+ • Bài toán Bác An trang 10 SGK)', '🏆 Fast-Finisher Challenge (Could+ • Compound Interest)'],
      ['⭐ Vào Thử thách mở rộng (cho HS xong sớm)', '⭐ Open Extension Challenges'],

      // TV Mode & Teacher Room
      ['Màn chiếu Trực tiếp 3D • Toán 11 KNTT – Bài 19 (Mục 1: Khái niệm Lôgarit)', 'Live 3D Projector • Grade 11 Math – Lesson 19 (Concept of Logarithms)'],
      ['Tiết học:', 'Timer:'],
      ['Chạy/Dừng', 'Start/Pause'],
      ['🤖 Tự chuyển: BẬT', '🤖 Auto-Slide: ON'],
      ['🤖 Tự chuyển: TẮT', '🤖 Auto-Slide: OFF'],
      ['⚪ Chưa nối phòng', '⚪ Not connected'],
      ['Phòng GV', 'Teacher'],
      ['Về góc HS', 'Student View'],
      ['📌 Chốt bảng', '📌 Board Spotlight'],
      ['✕ Thu gọn về 3D', '✕ Back to 3D'],
      ['🎯 Mục tiêu Tiết 1 (Must / Should / Could)', '🎯 Lesson 1 Objectives (Must / Should / Could)'],
      ['Đạt thực tế', 'Live Progress'],
      ['📊 Phân hóa trực tiếp (1 HS / 1 máy)', '📊 Live Differentiation (1:1 Devices)'],
      ['🧪 Tiến độ Phòng Lab & Câu bẫy mới', '🧪 Lab Progress & New Traps'],
      ['🌌 Toàn cảnh 3D', '🌌 3D Overview'],
      ['1. Mở đầu & Mục tiêu (I)', '1. Intro & WALT/WILF (I)'],
      ['2. Bảng 2ˣ & Giới hạn', '2. 2ˣ Table & Limits'],
      ['3. Chốt Mục 1 SGK (II)', '3. Standard Definition (II)'],
      ['4. Phản biện Câu bẫy', '4. Trap Debate & Lab'],
      ['5. Tổng kết & BTVN (IV–V)', '5. Summary & HW (IV–V)'],
      ['Hỗ trợ', 'Support'],
      ['Trọng tâm', 'Core'],
      ['Nâng cao', 'Advanced'],
      ['Trạm ', 'Station '],
      [' HS', ' std'],
      ['WILF — Tiêu chí thành công phân tầng (Chilli Challenges)', 'WILF — Tiered Success Criteria (Chilli Challenges)'],
      ['🌟 Mistake of the Day (Lỗi sai của ngày • Ẩn danh):', '🌟 Mistake of the Day (Anonymous):'],
      ['Cùng sửa lỗi', 'Reveal Fix'],
      ['Ẩn lời sửa', 'Hide Fix'],
      ['Hiện đáp án sau khi lớp phản biện', 'Reveal Answer After Class Debate'],
      ['Điều hành tiết dạy dự giờ 40 phút – Logarit', '40-Minute Observed Math Lesson Control – Logarithms'],
      ['Mở màn hình TV', 'Open TV View'],
      ['Về Viện 3D', 'Back to 3D'],
      ['🔗 Phòng lớp trực tuyến:', '🔗 Live Class Room:'],
      ['Tạo mã phòng', 'Create Room Code'],
      ['💡 Gợi ý: Bật', '💡 Hints: ON'],
      ['💡 Gợi ý: Tắt', '💡 Hints: OFF'],
      ['Điều phối 5 Trạm & Tạm dừng Chốt bài', 'Control 5 Stations & Class Pauses'],
      ['⏸ Điểm dừng GV', '⏸ Teacher Pause'],
      ['▶ Tắt Điểm dừng', '▶ Resume Class'],
      ['📢 Công bố SGK', '📢 Reveal Standard'],
      ['⏸ Tạm dừng 1: Chốt Mục 1 & Ghi vở (18\')', '⏸ Pause 1: Definition & Notes (18\')'],
      ['⏸ Tạm dừng 2: Chữa câu bẫy & Tổng kết (35\')', '⏸ Pause 2: Traps & Summary (35\')'],
      ['Gợi ý: BẬT', 'Hints: ON'],
      ['Gợi ý: TẮT', 'Hints: OFF'],
      ['Đặt lại 40:00', 'Reset 40:00'],
      ['Mở khung Chốt bảng trên Màn chiếu 3D', 'Open Spotlight Board on 3D TV'],
      ['Tiến độ các Phòng Lab & Mức phân hóa', 'Lab Progress & Differentiation Tiers'],
      ['🙋 Tín hiệu nhu cầu từ HS (3e)', '🙋 Student Need Signals (3e)'],
      ['🎯 Câu bẫy Logarit các Lab đố nhau (3b)', '🎯 Student-Created Log Traps (3b)'],
      ['Chẩn đoán lỗi phổ biến', 'Common Misconceptions'],
      ['Nhật ký Công dân số', 'Digital Citizenship Log'],
      ['🔓 Mở', '🔓 Open'],
      ['🔒 Khóa', '🔒 Locked'],

      // Common short words (kept last so longer phrases match first!)
      ['Kiểm tra', 'Check'],
      ['Đúng rồi!', 'Correct!'],
      ['Đúng!', 'Correct!'],
      ['Đúng', 'True'],
      ['Sai', 'False'],
      ['Đóng ✕', 'Close ✕'],
      ['Đóng', 'Close'],
      ['Dừng', 'Stop'],
      ['Lưu', 'Save'],
      ['Gửi', 'Send'],
      ['Vở ghi', 'Notebook']
    ].sort((a, b) => b[0].length - a[0].length);

    const _origTextMap = new WeakMap();
    const _origAttrMap = new WeakMap();
    let _isTranslatingDom = false;

    function translateStrToEN(str) {
      if (!str || !/[À-ỹ]/.test(str)) return str;
      let out = str;
      for (let i = 0; i < EN_PAIRS.length; i++) {
        const vi = EN_PAIRS[i][0];
        if (out.includes(vi)) out = out.split(vi).join(EN_PAIRS[i][1]);
      }
      return out;
    }

    function applyDomLanguage(root = document.body) {
      if (!root) return;
      _isTranslatingDom = true;
      try {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode())) {
          const parentTag = node.parentElement && node.parentElement.tagName;
          if (parentTag === 'SCRIPT' || parentTag === 'STYLE') continue;
          if (state.lang === 'en') {
            if (!_origTextMap.has(node)) _origTextMap.set(node, node.nodeValue);
            const orig = _origTextMap.get(node);
            const tr = translateStrToEN(orig);
            if (node.nodeValue !== tr) node.nodeValue = tr;
          } else if (_origTextMap.has(node)) {
            const orig = _origTextMap.get(node);
            if (node.nodeValue !== orig) node.nodeValue = orig;
          }
        }
        root.querySelectorAll('[placeholder],[title]').forEach(el => {
          let saved = _origAttrMap.get(el);
          if (!saved) {
            saved = { ph: el.getAttribute('placeholder'), ti: el.getAttribute('title') };
            _origAttrMap.set(el, saved);
          }
          if (state.lang === 'en') {
            if (saved.ph !== null) {
              const trPh = translateStrToEN(saved.ph);
              if (el.getAttribute('placeholder') !== trPh) el.setAttribute('placeholder', trPh);
            }
            if (saved.ti !== null) {
              const trTi = translateStrToEN(saved.ti);
              if (el.getAttribute('title') !== trTi) el.setAttribute('title', trTi);
            }
          } else {
            if (saved.ph !== null && el.getAttribute('placeholder') !== saved.ph) el.setAttribute('placeholder', saved.ph);
            if (saved.ti !== null && el.getAttribute('title') !== saved.ti) el.setAttribute('title', saved.ti);
          }
        });
      } finally {
        _isTranslatingDom = false;
      }
    }

    let _langObserver = null;
    function ensureLangObserver() {
      if (_langObserver) return;
      _langObserver = new MutationObserver((mutations) => {
        if (_isTranslatingDom || state.lang !== 'en') return;
        for (const m of mutations) {
          if (m.type === 'childList') {
            m.addedNodes.forEach(n => {
              if (n.nodeType === 1) applyDomLanguage(n);
              else if (n.nodeType === 3 && n.parentElement) applyDomLanguage(n.parentElement);
            });
          } else if (m.type === 'characterData' && m.target.parentElement) {
            applyDomLanguage(m.target.parentElement);
          }
        }
      });
      _langObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    function applyLanguageUI() {
      document.documentElement.lang = state.lang;
      document.querySelectorAll('.lang-badge-text').forEach(el => { el.textContent = state.lang === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'; });
      updateHUD();
      if (state.mode === 'tv') renderTVMode();
      if (state.mode === 'teacher') renderTeacherRoom();
      if (!document.getElementById('lab-modal').classList.contains('hidden')) renderLabModal();
      if (state.activeModalStation) openStationModal(state.activeModalStation);
      ensureLangObserver();
      applyDomLanguage(document.body);
    }
    document.querySelectorAll('[data-toggle-lang]').forEach(btn => btn.addEventListener('click', () => {
      state.lang = state.lang === 'vi' ? 'en' : 'vi';
      sfxClick(); applyLanguageUI();
      if (typeof saveProgressLocal === 'function') saveProgressLocal();
      showToast(state.lang === 'en' ? '🇬🇧 Switched entire interface to English (with Vietnamese Math terms)' : '🇻🇳 Đã chuyển toàn bộ giao diện sang Tiếng Việt', 'info');
    }));

    document.querySelectorAll('.tv-dock-btn').forEach(btn => btn.addEventListener('click', () => {
      const b = btn.dataset.tvBoard;
      sfxClick(); state.tvTrapReveal = false; state.tvStdStep = 0;
      if (b === 'none') { state.tvBoardOpen = false; }
      else { state.tvSlide = b; state.tvBoardOpen = true; }
      updateAcademyBoardTex(); syncPublishCtrl();
      document.querySelectorAll('.tv-dock-btn').forEach(x => {
        const act = x.dataset.tvBoard === b;
        x.className = `tv-dock-btn px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer ${act ? 'bg-amber-400 text-slate-950 font-extrabold' : 'bg-slate-800 text-slate-200'}${state.classPlanMode === 'B' && ['intro', 'standard', 'traps'].includes(x.dataset.tvBoard) ? ' hidden' : ''}`;
      });
      renderTVMode();
    }));
    document.getElementById('btn-tv-close-board').addEventListener('click', () => { state.tvBoardOpen = false; state.tvFullscreen = false; sfxClick(); renderTVMode(); syncPublishCtrl(); });
    const btnTvFs = document.getElementById('btn-tv-fullscreen');
    if (btnTvFs) btnTvFs.addEventListener('click', () => { state.tvFullscreen = !state.tvFullscreen; if (state.tvFullscreen) { state.tvBoardOpen = true; try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} } else { try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {} } sfxClick(); renderTVMode(); });
    const btnAutoSlide = document.getElementById('btn-tv-autoslide');
    if (btnAutoSlide) btnAutoSlide.addEventListener('click', () => {
      state.tvAutoSlide = !state.tvAutoSlide;
      btnAutoSlide.textContent = state.tvAutoSlide ? '🤖 Tự chuyển: BẬT' : '🤖 Tự chuyển: TẮT';
      btnAutoSlide.className = state.tvAutoSlide
        ? 'px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-200 cursor-pointer'
        : 'px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-600 text-xs font-bold text-slate-400 cursor-pointer';
      if (state.lang === 'en') applyDomLanguage(btnAutoSlide);
      sfxClick();
      showToast(state.tvAutoSlide ? '🤖 Đã BẬT tự chuyển Slide TV theo đồng hồ 40 phút' : '⏸ Đã TẮT tự chuyển Slide — thầy chủ động bấm tay', 'info');
    });

    document.getElementById('btn-gp-close').addEventListener('click', () => document.getElementById('goal-popup').classList.add('hidden'));
    document.getElementById('btn-gp-ok').addEventListener('click', () => { sfxSuccess(); document.getElementById('goal-popup').classList.add('hidden'); });
    document.getElementById('btn-gp-doubt').addEventListener('click', () => { document.getElementById('gp-ask-box').classList.remove('hidden'); document.getElementById('inp-gp-doubt').focus(); });
    document.getElementById('btn-gp-send-doubt').addEventListener('click', () => {
      const inp = document.getElementById('inp-gp-doubt'), txt = inp.value.trim(); if (!txt) return;
      inp.value = ''; document.getElementById('goal-popup').classList.add('hidden');
      sendStudentSignal(`❓ Chưa rõ sau mục tiêu: ${txt}`);
    });

    document.getElementById('btn-tr-rem-now').addEventListener('click', () => {
      const bar = document.getElementById('teacher-reminder-bar');
      const act = bar.dataset.act;
      if (bar.dataset.cp) state.reminderDismissed[bar.dataset.cp] = true;
      bar.classList.add('hidden'); sfxSuccess();
      if (act) document.getElementById(act).click();
    });
    document.getElementById('btn-tr-rem-snooze').addEventListener('click', () => {
      const bar = document.getElementById('teacher-reminder-bar');
      const k = bar.dataset.cp;
      if (k) { state.reminderDismissed[k] = true; setTimeout(() => { state.reminderDismissed[k] = false; }, 120000); }
      bar.classList.add('hidden'); sfxClick();
      showToast('⏱ Sẽ nhắc lại sau 2 phút.', 'info');
    });

    window.addEventListener('load', () => {
      initWorld(); applyLanguageUI();
      const bG = document.getElementById('btn-toggle-glossary'), dG = document.getElementById('calp-glossary-drawer'), cG = document.getElementById('btn-close-glossary');
      if (bG && dG) bG.addEventListener('click', () => { dG.classList.toggle('hidden'); sfxClick(); });
      if (cG && dG) cG.addEventListener('click', () => { dG.classList.add('hidden'); sfxClick(); });
    });
  
    // ===== AUTO-SAVE TO LOCALSTORAGE (ANTI-DISCONNECT / ANTI-REFRESH) =====
    const SAVE_KEY = 'mv1614_autosave_v1';
    function saveProgressLocal() {
      if (state.mode !== 'student') return;
      try {
        normalizeLabState();
        const snap = {
          savedAt: Date.now(),
          playerName: state.playerName,
          roomCode: state.roomCode,
          myLab: state.myLab,
          soloMode: state.soloMode,
          labRules: state.labRules,
          customLabRule: state.customLabRule,
          labMissions: state.labMissions,
          completedStations: state.completedStations,
          unlockedStations: state.unlockedStations,
          stationTimers: state.stationTimers,
          timerSeconds: state.timerSeconds,
          adaptiveTier: state.adaptiveTier,
          mscAchieved: state.mscAchieved,
          classPlanMode: state.classPlanMode, s1aDone: state.s1aDone, s1bDone: state.s1bDone, s1GoalDone: state.s1GoalDone, s1WallHit: state.s1WallHit,
          s2Pair1Done: state.s2Pair1Done, s2LimitsDone: state.s2LimitsDone, s3ProposedDone: state.s3ProposedDone, s3CondDone: state.s3CondDone, s3Tf: state.s3Tf,
          s1Done: state.s1Done, s2Hints: state.s2Hints, s3ProposedName: state.s3ProposedName, s3CondHint: state.s3CondHint,
          s4BasicSolved: state.s4BasicSolved, s4FocusState: state.s4FocusState, s4AdvEstDone: state.s4AdvEstDone,
          s4DebateSolved: state.s4DebateSolved, s4PropSolved: state.s4PropSolved, s5ExitSolved: state.s5ExitSolved,
          s5CouldPlusDone: state.s5CouldPlusDone, badges: state.badges, researchPoints: state.researchPoints,
          wrongAttempts: state.wrongAttempts, myTrapSubmitted: state.myTrapSubmitted, peerTraps: state.peerTraps,
          selfEval: state.selfEval, extDone: state.extDone, s5Mode: state.s5Mode, s5BStmt: state.s5BStmt, s5BSol: state.s5BSol, s5PeerChecks: state.s5PeerChecks, showFrames: state.showFrames,
          lang: state.lang, season: state.season,
          timePreset: state.timePreset,
          avatarPos: world.avatarPos
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
      } catch (e) {}
    }
    function loadSavedSessionBanner() {
      const snap = readSavedSession();
      const box = document.getElementById('resume-session-box');
      const info = document.getElementById('resume-session-info');
      if (!snap || !box || !info) return;
      const doneN = [1,2,3,4,5].filter(i => snap.completedStations && snap.completedStations[i]).length;
      info.textContent = `🔄 Phiên đã lưu: ${snap.playerName} • Xong ${doneN}/5 trạm${snap.roomCode ? ' • Phòng ' + snap.roomCode : ''}`;
      box.classList.remove('hidden');
      const nameEl = document.getElementById('input-student-name'), roomEl = document.getElementById('input-room-code');
      if (!nameEl.value) nameEl.value = snap.playerName;
      if (!roomEl.value && snap.roomCode) roomEl.value = snap.roomCode;
    }
    function restoreSession(snap, room) {
      ['playerName','myLab','soloMode','labRules','customLabRule','labMissions','completedStations','unlockedStations','stationTimers','timerSeconds','adaptiveTier','mscAchieved','s1Done','s1aDone','s1bDone','s1GoalDone','s1WallHit','s2Pair1Done','s2LimitsDone','s2Hints','s3ProposedName','s3ProposedDone','s3CondDone','s3Tf','s3CondHint','s4BasicSolved','s4FocusState','s4AdvEstDone','s4DebateSolved','s4PropSolved','s5ExitSolved','s5CouldPlusDone','badges','researchPoints','wrongAttempts','myTrapSubmitted','peerTraps','selfEval','extDone','s5Mode','s5BStmt','s5BSol','s5PeerChecks','showFrames','lang','season','timePreset','classPlanMode'].forEach(k => {
        if (snap[k] !== undefined) state[k] = snap[k];
      });
      normalizeLabState();
      Object.keys(state.mscAchieved).forEach(k => { if (state.mscAchieved[k]) state.mscShown[k] = true; });
      if (snap.avatarPos) { world.avatarPos.x = snap.avatarPos.x; world.avatarPos.z = snap.avatarPos.z; }
      document.getElementById('tag-player-name').textContent = state.playerName;
      const selT = document.getElementById('sel-time-mode'); if (selT) selT.value = state.timePreset || 'auto';
      const selS = document.getElementById('sel-season-mode'); if (selS) selS.value = state.season || 'winter';
      applySeasonParticles(state.season || 'winter');
      if (room) syncJoin(room, 'student');
      try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
      sfxSuccess(); switchMode('student');
      applyLanguageUI();
      showToast(`🔄 Đã khôi phục tiến độ của ${state.playerName}! Không mất dữ liệu nào.`, 'success');
    }
    setInterval(saveProgressLocal, 6000);
    window.addEventListener('beforeunload', saveProgressLocal);
    window.addEventListener('pagehide', () => { saveProgressLocal(); if (state.syncRole === 'student' && SYNC.connected) mqttPublish(roomTopic('bye'), JSON.stringify({ cid: SYNC.clientId, ts: Date.now() })); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) syncWake(); });
    loadSavedSessionBanner();

    const btnClearSaved = document.getElementById('btn-clear-saved');
    if (btnClearSaved) btnClearSaved.addEventListener('click', () => {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
      document.getElementById('resume-session-box').classList.add('hidden');
      document.getElementById('input-student-name').value = ''; document.getElementById('input-room-code').value = getRoomCodeFromUrl();
      sfxClick(); showToast('Đã xóa phiên lưu cũ. Em có thể bắt đầu mới!', 'info');
    });
    const btnResumeSaved = document.getElementById('btn-resume-saved');
    if (btnResumeSaved) btnResumeSaved.addEventListener('click', () => {
      const snap = readSavedSession();
      if (!snap) return;
      restoreSession(snap, typedRoomCode() || snap.roomCode || ''); // có gõ mã phòng hôm nay thì ưu tiên mã đó
    });

    const selTime = document.getElementById('sel-time-mode');
    if (selTime) selTime.addEventListener('change', (e) => {
      state.timePreset = e.target.value; sfxClick(); saveProgressLocal();
      const labels = { auto: '⏱ Tự động theo tiết 40 phút', dawn: '🌅 Bình minh', noon: '☀️ Chính ngọ', sunset: '🌇 Hoàng hôn', night: '🌌 Đêm đầy sao 1614' };
      showToast(`Đã đổi thời điểm: ${labels[state.timePreset] || state.timePreset}`, 'info');
    });
    const selSeason = document.getElementById('sel-season-mode');
    if (selSeason) selSeason.addEventListener('change', (e) => {
      state.season = e.target.value; applySeasonParticles(state.season); sfxClick(); saveProgressLocal();
      const cfg = SEASON_PALETTES[state.season];
      if (cfg) showToast(`Đã đổi mùa: ${cfg.label}`, 'info');
    });

  