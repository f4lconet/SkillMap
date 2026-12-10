import { ProfilePage } from '@/features/profile/ui/ProfilePage';
import { RouteGuard } from '@/features/auth';

export const metadata = {
  title: 'Профиль — SkillMap',
  description: 'Личные данные, учебная цель и настройки публичной карты.',
};

export default function ProfileRoute() {
  return (
    <RouteGuard>
      <ProfilePage />
    </RouteGuard>
  );
}
