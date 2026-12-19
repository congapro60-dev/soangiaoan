import { namedLessons } from './lessonProgress.js';
import type { LoHistoryRow } from './loHistory';
import { LO_PERIODS } from './loClassScores';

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
  34764: ['hoạt động thực hành Toán học', 'ghi rõ dữ liệu đã dùng và thử đối chiếu kết quả với tình huống thực tế'],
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

// Mỗi quý chỉ so sánh cùng tiêu chí. Mức cao nhất năm giữ riêng.
export const learningSteps = (history?: readonly LoHistoryRow[]) => {
  const rows = (history ?? []).flatMap(row => {
    const detail = teaching[row.loCode.slice(-5)];
    if (!detail) return [];
    const quarters = [0,2,4,6].map(start => {
      const marks = LO_PERIODS.slice(start,start+2).map(k => row.periods[k])
        .filter((n): n is Exclude<typeof n, 'N' | undefined> => typeof n === 'number' && n >= 0 && n <= 4);
      return marks.length ? Math.max(...marks) : null;
    });
    return [{detail, quarters, lessons:namedLessons(row)}];
  });
  const latest = [3,2,1,0].find(i => rows.some(r => r.quarters[i] !== null));
  if (latest === undefined) return null;
  const current = rows.filter(r => r.quarters[latest] !== null).sort((a,b) => a.quarters[latest]! - b.quarters[latest]!);
  const [topic, action] = current[0].detail;
  const best = current[current.length-1];
  const now = current[0].quarters[latest]!;
  const previous = current[0].quarters[latest-1];
  const progress = previous == null ? 'Cần thêm bài cùng nội dung ở quý liền trước để so sánh.'
    : 'So với quý trước, mức tốt nhất ở nội dung này ' + (now > previous ? 'đã tăng.' : now < previous ? 'thấp hơn. Hãy đối chiếu yêu cầu của hai bài trước khi kết luận.' : 'không thay đổi.');
  const lesson = current[0].lessons;
  const strength = best.quarters[latest]! >= 2.6 ? 'Con đã đạt mức thành thạo trở lên ở phần ' + best.detail[0] + '.' : '';
  return {
    title: 'Q' + (latest + 1) + ' · ' + (now >= 2.6 ? 'Luyện nâng cao' : 'Củng cố') + ' về ' + topic,
    strength, progress, quarters:current[0].quarters,
    student: 'Em hãy ' + action + '. ' + (lesson ? 'Ôn lại ' + lesson + ' trong SGK rồi thử một câu tương tự.' : 'Thử lại với một ví dụ mới.'),
    parent: 'Khi con học phần ' + topic + ', hãy hỏi “Con đã kiểm tra cách làm của mình thế nào?”. Để con tự giải thích và ghi lại bước cần thầy cô hỗ trợ.',
    teacher: 'Giáo viên có thể giao một bài ' + (now >= 2.6 ? 'thay đổi giả thiết' : 'cùng dạng') + ' về ' + topic + ', sau đó đối chiếu cách lập luận của con với bài đã chữa.',
  };
};
