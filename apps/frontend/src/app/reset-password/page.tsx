import type { Metadata } from 'next';
import { AuthHeader } from '@/widgets/auth-header';
import { ResetPasswordForm } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Новый пароль — SkillMap',
  description:
    'Задайте новый пароль для входа в SkillMap по ссылке из письма о восстановлении доступа.',
  // Страница открывается только по одноразовой ссылке из письма.
  robots: { index: false, follow: false },
};

// Токен приходит в ?token=, поэтому роут рендерится под запрос,
// а не отдаётся статической оболочкой.
export const instant = false;

type Props = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordRoute({ searchParams }: Props) {
  const { token } = await searchParams;
  const initialToken = Array.isArray(token) ? token[0] : (token ?? null);

  return (
    <div className="min-h-screen bg-page">
      <AuthHeader />

      <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6 sm:py-16">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
          Восстановление доступа
        </p>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-text sm:text-[32px]">
          Новый пароль
        </h1>
        <p className="mt-2 text-sm text-secondary sm:text-body">
          Один шаг — и снова в своей карте навыков.
        </p>

        <div className="mt-7 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-8">
          <ResetPasswordForm token={initialToken} />
        </div>

        <p className="mt-6 text-center text-xs text-secondary">
          Ссылка из письма одноразовая и действует ограниченное время. Если она
          устарела, запросите новую на странице входа.
        </p>
      </main>
    </div>
  );
}
