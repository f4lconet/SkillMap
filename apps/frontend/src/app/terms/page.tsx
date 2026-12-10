import type { Metadata } from 'next';
import { TermsPage } from '@/widgets/legal';

export const metadata: Metadata = {
  title: 'Условия использования — SkillMap',
  description:
    'Правила использования учебного сервиса SkillMap: аккаунт, допустимое поведение, контент и ограничение ответственности.',
};

export default function TermsRoute() {
  return <TermsPage />;
}
