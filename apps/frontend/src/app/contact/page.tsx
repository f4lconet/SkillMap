import type { Metadata } from 'next';
import { ContactPage } from '@/widgets/legal';

export const metadata: Metadata = {
  title: 'Связаться с нами — SkillMap',
  description:
    'Контакты учебного проекта SkillMap: вопросы по сервису и запросы по персональным данным.',
};

export default function ContactRoute() {
  return <ContactPage />;
}
