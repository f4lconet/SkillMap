import { GapAnalysisPage } from '@/widgets/gap';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Gap Analysis — SkillMap',
  description:
    'Сравнение ваших навыков с требованиями профессии: пробелы, приоритеты и оценка времени.',
};

export default function GapRoute() {
  return (
    <RouteGuard>
      <GapAnalysisPage />
    </RouteGuard>
  );
}