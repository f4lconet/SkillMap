import Link from 'next/link';
import { Logo } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { Footer } from '@/widgets/landing/sections/Footer';

const QUICK_LINKS = [
  { href: '/demo', label: 'Демо-карта' },
  { href: '/map', label: 'Моя карта' },
  { href: '/contact', label: 'Связаться с нами' },
] as const;

const primaryLinkStyles = cn(
  'inline-flex h-11 items-center justify-center rounded-md bg-accent px-4',
  'text-sm font-semibold text-white transition-colors duration-150',
  'hover:bg-[#4448C4] focus-visible:ring-[3px] focus-visible:ring-[rgba(83,87,217,0.33)]'
);

const secondaryLinkStyles = cn(
  'inline-flex h-11 items-center justify-center rounded-md border border-border bg-surface px-4',
  'text-sm font-semibold text-text transition-colors duration-150',
  'hover:bg-[#F6F7FB] focus-visible:ring-[3px] focus-visible:ring-[rgba(83,87,217,0.33)] focus-visible:border-accent'
);

type RouteNodeTone = 'start' | 'broken' | 'next';

const nodeToneStyles: Record<RouteNodeTone, { box: string; hint: string }> = {
  start: { box: 'border-border bg-surface text-text', hint: 'text-secondary' },
  broken: {
    box: 'border-border bg-page text-secondary opacity-70',
    hint: 'text-secondary',
  },
  next: {
    box: 'border-accent border-dashed bg-accent-soft text-accent',
    hint: 'text-accent/70',
  },
};

/** Узел-иллюстрация маршрута: повторяет визуал SkillNode, но без клиентского JS. */
function RouteNode({
  title,
  subtitle,
  tone,
}: {
  title: string;
  subtitle: string;
  tone: RouteNodeTone;
}) {
  return (
    <div
      className={cn(
        'relative flex w-full max-w-[240px] items-center gap-2 rounded-md border p-3 text-left',
        nodeToneStyles[tone].box
      )}
    >
      <span
        className="flex h-4 w-4 shrink-0 items-center justify-center"
        aria-hidden
      >
        {tone === 'start' && (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path
              d="M3 7.5L5.5 10L11 4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        {tone === 'broken' && (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        )}
        {tone === 'next' && <span className="text-label font-semibold">?</span>}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-label font-semibold">{title}</span>
        <span
          className={cn(
            'block text-helper leading-tight',
            nodeToneStyles[tone].hint
          )}
        >
          {subtitle}
        </span>
      </span>
    </div>
  );
}

/** Иллюстрация «маршрут оборвался»: три узла карты навыков и пунктирная связь. */
function RoutePreview() {
  return (
    <div className="relative" aria-hidden>
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-section text-text">Ваш маршрут</p>
            <p className="mt-0.5 text-helper text-secondary">
              Попытка открыть страницу
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1 text-helper font-medium text-danger">
            <span className="h-1.5 w-1.5 rounded-full bg-danger" />
            Тупик
          </span>
        </div>

        <div className="relative mt-6">
          <div className="absolute inset-y-2 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-border" />
          <div className="relative flex flex-col items-center gap-5">
            <RouteNode
              title="Главная"
              subtitle="Начало маршрута"
              tone="start"
            />
            <RouteNode
              title="Страница 404"
              subtitle="Такой точки нет на карте"
              tone="broken"
            />
            <RouteNode
              title="Новый маршрут"
              subtitle="Каталог профессий"
              tone="next"
            />
          </div>
        </div>

        <p className="mt-6 rounded-xl bg-page px-4 py-3 text-helper leading-relaxed text-secondary">
          Карта собирается заново: выберите цель — и SkillMap построит путь до
          неё.
        </p>
      </div>

      <div className="pointer-events-none absolute -right-6 -top-6 -z-10 h-40 w-40 rounded-full bg-accent/10 blur-3xl" />
    </div>
  );
}

/** Страница 404: шапка, объяснение, ссылки на основные разделы и иллюстрация карты. */
export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-page text-text">
      <header className="border-b border-border/60 bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2"
            aria-label="SkillMap — на главную"
          >
            <Logo size={32} />
            <span className="text-base font-semibold tracking-tight text-text sm:text-lg">
              SkillMap
            </span>
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-secondary transition-colors hover:text-text"
          >
            На главную
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center overflow-hidden px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-helper font-medium text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Ошибка 404
            </span>

            <p className="mt-5 text-[64px] font-bold leading-none tracking-[-0.04em] text-accent sm:text-[88px]">
              404
            </p>
            <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-text sm:text-h1">
              Такой страницы нет на карте
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-secondary sm:text-base">
              Похоже, этот адрес не нанесён на карту навыков: возможно, ссылка
              устарела или в ней опечатка. Начните с главной — или выберите новый
              маршрут в каталоге профессий.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href="/" className={primaryLinkStyles}>
                На главную
              </Link>
              <Link href="/catalog" className={secondaryLinkStyles}>
                Каталог профессий
              </Link>
            </div>

            <nav
              aria-label="Полезные разделы"
              className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"
            >
              {QUICK_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="font-medium text-secondary underline decoration-border underline-offset-4 transition-colors hover:text-accent hover:decoration-accent/40"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <RoutePreview />
        </div>
      </main>

      <Footer />
    </div>
  );
}
