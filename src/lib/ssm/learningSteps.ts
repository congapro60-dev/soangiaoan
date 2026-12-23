import { dmy, isRealDay } from '../classroom/reportPeriod.js';
import { MIN_REQUIREMENT_EVIDENCE } from '../classroom/parentRequirements.js';
import { lessonGrade, lessonProgress, type LessonProgress } from './lessonProgress.js';
import { mathLos } from './loCatalog.js';
import type { LoHistoryRow } from './loHistory';
import { LO_PERIODS, type LoPeriodKey } from './loClassScores';

// Tên ngắn cho gia đình và một việc có thể tự kiểm tra, theo đúng mã tiêu chí.
export const teaching: Record<string, [string,string]> = {
  34344: ['mệnh đề toán học', 'thử tìm một phản ví dụ trước khi khẳng định một mệnh đề đúng với mọi trường hợp'],
  34345: ['các phép toán trên tập hợp', 'vẽ sơ đồ hai tập hợp rồi tô phần chung và phần chỉ thuộc một tập'],
  34346: ['bất phương trình bậc nhất hai ẩn', 'chọn một cặp giá trị ngoài đường biên, thay vào bất phương trình để kiểm tra miền nghiệm'],
  34347: ['hàm số và đồ thị', 'đối chiếu từng cặp giá trị trong bảng với vị trí tương ứng trên đồ thị'],
  34348: ['hàm số bậc hai', 'xác định trục đối xứng và đỉnh rồi đối chiếu với hình dạng của parabol'],
  34349: ['bất phương trình bậc hai', 'lập bảng xét dấu rồi thử lại một giá trị trong mỗi khoảng đã chọn'],
  34350: ['các quy tắc đếm', 'thử đổi thứ tự hai phần tử và giải thích xem cách chọn có thay đổi hay không'],
  34351: ['nhị thức Newton', 'viết riêng số hạng tổng quát và đối chiếu số mũ trước khi tìm hệ số'],
  34352: ['giá trị lượng giác của góc', 'dùng hình vẽ để giải thích dấu của từng giá trị lượng giác trước khi tính'],
  34353: ['hệ thức lượng trong tam giác', 'đánh dấu các cạnh và góc đã biết rồi giải thích vì sao có thể dùng hệ thức đã chọn'],
  34354: ['khái niệm vectơ', 'vẽ hai vectơ cùng độ dài nhưng ngược hướng và giải thích chúng khác nhau ở đâu'],
  34355: ['các phép toán vectơ', 'vẽ các vectơ nối tiếp nhau rồi đối chiếu vectơ tổng với kết quả biến đổi'],
  34356: ['tọa độ vectơ trong mặt phẳng', 'ghi rõ thứ tự hai đầu mút rồi kiểm tra dấu của từng thành phần tọa độ'],
  34357: ['tích vô hướng', 'dự đoán dấu của tích vô hướng từ góc giữa hai vectơ rồi kiểm tra bằng phép tính'],
  34358: ['đường thẳng trong mặt phẳng', 'phân biệt vectơ chỉ phương và vectơ pháp tuyến trước khi lập phương trình'],
  34359: ['phương trình đường tròn', 'đưa phương trình về dạng chuẩn rồi dùng bán kính để kiểm tra lại kết quả'],
  34360: ['các đường conic', 'so sánh dấu và hệ số của các số hạng bậc hai trong từng phương trình chính tắc'],
  34361: ['số gần đúng và thống kê', 'thử thay giá trị lớn nhất của một mẫu số liệu rồi so sánh sự thay đổi của số trung bình và trung vị'],
  34362: ['xác suất của biến cố', 'liệt kê các kết quả có thể xảy ra và kiểm tra tính đồng khả năng trước khi đếm'],
  34745: ['lượng giác', 'đánh dấu vị trí của góc trên đường tròn lượng giác rồi kiểm tra dấu của kết quả'],
  34746: ['phương trình lượng giác', 'biểu diễn nghiệm trên đường tròn lượng giác và thay thử một nghiệm vào phương trình'],
  34747: ['dãy số', 'viết vài số hạng đầu và kiểm tra lại quy luật bằng số hạng kế tiếp'],
  34748: ['cấp số cộng và cấp số nhân', 'xét hiệu của hai số hạng liên tiếp rồi thử xét tỉ số nếu số hạng đứng trước khác không'],
  34749: ['giới hạn', 'nhận dạng biểu thức trước khi biến đổi và giải thích vì sao phép biến đổi giúp tìm giới hạn'],
  34750: ['tính liên tục của hàm số', 'so sánh hai giới hạn một phía với giá trị hàm số tại vị trí đang xét'],
  34751: ['lũy thừa với số mũ thực', 'ghi điều kiện của cơ số trước khi áp dụng từng quy tắc lũy thừa'],
  34752: ['lôgarit', 'kiểm tra điều kiện của cơ số và biểu thức trong lôgarit trước khi biến đổi'],
  34753: ['hàm số mũ và hàm số lôgarit', 'so sánh đồ thị ứng với hai cơ số nằm ở hai phía của số một'],
  34754: ['phương trình và bất phương trình mũ, lôgarit', 'ghi điều kiện xác định và kiểm tra tính đơn điệu của hàm số trước khi so sánh'],
  34755: ['đạo hàm', 'nêu quy tắc cần dùng và đánh dấu từng hàm thành phần trước khi tính đạo hàm'],
  34756: ['đường thẳng và mặt phẳng trong không gian', 'chỉ ra các đường thẳng cùng nằm trong một mặt phẳng và nêu căn cứ cho từng kết luận'],
  34757: ['hai mặt phẳng song song', 'tìm hai đường thẳng cắt nhau trong một mặt phẳng và xét quan hệ của chúng với mặt phẳng còn lại'],
  34758: ['quan hệ vuông góc trong không gian', 'chỉ rõ hình chiếu và nêu căn cứ cho mỗi quan hệ vuông góc trên hình'],
  34759: ['khoảng cách và thể tích', 'đánh dấu đoạn vuông góc cần tìm và giải thích vì sao đoạn đó biểu thị khoảng cách'],
  34760: ['mẫu số liệu ghép nhóm', 'kiểm tra tổng tần số và xác định đúng nhóm chứa trung vị trước khi tính'],
  34761: ['các phép toán trên biến cố', 'vẽ sơ đồ và mô tả bằng lời điều kiện để hai biến cố cùng xảy ra'],
  34762: ['công thức cộng xác suất', 'xác định phần giao của hai biến cố để tránh đếm lặp các kết quả chung'],
  34763: ['công thức nhân xác suất', 'giải thích vì sao hai biến cố độc lập trước khi nhân các xác suất'],
  34764: ['hoạt động thực hành và trải nghiệm', 'ghi rõ dữ liệu đã dùng và thử đối chiếu kết quả với tình huống thực tế'],
  34383: ['tính đồng biến và nghịch biến của hàm số', 'đối chiếu dấu của đạo hàm với chiều biến thiên trên từng khoảng của tập xác định'],
  34384: ['cực trị của hàm số', 'xét sự đổi dấu của đạo hàm ở hai phía của từng vị trí cần kiểm tra'],
  34385: ['giá trị lớn nhất và nhỏ nhất của hàm số', 'so sánh các giá trị ở hai đầu đoạn với các giá trị cần xét trong khoảng'],
  34386: ['đường tiệm cận', 'ghi rõ giới hạn dùng để xác định từng đường tiệm cận rồi đối chiếu với đồ thị'],
  34387: ['khảo sát và vẽ đồ thị hàm số', 'so sánh từng nhánh của đồ thị với bảng biến thiên và tự giải thích chiều đi của nhánh đó'],
  34388: ['nguyên hàm và tích phân', 'lấy đạo hàm của nguyên hàm vừa tìm để kiểm tra biểu thức ban đầu'],
  34389: ['ứng dụng tích phân', 'phác họa miền cần xét và xác định rõ các đường giới hạn trước khi đặt cận'],
  34390: ['vectơ trong không gian', 'vẽ các vectơ trên cùng một hình rồi giải thích cách chọn hướng khi thực hiện phép cộng'],
  34391: ['tọa độ trong không gian', 'đối chiếu thứ tự các trục với từng thành phần tọa độ đọc được từ hình'],
  34392: ['phép toán vectơ theo tọa độ', 'tính riêng từng thành phần rồi thực hiện phép toán ngược để kiểm tra'],
  34393: ['phương trình mặt phẳng', 'xác định vectơ pháp tuyến và thay tọa độ một vị trí đã biết trên mặt phẳng để kiểm tra'],
  34394: ['phương trình đường thẳng trong không gian', 'kiểm tra vectơ chỉ phương và đối chiếu các tọa độ ứng với cùng một giá trị tham số'],
  34395: ['góc trong không gian', 'chỉ rõ hai vectơ dùng để tính góc và giải thích quan hệ giữa góc đó với góc đề bài yêu cầu'],
  34396: ['phương trình mặt cầu', 'đưa phương trình về dạng chuẩn và kiểm tra dấu từng tọa độ của tâm'],
  34397: ['độ phân tán của mẫu số liệu ghép nhóm', 'so sánh độ lệch chuẩn của hai mẫu cùng đơn vị và giải thích mẫu nào phân tán hơn'],
  34398: ['xác suất có điều kiện', 'khoanh nhóm thỏa mãn điều kiện đã cho trước khi xác định những kết quả thuận lợi'],
  34399: ['xác suất toàn phần và công thức Bayes', 'vẽ sơ đồ cây và ghi rõ xác suất có điều kiện trên từng nhánh'],
};

