import Link from 'next/link';
import type { ReactNode } from 'react';
import { Footer } from '@/widgets/landing/sections/Footer';
import { SiteHeader } from '@/widgets/site-header';
import { CONTACT_EMAIL_HREF, LEGAL_INFO, LEGAL_LINKS } from '@/shared/config/legal';
import { LegalLink } from './LegalText';

export type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

type LegalDocumentPageProps = {
  title: string;
  lead: string;
  sections: LegalSection[];
  /** Второй документ, на который ссылаемся внизу страницы. */
  related: { href: string; label: string };
};

/** Общая обёртка юридических документов: шапка, содержание и единая типографика. */
export function LegalDocumentPage({
  title,
  lead,
  sections,
  related,
}: LegalDocumentPageProps) {
  const contents = (
    <ol className="space-y-2 text-sm">
      {sections.map((section, index) => (
        <li key={section.id} className="leading-snug">
          <a
            href={`#${section.id}`}
            className="text-secondary transition-colors hover:text-accent"
          >
            <span className="mr-1.5 tabular-nums text-secondary/70">
              {index + 1}.
            </span>
            {section.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="min-h-screen bg-page text-text">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-secondary transition-colors hover:text-text"
        >
          <span aria-hidden>←</span> На главную
        </Link>

        <div className="mt-6 max-w-3xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
            Правовая информация
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-text sm:text-[36px]">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-secondary sm:text-body">
            {lead}
          </p>
          <p className="mt-2 text-helper text-secondary">
            Редакция от {LEGAL_INFO.updatedAt}
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
          <details className="rounded-xl border border-border bg-surface p-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-text">
              Содержание
            </summary>
            <div className="mt-3">{contents}</div>
          </details>

          <nav
            aria-label="Содержание документа"
            className="hidden rounded-xl border border-border bg-surface p-5 lg:sticky lg:top-24 lg:block"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary">
              Содержание
            </p>
            <div className="mt-3">{contents}</div>
          </nav>

          <article className="rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-8">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 [&+section]:mt-8"
              >
                <h2 className="text-section text-text">{section.title}</h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-secondary">
                  {section.content}
                </div>
              </section>
            ))}

            <div className="mt-8 rounded-xl bg-page px-4 py-3 text-sm text-secondary sm:px-5 sm:py-4">
              <p>
                Другой документ:{' '}
                <LegalLink href={related.href}>{related.label}</LegalLink>
              </p>
              <p className="mt-1">
                Вопросы и запросы:{' '}
                <LegalLink href={CONTACT_EMAIL_HREF}>
                  {LEGAL_INFO.contactEmail}
                </LegalLink>{' '}
                или страница{' '}
                <LegalLink href={LEGAL_LINKS.contact.href}>
                  «{LEGAL_LINKS.contact.label}»
                </LegalLink>
                .
              </p>
            </div>
          </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}
