'use client';

import type { ReactNode } from 'react';
import type { UserRole } from '@/entities/user';
import { useRequireAuth } from '../model/useRouteGuard';

type Props = {
  /** Роль, которой доступен раздел (например, `editor` для админки). */
  role?: UserRole;
  children: ReactNode;
};

/**
 * Клиентский гард закрытых страниц: контент монтируется только после проверки —
 * иначе страница успевает мелькнуть до редиректа.
 */
export function RouteGuard({ role, children }: Props) {
  const access = useRequireAuth(role);

  if (access === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page text-secondary">
        Загрузка…
      </div>
    );
  }

  return <>{children}</>;
}
