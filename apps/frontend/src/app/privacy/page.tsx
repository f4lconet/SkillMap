import type { Metadata } from 'next';
import { PrivacyPolicyPage } from '@/widgets/legal';

export const metadata: Metadata = {
  title: 'Политика конфиденциальности — SkillMap',
  description:
    'Как SkillMap обрабатывает и защищает персональные данные в соответствии с 152-ФЗ. Данные хранятся на серверах в России.',
};

export default function PrivacyRoute() {
  return <PrivacyPolicyPage />;
}
