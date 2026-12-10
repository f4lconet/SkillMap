import { ResourcesEditorPage } from '@/widgets/resources';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Ресурсы — SkillMap',
  description:
    'Управление учебными материалами, их связями с навыками и статусами публикации.',
};

export default function AdminResourcesRoute() {
  return (
    <RouteGuard role="editor">
      <ResourcesEditorPage />
    </RouteGuard>
  );
}
