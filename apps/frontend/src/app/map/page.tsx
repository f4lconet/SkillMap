import { SkillMapPage } from '@/widgets/skill-map/SkillMapPage';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Карта навыков — SkillMap',
  description: 'Интерактивная карта навыков с зависимостями и прогрессом.',
};

export default function MapRoute() {
  return (
    <RouteGuard>
      <SkillMapPage />
    </RouteGuard>
  );
}
