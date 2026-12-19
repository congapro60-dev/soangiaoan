import { yccdForGrade } from '../curriculum/yccdToan.js';
import { mapYccdToCompetencies } from '../classroom/competency/lessonMap.js';
import type { CompetencyGrade } from '../classroom/competency/framework.js';
import type { LoPeriodKey } from './loClassScores.js';

export interface MathLo {
  fpCode: string;
  psCode: string;
  loCode: string;
  description: string;
  periods: LoPeriodKey[];
  yccdIds: string[];
  lessons: string[];
  competencyIds: string[];
}

// SSM Discover · VN Toán 2026–2027, đọc 24 biểu mẫu ngày 18/12/2026.
// Mã và lịch xuất hiện lấy từ SSM. Các số sau tên là chỉ mục YCCĐ Toán Kết nối.
// Một YCCĐ có thể thuộc nhiều LO. Khi đó phải xác nhận đúng nội dung từng câu.
const lo = (grade: CompetencyGrade, fpCode: string, psCode: string, loCode: string, description: string,
  periods: LoPeriodKey[], indices: number[], lessons?: string[]): MathLo => {
  const yccdIds = indices.map(n => 'T' + grade + '.' + String(n).padStart(2, '0'));
  const items = yccdForGrade(grade).filter(item => yccdIds.includes(item.id));
  return { fpCode, psCode, loCode, description, periods, yccdIds,
    lessons: lessons ?? [...new Set(items.map(item => item.sgk))],
    competencyIds: [...new Set(items.flatMap(item => mapYccdToCompetencies(grade, item)))],
  };
};

