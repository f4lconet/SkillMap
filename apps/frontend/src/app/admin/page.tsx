import { AdminOverviewPage } from '@/widgets/admin-overview';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Обзор редакторской — SkillMap',
  description:
    'Состояние карты, качество материалов и всё, что важно перед публикацией.',
};

export default function AdminOverviewRoute() {
  return (
    <RouteGuard role="editor">
      <AdminOverviewPage />
    </RouteGuard>
  );
}
