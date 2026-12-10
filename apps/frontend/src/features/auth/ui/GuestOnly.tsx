'use client';

import type { ReactNode } from 'react';
import { useGuestOnly } from '../model/useRouteGuard';

/** Страница входа доступна только гостю: авторизованного уводит в профиль. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const guest = useGuestOnly();

  if (!guest) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page text-secondary">
        Загрузка…
      </div>
    );
  }

  return <>{children}</>;
}
