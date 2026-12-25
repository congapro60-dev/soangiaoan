import type { GameSkillStatus } from '../../../lib/classroom/gameLessons';

export const GAME_SKILL_LABEL: Record<GameSkillStatus, { label: string; className: string }> = {
  alone: { label: 'Tự làm đúng', className: 'bg-emerald-50 text-emerald-700' },
  helped: { label: 'Đúng khi có gợi ý', className: 'bg-amber-50 text-amber-800' },
  not_yet: { label: 'Chưa làm được', className: 'bg-rose-50 text-rose-700' },
};

export const GameSkillChip = ({ name, status }: { name: string; status: GameSkillStatus }) => (
  <span className={`inline-block rounded-lg px-2 py-1 text-xs font-bold ${GAME_SKILL_LABEL[status].className}`}>{name}: {GAME_SKILL_LABEL[status].label.toLocaleLowerCase('vi')}</span>
);
