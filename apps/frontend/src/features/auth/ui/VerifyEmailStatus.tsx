'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiClientError } from '@/shared/api';
import { Button } from '@/shared/ui';
import { authApi } from '../api/authApi';

interface VerifyEmailStatusProps {
  /** Токен из ссылки письма (`/verify-email?token=...`). */
  token: string | null;
}

type Status = 'missing' | 'checking' | 'success' | 'error';

function Spinner() {
  return (
    <span className="mx-auto block h-10 w-10 animate-spin rounded-full border-[3px] border-accent-soft border-t-accent" />
  );
}

function SuccessMark() {
  return (
    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function ErrorMark() {
  return (
    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M12 7v7M12 17.5v.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Подтверждение email по одноразовому токену из письма. */
export function VerifyEmailStatus({ token }: VerifyEmailStatusProps) {
  const router = useRouter();
  const started = useRef(false);
  const [status, setStatus] = useState<Status>(token ? 'checking' : 'missing');
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token || started.current) return;
    // Токен одноразовый, а StrictMode в разработке запускает эффект дважды:
    // второй запрос вернул бы 400 и затёр успешный результат.
    started.current = true;

    void authApi
      .verifyEmail(token)
      .then(async () => {
        setStatus('success');
        // Обновляем кеш профиля, чтобы флаг подтверждения сразу стал верным.
        // Без сессии запрос гарантированно вернёт 401 — не создаём лишний шум.
        if (!authApi.getAccessToken()) return;
        try {
          await authApi.me();
        } catch {
          /* не критично для результата подтверждения */
        }
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : 'Не удалось подтвердить email'
        );
        setStatus('error');
      });
  }, [token]);

  const onResend = async () => {
    setResending(true);
    setResendMessage(null);
    try {
      setResendMessage(await authApi.resendVerification());
    } catch (err) {
      const code = err instanceof ApiClientError ? err.status : 0;
      setResendMessage(
        code === 401 || code === 403
          ? 'Войдите в аккаунт, чтобы запросить новое письмо.'
          : err instanceof Error
            ? err.message
            : 'Не удалось отправить письмо'
      );
    } finally {
      setResending(false);
    }
  };

  if (status === 'missing') {
    return (
      <div>
        <h2 className="text-h3 text-text">Ссылка не подходит</h2>
        <p className="mt-2 text-body text-secondary">
          В ссылке нет кода подтверждения. Скопируйте адрес из письма целиком — или
          войдите в аккаунт и запросите новое письмо.
        </p>
        <Button variant="primary" className="mt-6 w-full" onClick={() => router.push('/auth')}>
          → Войти в SkillMap
        </Button>
      </div>
    );
  }

  if (status === 'checking') {
    return (
      <div className="py-2 text-center">
        <Spinner />
        <h2 className="mt-4 text-h3 text-text">Подтверждаем email…</h2>
        <p className="mt-2 text-body text-secondary">Это займёт пару секунд.</p>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="text-center">
        <SuccessMark />
        <h2 className="mt-4 text-h3 text-text">Email подтверждён</h2>
        <p className="mt-2 text-body text-secondary">
          Адрес почты привязан к аккаунту — можно возвращаться к карте навыков и плану.
        </p>
        <Button variant="primary" className="mt-6 w-full" onClick={() => router.push('/catalog')}>
          → Перейти к обучению
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center">
        <ErrorMark />
        <h2 className="mt-4 text-h3 text-text">Не удалось подтвердить email</h2>
        <p className="mt-2 text-body text-secondary">
          {error ?? 'Ссылка недействительна или устарела.'}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <Button variant="primary" isLoading={resending} onClick={onResend}>
          Отправить письмо повторно
        </Button>
        <Button variant="secondary" onClick={() => router.push('/auth')}>
          Перейти ко входу
        </Button>
      </div>

      {resendMessage && (
        <div className="mt-4 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-helper text-accent">
          {resendMessage}
        </div>
      )}

      <p className="mt-4 text-helper text-secondary">
        Повторная отправка доступна после входа в аккаунт — письмо уйдёт на адрес из
        профиля.
      </p>
    </div>
  );
}