const valid = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 4;
const decimal = (n: number) => String(n).replace('.', ',');

const criterionFor = (code: string) => {
  const grade = lessonGrade(code);
  return grade && mathLos(grade).find(lo => lo.loCode === code);
};

const quarterScores = (row: LoHistoryRow | undefined, periods: readonly LoPeriodKey[]) => [0, 2, 4, 6].map(start => {
  const marks = LO_PERIODS.slice(start, start + 2).flatMap(k => {
    const mark = periods.includes(k) && row?.periods[k];
    return valid(mark) ? [mark] : [];
  });
  return marks.length ? Math.max(...marks) : null;
});

export const lessonReportTitle = 'Kết quả và tiến bộ theo bài học';
export const scoreNote = 'Điểm SSM ước tính theo thang 4, lấy kết quả tốt nhất mỗi quý từ bài đã duyệt có ít nhất 3 câu cùng tiêu chí.';
export const periodNames: Record<LoPeriodKey,string> = {
  F1:'Đầu kì I', IA1:'Giữa kì I', F2:'Tháng 11', SE1:'Cuối kì I',
  F3:'Đầu kì II', IA2:'Giữa kì II', F4:'Tháng 4', SE2:'Cuối kì II',
};

// Bản cũ không lưu số câu từng bài. Không suy từ tổng số lượt nộp.
const familyRow = (row: LoHistoryRow):LoHistoryRow => ({...row, periods:row.family?.periods ?? {}, best:row.family?.best ?? 'N'});
const lastAttempt = (row?: LoHistoryRow) => row?.latest?.questions && row.latest.questions >= MIN_REQUIREMENT_EVIDENCE && isRealDay(row.latest.day)
  && valid(row.latest.mark) && valid(row.best) && row.latest.mark <= row.best ? row.latest : undefined;
