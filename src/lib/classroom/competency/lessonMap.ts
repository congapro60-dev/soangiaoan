import { yccdForGrade, type YccdItem } from '../../curriculum/yccdToan.js';
import { competencyById, competenciesByGrade, type CompetencyGrade } from './framework.js';

/** Bản đồ versioned giữa YCCĐ/SGK Kết nối và khoá năng lực dùng trong app. */
export const SGK_KNTT_COMPETENCY_MAP_VERSION = 'kntt-toan-2018-v1';

export interface LessonCompetencyMap {
  grade: CompetencyGrade;
  lesson: string;
  yccdIds: string[];
  competencyIds: string[];
  source: 'moet-yccd-sgk-kntt';
  version: string;
}

/**
 * Topic trong YCCĐ chi tiết hơn topic hồ sơ. Alias này là dữ liệu biên soạn, không phải AI suy đoán.
 * Mỗi alias trỏ vào đúng khoá ổn định đã dùng trong Firestore.
 */
const TOPIC_TO_COMPETENCY: Partial<Record<CompetencyGrade, Record<string, string[]>>> = {
  10: {
    'Mệnh đề': ['g10-tap-hop-va-menh-de'],
    'Tập hợp và các phép toán trên tập hợp': ['g10-phep-toan-tren-tap-hop'],
    'Bất phương trình, hệ bất phương trình bậc nhất hai ẩn': ['g10-bpt-bac-nhat-hai-an'],
    'Hàm số và đồ thị': ['g10-ham-so-va-do-thi'],
    'Hàm số bậc hai': ['g10-ham-so-bac-hai'],
    'Dấu của tam thức bậc hai. Bất phương trình bậc hai một ẩn': ['g10-dau-tam-thuc-bpt-bac-hai'],
    'Phương trình quy về phương trình bậc hai': ['g10-dau-tam-thuc-bpt-bac-hai'],
    'Quy tắc đếm, hoán vị, chỉnh hợp, tổ hợp': ['g10-quy-tac-dem-to-hop'],
    'Nhị thức Newton': ['g10-nhi-thuc-newton'],
    'Giá trị lượng giác của một góc từ 0° đến 180°': ['g10-gia-tri-luong-giac-0-180'],
    'Hệ thức lượng trong tam giác': ['g10-he-thuc-luong-tam-giac'],
    'Vectơ: khái niệm mở đầu': ['g10-vecto-va-phep-toan'],
    'Tổng và hiệu của hai vectơ': ['g10-vecto-va-phep-toan'],
    'Tích của một vectơ với một số': ['g10-vecto-va-phep-toan'],
    'Tích vô hướng của hai vectơ': ['g10-vecto-va-phep-toan'],
    'Vectơ và ứng dụng': ['g10-vecto-va-phep-toan'],
    'Vectơ trong mặt phẳng toạ độ': ['g10-vecto-mat-phang-toa-do'],
    'Vị trí tương đối, góc và khoảng cách': ['g10-pt-duong-thang'],
    'Phương trình đường thẳng': ['g10-pt-duong-thang'],
    'Đường tròn trong mặt phẳng toạ độ': ['g10-pt-duong-tron'],
    'Ba đường conic': ['g10-ba-duong-conic'],
    'Số gần đúng và sai số': ['g10-so-gan-dung-sai-so'],
    'Số đặc trưng đo xu thế trung tâm': ['g10-so-gan-dung-sai-so'],
    'Số đặc trưng đo mức độ phân tán': ['g10-so-gan-dung-sai-so'],
    'Mô tả và biểu diễn dữ liệu': ['g10-so-gan-dung-sai-so'],
    'Biến cố và định nghĩa cổ điển của xác suất': ['g10-xac-suat-co-dien'],
    'Tính xác suất theo định nghĩa cổ điển': ['g10-xac-suat-co-dien'],
  },
  11: {
    'Giá trị lượng giác của góc lượng giác': ['g11-ham-va-pt-luong-giac'],
    'Công thức lượng giác': ['g11-ham-va-pt-luong-giac'],
    'Giá trị lượng giác và biến đổi lượng giác: vận dụng': ['g11-ham-va-pt-luong-giac'],
    'Hàm số lượng giác': ['g11-ham-va-pt-luong-giac'],
    'Phương trình lượng giác cơ bản': ['g11-ham-va-pt-luong-giac'],
    'Dãy số': ['g11-day-so-cap-so'],
    'Cấp số cộng': ['g11-day-so-cap-so'],
    'Cấp số nhân': ['g11-day-so-cap-so'],
    'Giới hạn của dãy số': ['g11-gioi-han'],
    'Giới hạn của hàm số': ['g11-gioi-han'],
    'Hàm số liên tục': ['g11-gioi-han'],
    'Luỹ thừa': ['g11-ham-mu-va-logarit'],
    'Lôgarit': ['g11-ham-mu-va-logarit'],
    'Hàm số mũ và hàm số lôgarit': ['g11-ham-mu-va-logarit'],
    'Phương trình, bất phương trình mũ và lôgarit': ['g11-ham-mu-va-logarit'],
    'Đạo hàm': ['g11-dao-ham'],
    'Đạo hàm cấp hai': ['g11-dao-ham'],
    'Đường thẳng và mặt phẳng trong không gian': ['g11-duong-thang-mat-phang-kg'],
    'Hai đường thẳng song song': ['g11-quan-he-song-song'],
    'Đường thẳng và mặt phẳng song song': ['g11-quan-he-song-song'],
    'Hai mặt phẳng song song': ['g11-quan-he-song-song'],
    'Phép chiếu song song': ['g11-quan-he-song-song'],
    'Hai đường thẳng vuông góc': ['g11-quan-he-vuong-goc'],
    'Đường thẳng vuông góc với mặt phẳng': ['g11-quan-he-vuong-goc'],
    'Phép chiếu vuông góc. Góc giữa đường thẳng và mặt phẳng': ['g11-quan-he-vuong-goc'],
    'Hai mặt phẳng vuông góc. Góc nhị diện': ['g11-quan-he-vuong-goc'],
    'Khoảng cách': ['g11-quan-he-vuong-goc'],
    'Thể tích': ['g11-quan-he-vuong-goc'],
    'Số đặc trưng của mẫu số liệu ghép nhóm': ['g11-phan-tich-du-lieu'],
    'Biến cố hợp, biến cố giao, biến cố độc lập': ['g11-xac-suat-co-dien-quy-tac'],
    'Công thức cộng và công thức nhân xác suất': ['g11-xac-suat-co-dien-quy-tac'],
  },
  12: {
    'Tính đơn điệu và cực trị của hàm số': ['g12-khao-sat-ham-so'],
    'Giá trị lớn nhất, giá trị nhỏ nhất của hàm số': ['g12-khao-sat-ham-so'],
    'Đường tiệm cận của đồ thị hàm số': ['g12-khao-sat-ham-so'],
    'Khảo sát sự biến thiên và vẽ đồ thị hàm số': ['g12-khao-sat-ham-so'],
    'Ứng dụng đạo hàm giải quyết vấn đề thực tiễn': ['g12-khao-sat-ham-so'],
    'Nguyên hàm': ['g12-nguyen-ham-tich-phan'],
    'Tích phân': ['g12-nguyen-ham-tich-phan'],
    'Ứng dụng hình học của tích phân': ['g12-ung-dung-tich-phan'],
    'Vectơ trong không gian': ['g12-toa-do-khong-gian'],
    'Hệ trục toạ độ trong không gian': ['g12-toa-do-khong-gian'],
    'Biểu thức toạ độ của các phép toán vectơ': ['g12-toa-do-khong-gian'],
    'Phương trình mặt phẳng': ['g12-pt-mat-phang'],
    'Phương trình đường thẳng trong không gian': ['g12-pt-duong-thang'],
    'Phương trình mặt cầu': ['g12-pt-mat-cau'],
    'Số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm': ['g12-phan-tich-du-lieu'],
    'Xác suất có điều kiện': ['g12-xac-suat-dieu-kien-bayes'],
    'Công thức xác suất toàn phần và công thức Bayes': ['g12-xac-suat-dieu-kien-bayes'],
  },
};