const catalog: Record<CompetencyGrade, MathLo[]> = {
  10: [
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20108", "LO_DIS_TO_34344", "Học sinh có thể hiểu về mệnh đề trong Toán học", ["F1", "IA1"], [1, 2]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20108", "LO_DIS_TO_34345", "Học sinh có thể hiểu khái quát về tập hợp, các phép toán trên tập hợp", ["F1", "IA1"], [3, 4, 5]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20109", "LO_DIS_TO_34346", "Học sinh có thể giải được bất phương trình - hệ bất phương trình bậc nhất hai ẩn và các bài toán ứng dụng", ["F1", "IA1", "SE1"], [6, 7, 8]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20110", "LO_DIS_TO_34347", "Học sinh có thể hiểu và mở rộng thêm kiến thức về hàm số và đồ thị", ["F3", "IA2", "SE2"], [9, 10, 11, 12]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20110", "LO_DIS_TO_34348", "Học sinh có thể hiểu về hàm số bậc hai, đồ thị của hàm số bậc hai và ứng dụng", ["F3", "IA2", "SE2"], [13, 14, 15, 16, 17]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20110", "LO_DIS_TO_34349", "Học sinh có thể giải được bất phương trình bậc hai một ẩn và một số phương trình quy về phương trình bậc hai", ["IA2", "SE2"], [18, 19, 20, 21]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20111", "LO_DIS_TO_34350", "Học sinh có thể biết và vận dụng được các quy tắc đếm, hoán vị, tổ hợp, chỉnh hợp trong các bài toán cụ thể", ["F4", "SE2"], [22, 23, 24, 25]),
    lo(10, "FP_DIS_TO_8601", "PS_DIS_TO_20111", "LO_DIS_TO_34351", "Học sinh có thể biết khái quát về Nhị thức Newton và vận dụng để giải các bài toán ở mức độ cơ bản", ["SE2"], [26]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20112", "LO_DIS_TO_34352", "Học sinh có thể xác định được giá trị lượng giác của các góc từ 0 đến 180 độ và các công thức liên quan", ["F1", "IA1", "SE1"], [27, 28, 29]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20112", "LO_DIS_TO_34353", "Học sinh có thể nhớ được hệ thức lượng trong tam giác và giải thành thạo các bài toán liên quan", ["F1", "IA1", "SE1"], [30, 31]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20113", "LO_DIS_TO_34354", "Học sinh có thể hiểu khái quát các khái niệm liên quan đến vectơ", ["IA1", "SE1"], [32, 33]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20113", "LO_DIS_TO_34355", "Học sinh nắm được cách thực hiện các phép toán vectơ: tổng, hiệu của hai vectơ, tích của một số với một vectơ", ["F2", "SE1"], [34, 35, 37, 38], ["Bài 8", "Bài 9"]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20113", "LO_DIS_TO_34356", "Học sinh có thể nắm được cách biểu diễn vectơ trên mặt phẳng tọa độ và giải được các bài toán liên quan", ["F2", "SE1"], [39, 40, 41, 42, 43, 37, 38], ["Bài 10", "Bài 11"]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20113", "LO_DIS_TO_34357", "Học sinh có thể hiểu về góc giữa hai vectơ và vận dụng công thức tích vô hướng của hai vectơ để giải toán.", ["F2", "SE1"], [36, 37, 38, 43], ["Bài 11"]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20114", "LO_DIS_TO_34358", "Học sinh có thể hiểu và biết cách viết phương trình đường thẳng; xác định vị trí tương đối của hai đường thẳng; tính được góc và khoảng cách giữa hai đường thẳng", ["F3", "IA2", "SE2"], [44, 45, 46, 47, 48, 49, 50]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20114", "LO_DIS_TO_34359", "Học sinh có thể hiểu và biết cách viết phương trình đường tròn trong mặt phẳng toạ độ", ["IA2", "F4", "SE2"], [51, 52, 53]),
    lo(10, "FP_DIS_TO_8602", "PS_DIS_TO_20114", "LO_DIS_TO_34360", "Học sinh có thể hiểu mức độ cơ bản về ba đường conic trong mặt phẳng toạ độ và ứng dụng", ["IA2", "SE2"], [54, 55, 56]),
    lo(10, "FP_DIS_TO_8603", "PS_DIS_TO_20115", "LO_DIS_TO_34361", "Học sinh có thể hiểu khái quát về số gần đúng và sai số; hiểu và xác định được các số đặc trưng đo xu thế trung tâm và các số đặc trưng đo mức độ phân tán của mẫu số liệu không ghép nhóm", ["F2", "SE1"], [57, 58, 59, 60, 61, 63, 64, 65, 66, 67, 68, 69]),
    lo(10, "FP_DIS_TO_8603", "PS_DIS_TO_20116", "LO_DIS_TO_34362", "Học sinh có thể biết được khái niệm biến cố và định nghĩa cổ điển của xác suất, từ đó tính được xác suất theo định nghĩa cổ điển", ["F4", "SE2"], [70, 71, 72, 73, 74, 75]),
  ],
  11: [
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20478", "LO_DIS_TO_34745", "Học sinh có thể hiểu và tính được giá trị lượng giác của góc lượng giác; vận dụng được các công thức lượng giác; hiểu và diễn giải được về các hàm số lượng giác", ["F1", "IA1", "SE1"], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], ["Bài 1", "Bài 2", "Bài 3"]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20478", "LO_DIS_TO_34746", "Học sinh có thể hiểu và giải được các phương trình lượng giác cơ bản", ["F1", "IA1", "SE1"], [14, 15, 16, 17]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20479", "LO_DIS_TO_34747", "Học sinh có thể hiểu và vận dụng được các kiến thức về dãy số.", ["F1", "IA1", "SE1", "IA2", "SE2"], [18, 19, 20]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20479", "LO_DIS_TO_34748", "Học sinh có thể hiểu và vận dụng được các kiến thức về cấp số cộng và cấp số nhân", ["F1", "IA1", "SE1", "IA2", "SE2"], [21, 22, 23, 24, 25, 26, 27, 28]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20480", "LO_DIS_TO_34749", "Học sinh có thể hiểu và tính được giới hạn của dãy số, từ đó tính được giới hạn của hàm số", ["F2", "SE1"], [29, 30, 31, 32, 33, 34, 35, 36, 37]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20480", "LO_DIS_TO_34750", "Học sinh có thể hiểu và xác định được tính liên tục của hàm số", ["F2", "SE1"], [38, 39, 40]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20481", "LO_DIS_TO_34751", "Học sinh có thể hiểu về lũy thừa với số mũ thực", ["SE1", "F3", "IA2", "SE2"], [41, 42, 43, 44, 45]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20481", "LO_DIS_TO_34752", "Học sinh có thể hiểu về logarit", ["SE1", "F3", "IA2", "SE2"], [46, 47, 48, 49, 50]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20481", "LO_DIS_TO_34753", "Học sinh có thể hiểu và diễn giải được về hàm số mũ và hàm số logarit", ["F3", "IA2", "SE2"], [51, 52, 53, 54]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20481", "LO_DIS_TO_34754", "Học sinh có thể hiểu và giải được các phương trình, bất phương trình mũ và lôgarit", ["F3", "IA2", "SE2"], [55, 56]),
    lo(11, "FP_DIS_TO_8774", "PS_DIS_TO_20482", "LO_DIS_TO_34755", "Học sinh có thể hiểu và diễn giải được về định nghĩa và ý nghĩa của đạo hàm; ghi nhớ và giải được các bài toán liên đến các quy tắc tính đạo hàm và đạo hàm cấp hai", ["F4", "SE2"], [57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67]),
    lo(11, "FP_DIS_TO_8775", "PS_DIS_TO_20483", "LO_DIS_TO_34756", "Học sinh có thể hiểu và diễn giải được các kiến thức về đường thẳng và mặt phẳng trong không gian; từ đó giải được các bài toán về hai đường thẳng song song; đường thẳng và mặt phẳng song song", ["F1", "IA1", "SE1"], [68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80]),
    lo(11, "FP_DIS_TO_8775", "PS_DIS_TO_20483", "LO_DIS_TO_34757", "Học sinh có thể hiểu và giải được các bài toán về hai mặt phẳng song song và phép chiếu song song", ["F2", "SE1"], [81, 82, 83, 84, 85, 86, 87, 88, 89, 90]),
    lo(11, "FP_DIS_TO_8775", "PS_DIS_TO_20484", "LO_DIS_TO_34758", "Học sinh có thể hiểu và giải được các bài toán về mối quan hệ vuông góc trong không gian: hai đường thẳng vuông góc; đường thẳng vuông góc với mặt phẳng, phép chiếu vuông góc, xác định và tính được góc giữa đường thẳng và mặt phẳng, chứng minh hai mặt phẳng vuông góc", ["F3", "IA2", "SE2"], [91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111]),
    lo(11, "FP_DIS_TO_8775", "PS_DIS_TO_20484", "LO_DIS_TO_34759", "Học sinh có thể hiểu, xác định, tính được khoảng cách và thể tích của các hình trong không gian", ["F4", "SE2"], [112, 113, 114, 115, 116, 117, 118, 119]),
    lo(11, "FP_DIS_TO_8776", "PS_DIS_TO_20485", "LO_DIS_TO_34760", "Học sinh có thể hiểu, nhận biết được mẫu số liệu ghép nhóm và tính được các số đặc trưng đo xu thế trung tâm của mẫu số liệu ghép nhóm", ["F2", "SE1"], [120, 121, 122, 123]),
    lo(11, "FP_DIS_TO_8776", "PS_DIS_TO_20486", "LO_DIS_TO_34761", "Học sinh có thể hiểu, nhận biết và giải thích được biến cố hợp, biến cố giao, biến cố độc lập", ["F3", "IA2", "F4", "SE2"], [124]),
    lo(11, "FP_DIS_TO_8776", "PS_DIS_TO_20486", "LO_DIS_TO_34762", "Học sinh có thể hiểu, ghi nhớ và giải được các bài toán ứng dụng công thức cộng xác suất", ["F3", "IA2", "F4", "SE2"], [125], ["Bài 29"]),
    lo(11, "FP_DIS_TO_8776", "PS_DIS_TO_20486", "LO_DIS_TO_34763", "Học sinh có thể hiểu, ghi nhớ và giải được các bài toán ứng dụng công thức nhân xác suất cho hai biến cố độc lập", ["F4", "SE2"], [126], ["Bài 30"]),
    lo(11, "FP_DIS_TO_8777", "PS_DIS_TO_20487", "LO_DIS_TO_34764", "Hoạt động thực hành và trải nghiệm", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [], ["Hoạt động thực hành và trải nghiệm"]),
  ],
  12: [
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20127", "LO_DIS_TO_34383", "Học sinh hiểu được sự đồng biến, nghịch biến của hàm số và ứng dụng", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [1, 2, 3, 10], ["Bài 1", "Bài 5"]),
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20127", "LO_DIS_TO_34384", "Học sinh hiểu được cực trị hàm số và ứng dụng", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [3, 10], ["Bài 1", "Bài 5"]),
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20127", "LO_DIS_TO_34385", "Học sinh hiểu được giá trị lớn nhất, nhỏ nhất của hàm số và ứng dụng", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [4, 5, 10], ["Bài 2", "Bài 5"]),
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20127", "LO_DIS_TO_34386", "Học sinh có thể xác định được các đường tiệm cận của đồ thị hàm số", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4"], [6]),
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20127", "LO_DIS_TO_34387", "Học sinh có thể khảo sát sự biến thiên, vẽ đồ thị hàm số và ứng dụng", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [7, 8, 9, 10]),
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20128", "LO_DIS_TO_34388", "Học sinh có thể hiểu và tính được nguyên hàm, tích phân", ["SE1", "F3", "IA2", "F4", "SE2"], [11, 12, 13, 14, 15, 16]),
    lo(12, "FP_DIS_TO_8607", "PS_DIS_TO_20128", "LO_DIS_TO_34389", "Học sinh có thể ứng dụng tích phân để tính diện tích, thể tích và một số bài toán liên quan", ["SE1", "F3", "IA2", "F4", "SE2"], [17, 18]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20129", "LO_DIS_TO_34390", "Học sinh nhận biết được vectơ trong không gian và thực hiện được các phép toán vectơ trong không gian", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [19]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20129", "LO_DIS_TO_34391", "Học sinh nhận biết hệ trục tọa độ trong không gian, tìm được tọa độ của điểm, của vectơ trong không gian", ["F1", "IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [20]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20129", "LO_DIS_TO_34392", "Học sinh nhận biết được biểu thức tọa độ của phép toán các vectơ trong không gian, thực hiện các phép toán vectơ theo tọa độ và tính các yếu tố liên quan", ["IA1", "F2", "SE1", "F3", "IA2", "F4", "SE2"], [21, 22, 23]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20130", "LO_DIS_TO_34393", "Học sinh nhận biết và viết được phương trình mặt phẳng, từ đó tính toán các yếu tố liên quan đến khoảng cách, vị trí tương đối,..", ["F3", "IA2", "F4", "SE2"], [24, 25, 26, 27, 28]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20130", "LO_DIS_TO_34394", "Học sinh nhận biết được phương trình tham số và phương trình chính tắc của đường thẳng ; viết được phương trình đường thẳng trong một số trường hợp; xác định được vị trí tương đối giữa hai đường thẳng và vận dụng giải các bài toán thực tiễn;", ["F3", "IA2", "F4", "SE2"], [29, 30, 31, 33]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20130", "LO_DIS_TO_34395", "Học sinh tính được các bài toán về góc giữa hai đường thẳng, góc giữa hai mặt phẳng và góc giữa đường thẳng và mặt phẳng", ["F3", "IA2", "F4", "SE2"], [32]),
    lo(12, "FP_DIS_TO_8608", "PS_DIS_TO_20130", "LO_DIS_TO_34396", "Học sinh nhận biết phương trình mặt cầu, biết cách xác định tâm và bán kính của mặt cầu, lập được phương trình mặt cầu trong một số trường hợp cụ thể và vận dụng giải quyết các bài toán thực tiễn", ["F3", "IA2", "F4", "SE2"], [34, 35, 36, 37]),
    lo(12, "FP_DIS_TO_8609", "PS_DIS_TO_20131", "LO_DIS_TO_34397", "Học sinh tìm được khoảng biến thiên, khoảng tứ phân vị,  phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm, từ đó hiểu được ý nghĩa của chúng", ["F2", "SE1", "F3", "IA2", "F4", "SE2"], [38, 39, 40, 41]),
    lo(12, "FP_DIS_TO_8609", "PS_DIS_TO_20132", "LO_DIS_TO_34398", "Học sinh nhận biết và tính được xác suất có điều kiện", ["F3", "IA2", "F4", "SE2"], [42, 43]),
    lo(12, "FP_DIS_TO_8609", "PS_DIS_TO_20132", "LO_DIS_TO_34399", "Học sinh hiểu và vận dụng được công thức toàn phần và công thức Bayes trong các bài toán tính xác suất", ["F3", "IA2", "F4", "SE2"], [44, 45, 46]),
  ],
};

