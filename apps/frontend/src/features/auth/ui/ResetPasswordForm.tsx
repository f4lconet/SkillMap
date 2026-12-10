'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input } from '@/shared/ui';
import { authApi } from '../api/authApi';

interface ResetPasswordFormProps {
  /** Токен из ссылки письма (`/reset-password?token=...`). */
  token: string | null;
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  );
}

function PasswordDone() {
  const router = useRouter();

  return (
    <div className="text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h2 className="mt-4 text-h3 text-text">Пароль изменён</h2>
      <p className="mt-2 text-body text-secondary">
        Старые сессии завершены. Войдите с новым паролем, чтобы продолжить обучение.
      </p>
      <Button variant="primary" className="mt-6 w-full" onClick={() => router.push('/auth')}>
        → Войти в SkillMap
      </Button>
    </div>
  );
}

function LinkProblem() {
  const router = useRouter();

  return (
    <div>
      <h2 className="text-h3 text-text">Ссылка не подходит</h2>
      <p className="mt-2 text-body text-secondary">
        В ссылке нет кода для смены пароля. Скопируйте адрес из письма целиком или
        запросите новое письмо — предыдущее могло устареть.
      </p>
      <Button variant="primary" className="mt-6 w-full" onClick={() => router.push('/auth')}>
        → Запросить новое письмо
      </Button>
    </div>
  );
}

/** Смена пароля по одноразовому токену из письма. */
export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) return <LinkProblem />;
  if (done) return <PasswordDone />;

  const validate = () => {
    const next: Record<string, string> = {};
    if (password.length < 8) next.password = 'Не менее 8 символов';
    else if (password.length > 128) next.password = 'Не более 128 символов';
    else if (!/[a-zA-Zа-яА-Я]/.test(password) || !/\d/.test(password)) {
      next.password = 'Нужны хотя бы одна буква и одна цифра';
    }
    if (!confirmation) next.confirmation = 'Повторите пароль';
    else if (confirmation !== password) next.confirmation = 'Пароли не совпадают';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validate()) return;

    setLoading(true);
    try {
      await authApi.resetPassword({ token, password });
      // Бэкенд отзывает все refresh-токены: локальную сессию тоже убираем,
      // иначе интерфейс продолжит показывать «вошёл» после смены пароля.
      authApi.clearSession();
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось изменить пароль');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <p className="text-body text-secondary">
        Придумайте новый пароль. После сохранения все активные сессии завершатся.
      </p>

      <Input
        label="Новый пароль"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={Boolean(fieldErrors.password)}
        errorText={fieldErrors.password}
        helperText={!fieldErrors.password ? 'Не менее 8 символов, буквы и цифры' : undefined}
        leftIcon={<LockIcon />}
      />
      <Input
        label="Повторите пароль"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        placeholder="••••••••"
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
        error={Boolean(fieldErrors.confirmation)}
        errorText={fieldErrors.confirmation}
        leftIcon={<LockIcon />}
      />

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-helper text-danger">
          {error}
        </div>
      )}

      <Button type="submit" variant="primary" className="mt-2 w-full" isLoading={loading}>
        → Сохранить новый пароль
      </Button>
    </form>
  );
}