const quarterIndex = (scores: (number | null)[]) => [3, 2, 1, 0].find(q => valid(scores[q])) ?? -1;

// Điểm chung vẫn hiện ở từng bài. Chỉ trình bày diễn biến một lần, ưu tiên bài đã có đánh giá riêng.
export const lessonCriteria = (lessons: readonly LessonProgress[], history: readonly LoHistoryRow[], period?: LoPeriodKey, family = false) => {
  const label = (key: LoPeriodKey) => family ? periodNames[key] : key;
  const rows = new Map(history.map(row => [row.loCode, familyRow(row)]));
  const forCode = (code: string, lesson?: string) => {
    const row = rows.get(code);
    const criterion = criterionFor(code);
    const periods = criterion?.periods ?? LO_PERIODS;
    const description = row?.description || criterion?.description;
    const topic = (criterion && teaching[code.slice(-5)]?.[0]) || description || code;
    const quarters = quarterScores(row, periods);
    const i = quarterIndex(quarters);
    const current = period ? row?.periods[period] : quarters[i];
    const previous = quarters[i - 1];
    const linked = lessons.filter(l => l.criteria.includes(code));
    const main = linked.find(l => l.level) ?? linked.find(l => l.questions) ?? linked[0];
    const primary = !main || main.lesson === lesson;
    const delta = primary && !period && valid(current) && valid(previous) ? current - previous : null;
    const change = delta === null ? '' : 'Mức cao nhất ' + (delta === 0 ? 'không đổi' :
      (delta > 0 ? 'tăng ' : 'giảm ') + decimal(Math.abs(delta)) + ' điểm') + ' so với Q' + i;
    const best = valid(row?.best) ? 'Cao nhất năm ' + decimal(row.best) + '/4' : '';
    const yearOnly = !period && !valid(current) ? best : '';
    const score = period && !periods.includes(period) ? 'Không thuộc ' + label(period)
      : valid(current) ? (period ? label(period) : 'Q' + (i + 1)) + ' · ' + decimal(current) + '/4'
      : row && !row.family ? 'Chưa rõ số câu, chưa kết luận'
      : row?.family && row.family.questions < MIN_REQUIREMENT_EVIDENCE ? 'Mới có ' + row.family.questions + ' câu, chưa kết luận'
      : yearOnly || (period ? label(period) + ' · ' : '') + 'Chưa có điểm';
    const showHistory = primary && !period && !!row && valid(row.best);
    const marks = showHistory ? periods.flatMap(key => {
      const n = row.periods[key];
      return valid(n) ? [label(key) + ' ' + decimal(n)] : [];
    }) : [];
    if (showHistory && best && !yearOnly) marks.push(best);
    if (showHistory && row.count > 0) marks.push(row.count + ' lượt nộp');
    const latest = showHistory && lastAttempt(row);
    const thin = showHistory && row.latest?.questions && row.latest.questions < MIN_REQUIREMENT_EVIDENCE ? row.latest : null;
    const recent = thin ? 'Bài gần nhất (' + dmy(thin.day) + ') có ' + thin.questions + ' câu, chưa kết luận'
      : latest ? 'Bài gần nhất (' + dmy(latest.day) + ') · ' + decimal(latest.mark) + '/4'
      : showHistory && best ? 'Chưa có dữ liệu bài gần nhất' : '';
    const shared = linked.length > 1 && (yearOnly || (valid(current) && (!period || periods.includes(period))))
      ? 'Điểm chung của ' + linked.map(l => l.lesson).join(', ').replace(/, ([^,]+)$/, ' và $1') : '';
    const chart = showHistory && i > 0 && quarters.filter(valid).length > 1
      ? quarters.slice(0, i + 1).map((mark, q) => ({ label:'Q' + (q + 1), mark, text:valid(mark) ? decimal(mark) : '—' })) : [];
    return {
      code, name: topic[0].toUpperCase() + topic.slice(1), description, score, primary, shared, change, recent, chart,
      lower: !!latest && valid(current) && latest.mark < current,
      reference: shared && !primary && !period ? 'Xem diễn biến ở ' + main.lesson : '',
      history: marks.join(' · '),
    };
  };
  return {
    forLesson: (l: LessonProgress) => l.criteria.map(code => forCode(code, l.lesson)),
    other: history.filter(r => !lessons.some(l => l.criteria.includes(r.loCode))).map(r => forCode(r.loCode)),
  };
};

