'use client';

import { Badge, Button } from '@/shared/ui';
import type { IntegrationState } from '@/entities/integration';
import { formatDateTime, pluralByCount } from '../model/format';
import {
  ConnectedAccount,
  GitHubIcon,
  INTEGRATION_HINT,
  INTEGRATION_ICON,
} from './common';

interface GithubCardProps {
  state: IntegrationState | null;
  pending: string | null;
  onConnect: () => Promise<boolean>;
  onSync: () => Promise<boolean>;
  onDisconnect: () => Promise<boolean>;
}

/**
 * GitHub — это подключение своего аккаунта: пользователь подтверждает доступ на
 * github.com, SkillMap хранит токен зашифрованным и читает репозитории от его имени.
 */
export function GithubCard({
  state,
  pending,
  onConnect,
  onSync,
  onDisconnect,
}: GithubCardProps) {
  const connected = state?.connected ?? false;
  const configured = state?.configured ?? false;
  const busy =
    pending === 'github' ||
    pending === 'github:sync' ||
    pending === 'github:disconnect';

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className={`${INTEGRATION_ICON} bg-page text-text`}>
          <GitHubIcon />
        </div>
        <Badge variant={connected ? 'success' : 'neutral'}>
          {connected ? 'Подключён' : 'Не подключён'}
        </Badge>
      </div>

      <h2 className="mt-4 text-base font-semibold text-text">GitHub</h2>

      {connected && state ? (
        <>
          <ConnectedAccount
            login={state.account}
            name={state.displayName}
            avatarUrl={state.avatarUrl}
          />
          <p className="mt-3 flex-1 text-sm leading-relaxed text-secondary">
            Проверено{' '}
            {pluralByCount(state.lastRun?.scannedItems ?? 0, [
              'репозиторий',
              'репозитория',
              'репозиториев',
            ])}
            <br />
            Синхронизация: {formatDateTime(state.lastSyncedAt)}
          </p>
          <Button
            variant="secondary"
            className="mt-5 w-full"
            isLoading={pending === 'github:sync'}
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
            Отключить GitHub
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-secondary">
            Войдите в свой аккаунт GitHub — покажем навыки из ваших репозиториев.
          </p>
          <Button
            variant="primary"
            className="mt-5 w-full"
            isLoading={pending === 'github'}
            disabled={busy || !configured}
            onClick={() => void onConnect()}
          >
            Подключить аккаунт GitHub
          </Button>
          <p className={INTEGRATION_HINT}>
            {configured
              ? 'Откроется страница GitHub для подтверждения доступа. Пароль не запрашивается.'
              : 'Интеграция временно недоступна: не настроены ключи приложения.'}
          </p>
        </>
      )}
    </section>
  );
}
