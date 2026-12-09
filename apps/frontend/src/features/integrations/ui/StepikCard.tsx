'use client';

import { Badge, Button } from '@/shared/ui';
import type { IntegrationState } from '@/entities/integration';
import { formatDateTime } from '../model/format';
import {
  ConnectedAccount,
  INTEGRATION_HINT,
  INTEGRATION_ICON,
  StepikIcon,
} from './common';

interface StepikCardProps {
  state: IntegrationState | null;
  pending: string | null;
  onConnect: () => Promise<boolean>;
  onSync: () => Promise<boolean>;
  onDisconnect: () => Promise<boolean>;
}

/**
 * Stepik — подключение своего аккаунта: после подтверждения доступа SkillMap
 * видит пройденные курсы пользователя, а не введённые вручную id.
 */
export function StepikCard({
  state,
  pending,
  onConnect,
  onSync,
  onDisconnect,
}: StepikCardProps) {
  const connected = state?.connected ?? false;
  const configured = state?.configured ?? false;
  const busy =
    pending === 'stepik' ||
    pending === 'stepik:sync' ||
    pending === 'stepik:disconnect';

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className={`${INTEGRATION_ICON} bg-success-soft`}>
          <StepikIcon />
        </div>
        <Badge variant={connected ? 'success' : 'neutral'}>
          {connected ? 'Подключён' : 'Не подключён'}
        </Badge>
      </div>

      <h2 className="mt-4 text-base font-semibold text-text">Stepik</h2>

      {connected && state ? (
        <>
          <ConnectedAccount
            login={state.account}
            name={state.displayName}
            avatarUrl={state.avatarUrl}
          />
          <p className="mt-3 flex-1 text-sm leading-relaxed text-secondary">
            Найдено курсов: {state.lastRun?.scannedItems ?? 0}
            <br />
            Синхронизация: {formatDateTime(state.lastSyncedAt)}
          </p>
          <Button
            variant="secondary"
            className="mt-5 w-full"
            isLoading={pending === 'stepik:sync'}
            disabled={busy}
            onClick={() => void onSync()}
          >
            ↻ Обновить данные
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onDisconnect()}
            className="mt-3 text-left text-sm font-medium text-secondary transition-colors hover:text-danger disabled:cursor-not-allowed disabled:opacity-60"
          >
            Отключить Stepik
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-secondary">
            Войдите в аккаунт Stepik — импортируем пройденные курсы и сопоставим
            их с навыками вашей цели.
          </p>
          <Button
            variant="primary"
            className="mt-5 w-full"
            isLoading={pending === 'stepik'}
            disabled={busy || !configured}
            onClick={() => void onConnect()}
          >
            Подключить аккаунт Stepik
          </Button>
          <p className={INTEGRATION_HINT}>
            {configured
              ? 'Откроется страница Stepik для подтверждения доступа. Пароль не запрашивается.'
              : 'Интеграция временно недоступна: не настроены ключи приложения.'}
          </p>
        </>
      )}
    </section>
  );
}