// Một tiêu chí chung chỉ gợi ý một lần, ưu tiên bài có minh chứng riêng.
export const learningSteps = (history: readonly LoHistoryRow[] = [], lessons = lessonProgress(history)) => {
  const candidates = history.flatMap(raw => {
    const row = familyRow(raw);
    const detail = teaching[row.loCode.slice(-5)];
    const criterion = criterionFor(row.loCode);
    if (!detail || !criterion) return [];
    const quarters = quarterScores(row, criterion.periods);
    const q = quarterIndex(quarters);
    const peak = quarters[q];
    if (!valid(peak)) return [];
    const latest = lastAttempt(row) || undefined;
    const mark = latest?.mark ?? peak;
    const linked = lessons.filter(l=>l.criteria.includes(row.loCode));
    const lesson = linked.filter(l=>l.level).sort((a,b)=>a.percent-b.percent)[0] ?? linked[0];
    const top = Math.max(peak, quarters[q-1] ?? 0);
    const drop = !!latest && top - mark >= 1;
    return [{code:row.loCode, detail, lesson, linked, mark, top, drop, latest, q}];
  }).sort((a,b)=> Number(b.drop)-Number(a.drop) || b.q-a.q || a.mark-b.mark);
  const priorities: LessonProgress[] = [];
  for (const r of candidates) {
    if (r.lesson && (r.drop || r.mark < 2.6) && !priorities.includes(r.lesson)) priorities.push(r.lesson);
  }
  for (const l of [...lessons].sort((a,b)=>a.percent-b.percent)) {
    if (l.level && l.level !== 'vung' && !priorities.includes(l)
      && !candidates.some(r=>l.criteria.includes(r.code) && r.latest && r.mark>=2.6 && !r.drop)) priorities.push(l);
  }
  const first = priorities[0];
  const focus = first ? candidates.find(r=>r.lesson === first) : candidates[0];
  const canPraise = (l: LessonProgress) => !priorities.includes(l)
    && !candidates.some(r => r.drop && r.linked.includes(l));
  const strong = candidates.filter(r => r.latest && !r.drop && r.mark >= 2.6
    && r.linked.every(l => (!l.level || l.level === 'vung') && canPraise(l)))
    .sort((a, b) => b.mark - a.mark)[0];
  const mastered = lessons.find(l => l.level === 'vung' && canPraise(l));
  const practice = first ?? mastered;
  if (!focus && !practice) return null;
  const [topic, action] = focus?.detail ?? [practice?.title ?? '', 'làm lại một câu đã chữa và giải thích từng bước'];
  const gap = focus?.drop;
  const strength = strong ? 'Con làm tốt phần ' + strong.detail[0] + '.'
    : mastered ? 'Con đã nắm chắc kiến thức của ' + mastered.lesson + ' (' + mastered.title + ').' : '';
  // Lí do chưa có lời khen. Để trống khi thật sự ít bài.
  const noStrength = strength ? ''
    : candidates.some(r => r.drop && r.top >= 2.6) ? 'Có bài con từng làm tốt, nhưng gần đây chưa giữ được mức đó.'
    : lessons.filter(l => l.level).length >= 3 ? 'Hiện chưa có nội dung nào nổi bật hơn hẳn.' : '';
  const reason = gap ? 'Con từng làm tốt hơn ở phần ' + topic + '. Bài gần đây chưa giữ được mức đó.' : '';
  const extend = !first && (focus ? !!focus.latest && focus.mark >= 2.6 : !!mastered);
  const title = (extend ? 'Mở rộng' : 'Luyện tập') + (first ? ' · ' + first.lesson + '. ' + first.title : ' · ' + topic);
  return {
    priorities:priorities.slice(0,3), code:focus?.code, title, strength, noStrength, reason, extend,
    note: first?.level && first.level !== 'vung' ? first.note.trim() : '',
    student: 'Em hãy ' + action + '. ' + (gap
      ? 'Sau đó, em so sánh hai bài làm để tìm bước cần sửa.'
      : extend ? 'Sau đó, em thử thay một dữ kiện và giải thích kết quả thay đổi thế nào.' : 'Sau đó, em thử tự giải một câu tương tự.'),
    parent: gap ? 'Mời con đặt hai bài làm cạnh nhau và hỏi “Lần này con đã làm khác ở bước nào?”'
      : 'Khi con học phần ' + topic + ', hãy hỏi “Con đã kiểm tra kết quả bằng cách nào?” và để con tự giải thích.',
    teacher: 'Với phần ' + topic + ', thầy cô có thể ' + (gap
      ? 'cùng con so sánh cách giải ở hai lần làm, sau đó cho con thử lại một câu cùng dạng.'
      : extend ? 'thay đổi một giả thiết và yêu cầu con giải thích cách chọn phương pháp.'
        : 'làm mẫu một bước, sau đó để con tự giải thích và hoàn thành các bước còn lại.'),
  };
};
