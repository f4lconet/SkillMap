import type { Metadata } from 'next';
import { NotFoundPage } from '@/widgets/not-found';

export const metadata: Metadata = {
  title: 'Страница не найдена — SkillMap',
  description:
    'Такой страницы нет на карте SkillMap. Вернитесь на главную или выберите профессию в каталоге.',
};

export default function NotFoundRoute() {
  return <NotFoundPage />;
}
