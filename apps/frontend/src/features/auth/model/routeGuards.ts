import type { User } from '@/entities/user';
import { ROUTES } from '@/shared/config';
import { authApi } from '../api/authApi';

/** Минимальный контракт роутера Next.js, который нужен гардам. */
export interface RouteNavigator {
  replace: (href: string) => void;
}

/**
 * Гостя уводим на страницу входа и сбрасываем протухшую сессию:
 * иначе гард страницы входа увидит токен и вернёт пользователя назад —
 * получится цикл редиректов.
 */
export function redirectToAuth(router: RouteNavigator): void {
  authApi.clearSession();
  router.replace(ROUTES.auth);
}

/**
 * Куда вести пользователя после входа, регистрации и онбординга:
 * есть цель и онбординг пройден → карта, иначе → онбординг или каталог.
 */
export function landingPathFor(user: User | null): string {
  if (!user?.targetProfession) return ROUTES.catalog;
  return user.onboardingCompleted ? ROUTES.map : ROUTES.onboarding;
}
