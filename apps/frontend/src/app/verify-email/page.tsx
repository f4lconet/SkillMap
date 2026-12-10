import type { Metadata } from 'next';
import { AuthHeader } from '@/widgets/auth-header';
import { VerifyEmailStatus } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Подтверждение email — SkillMap',
  description: 'Подтвердите адрес почты, чтобы завершить регистрацию в SkillMap.',
  // Страница открывается только по одноразовой ссылке из письма.
  robots: { index: false, follow: false },
};

// Токен приходит в ?token=, поэтому роут рендерится под запрос,
// а не отдаётся статической оболочкой.
export const instant = false;

type Props = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function VerifyEmailRoute({ searchParams }: Props) {
  const { token } = await searchParams;
  const initialToken = Array.isArray(token) ? token[0] : (token ?? null);

  return (
    <div className="min-h-screen bg-page">
      <AuthHeader />

      <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6 sm:py-16">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
          Подтверждение почты
        </p>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-text sm:text-[32px]">
          Адрес электронной почты
        </h1>
        <p className="mt-2 text-sm text-secondary sm:text-body">
          Привязываем адрес к аккаунту, чтобы не потерять доступ.
        </p>

        <div className="mt-7 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-8">
          <VerifyEmailStatus token={initialToken} />
        </div>
      </main>
    </div>
  );
}
