import type { ReactNode } from 'react';

/** Общая обёртка иконки карточки интеграции. */
export const INTEGRATION_ICON =
  'flex h-11 w-11 items-center justify-center rounded-xl';

/** Подпись-пояснение под кнопкой карточки. */
export const INTEGRATION_HINT = 'mt-3 text-xs leading-relaxed text-secondary';

/** Аватар подключённого аккаунта: сервис отдаёт ссылку на свою картинку. */
export function AccountAvatar({
  src,
  name,
}: {
  src: string | null;
  name: string;
}) {
  if (!src) {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-page text-sm font-semibold uppercase text-secondary">
        {name.slice(0, 1)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- аватар приходит с домена сервиса
    <img
      src={src}
      alt=""
      width={40}
      height={40}
      loading="lazy"
      className="h-10 w-10 shrink-0 rounded-full border border-border object-cover"
    />
  );
}

/** Подключённый аккаунт: имя, логин и аватар из самого сервиса. */
export function ConnectedAccount({
  login,
  name,
  avatarUrl,
}: {
  login: string | null;
  name: string | null;
  avatarUrl: string | null;
}) {
  const title = name || login || 'Аккаунт подключён';
  return (
    <div className="mt-3 flex items-center gap-3">
      <AccountAvatar src={avatarUrl} name={title} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-text">{title}</p>
        {login && login !== title && (
          <p className="truncate text-xs text-secondary">@{login}</p>
        )}
      </div>
    </div>
  );
}

export function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.17 6.839 9.49.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.167 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
    </svg>
  );
}

export function StepikIcon(): ReactNode {
  return (
    <span className="text-sm font-bold text-success" aria-hidden>
      S
    </span>
  );
}