const validIds = (grade: CompetencyGrade, ids: readonly string[]): string[] => {
  const allowed = new Set(competenciesByGrade(grade).map(item => item.id));
  return [...new Set(ids)].filter(id => allowed.has(id));
};

export const mapYccdToCompetencies = (grade: CompetencyGrade, item: YccdItem): string[] =>
  validIds(grade, TOPIC_TO_COMPETENCY[grade]?.[item.topic] ?? []);

export const lessonCompetencyMap = (grade: CompetencyGrade): LessonCompetencyMap[] => {
  const byLesson = new Map<string, { yccdIds: string[]; competencyIds: string[] }>();
  for (const item of yccdForGrade(grade)) {
    const ids = mapYccdToCompetencies(grade, item);
    if (ids.length === 0) continue;
    const row = byLesson.get(item.sgk) ?? { yccdIds: [], competencyIds: [] };
    row.yccdIds.push(item.id);
    row.competencyIds.push(...ids);
    byLesson.set(item.sgk, row);
  }
  return [...byLesson.entries()].map(([lesson, row]) => ({
    grade,
    lesson,
    yccdIds: [...new Set(row.yccdIds)],
    competencyIds: validIds(grade, row.competencyIds),
    source: 'moet-yccd-sgk-kntt',
    version: SGK_KNTT_COMPETENCY_MAP_VERSION,
  }));
};

export const competencyIdsForLesson = (grade: CompetencyGrade, lesson: string): string[] =>
  lessonCompetencyMap(grade).find(item => item.lesson === lesson)?.competencyIds ?? [];

/** Tìm bài SGK theo nhãn chắc chắn, không tự đoán khi chỉ có tên mơ hồ. */
export const matchLessonByLabel = (grade: CompetencyGrade, value: string): LessonCompetencyMap | null => {
  const text = value.trim().toLocaleLowerCase('vi-VN');
  if (!text) return null;
  const labels = [...text.matchAll(/bài\s*(\d+)(?:\s*[-–]\s*(\d+))?/gi)];
  if (labels.length > 1) return null;
  const map = lessonCompetencyMap(grade);
  if (labels.length === 1) {
    const literal = labels[0][0].replace(/\s+/g, ' ').replace('-', '–');
    const exact = map.find(item => item.lesson.toLocaleLowerCase('vi-VN') === literal);
    if (exact) return exact;
  }
  const matches = map.filter(item => {
    if (!labels.length) return text === item.lesson.toLocaleLowerCase('vi-VN');
    const [, start, end] = labels[0];
    const range = item.lesson.match(/^Bài\s*(\d+)(?:\s*[-–]\s*(\d+))?$/i);
    return range && Number(start) >= Number(range[1]) && Number(end || start) <= Number(range[2] || range[1]);
  });
  return matches.length === 1 ? matches[0] : null;
};

export const matchLessonByTitle = matchLessonByLabel;

export const competencyTopicsForLesson = (grade: CompetencyGrade, lesson: string): string[] => {
  const ids = new Set(competencyIdsForLesson(grade, lesson));
  return [...ids].map(id => competencyById(id)?.topic).filter((topic): topic is string => Boolean(topic));
};
