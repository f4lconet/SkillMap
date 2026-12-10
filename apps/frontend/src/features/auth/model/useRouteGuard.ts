'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UserRole } from '@/entities/user';
import { ROUTES } from '@/shared/config';
import { authApi } from '../api/authApi';
import { redirectToAuth } from './routeGuards';

export type RouteAccess = 'checking' | 'granted';

/**
 * Доступ к закрытой странице: гость уходит на `/auth`, авторизованный без
 * нужной роли — на `/profile`. Проверка идёт по кешу профиля (мгновенно),
 * серверные права всё равно проверяет API.
 */
export function useRequireAuth(role?: UserRole): RouteAccess {
  const router = useRouter();
  const [access, setAccess] = useState<RouteAccess>('checking');

  useEffect(() => {
    let cancelled = false;
    // Микротаск: не обновляем состояние синхронно в теле эффекта.
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const user = authApi.getCurrentUser();
      if (!authApi.getAccessToken() || !user) {
        redirectToAuth(router);
        return;
      }
      if (role && user.role !== role) {
        router.replace(ROUTES.profile);
        return;
      }
      setAccess('granted');
    });
    return () => {
      cancelled = true;
    };
  }, [role, router]);

  return access;
}

/** Страница входа только для гостей: авторизованного отправляем в профиль. */
export function useGuestOnly(): boolean {
  const router = useRouter();
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const user = authApi.getCurrentUser();
      if (authApi.getAccessToken() && user) {
        router.replace(ROUTES.profile);
        return;
      }
      // Профиль без токена — остаток прошлой сессии, показываем гостя.
      if (user) authApi.clearSession();
      setGuest(true);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return guest;
}
