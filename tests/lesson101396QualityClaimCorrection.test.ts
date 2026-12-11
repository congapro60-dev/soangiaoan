import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';
it('không suy diễn đạt chuẩn xuất vườn từ độ lệch chuẩn',()=>{
 const s=getBanToanV4Contract('10-13-96').sourceContent!.examples[0].solution;
 expect(s.toLowerCase()).toContain('chưa đủ dữ kiện');
});

