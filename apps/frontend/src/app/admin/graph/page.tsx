import { GraphEditorPage } from '@/widgets/admin-graph';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Редактор графа — SkillMap',
  description: 'Управление навыками, зависимостями и структурой профессиональных карт.',
};

export default function AdminGraphRoute() {
  return (
    <RouteGuard role="editor">
      <GraphEditorPage />
    </RouteGuard>
  );
}
