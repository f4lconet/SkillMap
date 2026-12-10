import { TrajectoryPage } from '@/widgets/trajectory/TrajectoryPage';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Траектория обучения — SkillMap',
  description: 'Понедельный план обучения с учётом зависимостей и вашего темпа.',
};

export default function TrajectoryRoute() {
  return (
    <RouteGuard>
      <TrajectoryPage />
    </RouteGuard>
  );
}