export const mathLos = (grade: CompetencyGrade): readonly MathLo[] => catalog[grade] ?? [];

// Nhãn SGK cũ có cả dạng “Bài 9–10” và “Bài 9. …”. So theo số nguyên.
export const lessonNumbers = (text: string): number[] =>
  [...text.matchAll(/bài\s*(\d+)(?:\s*[–-]\s*(\d+))?/gi)].flatMap(([, start, end]) => {
    const first = Number(start), last = Number(end ?? start);
    return first >= 1 && last >= first && last <= 33
      ? Array.from({ length: last - first + 1 }, (_, i) => first + i) : [-1];
  });

export const resolveMathLo = (grade: CompetencyGrade, link: {
  loCode?: string; yccdId?: string; competencyId?: string; sgkLesson?: string;
}): MathLo | undefined => {
  if (!link.loCode && !link.yccdId) return undefined;
  const matches = mathLos(grade).filter(item =>
    (!link.loCode || item.loCode === link.loCode)
    && (!link.yccdId || item.yccdIds.includes(link.yccdId)));
  if (matches.length !== 1) return undefined;
  const [item] = matches;
  if (link.competencyId && !item.competencyIds.includes(link.competencyId)
    && (item.competencyIds.length || link.competencyId !== item.loCode)) return undefined;
  if (link.sgkLesson && !item.lessons.includes(link.sgkLesson)) {
    const declared = lessonNumbers(link.sgkLesson);
    const allowed = item.lessons.flatMap(lessonNumbers);
    if (!declared.length || !declared.every(n => allowed.includes(n))) return undefined;
  }
  return item;
};
