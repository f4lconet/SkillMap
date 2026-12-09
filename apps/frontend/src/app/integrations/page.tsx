import { Suspense } from 'react';
import { IntegrationsPage } from '@/widgets/integrations';

export const metadata = {
  title: 'Интеграции — SkillMap',
  description:
    'Подключите аккаунты GitHub и Stepik, проверьте найденные навыки и дополните карту вручную.',
};

export default function IntegrationsRoute() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-page text-secondary">
          Загрузка…
        </div>
      }
    >
      <IntegrationsPage />
    </Suspense>
  );
}