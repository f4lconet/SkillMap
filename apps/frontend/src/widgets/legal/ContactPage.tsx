import { Footer } from '@/widgets/landing/sections/Footer';
import { SiteHeader } from '@/widgets/site-header';
import {
  CONTACT_EMAIL_HREF,
  LEGAL_INFO,
  LEGAL_LINKS,
} from '@/shared/config/legal';
import { LegalLink } from './LegalText';

const CONTACT_CARDS = [
  {
    title: 'Электронная почта',
    description:
      'Вопросы по работе сервиса, обратная связь и запросы по персональным данным.',
    value: LEGAL_INFO.contactEmail,
    href: CONTACT_EMAIL_HREF,
    external: false,
  },
  {
    title: 'GitHub проекта',
    description:
      'Исходный код, сообщения об ошибках и предложения по развитию SkillMap.',
    value: 'github.com/f4lconet/SkillMap',
    href: LEGAL_INFO.repositoryUrl,
    external: true,
  },
] as const;

export function ContactPage() {
  return (
    <div className="min-h-screen bg-page text-text">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
          Поддержка
        </p>
        <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-text sm:text-[36px]">
          Связаться с нами
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-secondary sm:text-body">
          SkillMap — учебный проект студенческой команды. Мы читаем обращения,
          отвечаем на вопросы о сервисе и помогаем с доступом к аккаунту.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {CONTACT_CARDS.map((card) => (
            <div
              key={card.title}
              className="flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-soft"
            >
              <h2 className="text-section text-text">{card.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-secondary">
                {card.description}
              </p>
              <a
                href={card.href}
                className="mt-4 break-all text-sm font-medium text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent"
                {...(card.external
                  ? { target: '_blank', rel: 'noopener noreferrer' }
                  : {})}
              >
                {card.value}
              </a>
            </div>
          ))}
        </div>

        <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
          <h2 className="text-section text-text">
            Запросы по персональным данным
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-secondary">
            Чтобы получить сведения об обработке данных, уточнить, удалить их или
            отозвать согласие, напишите на{' '}
            <LegalLink href={CONTACT_EMAIL_HREF}>
              {LEGAL_INFO.contactEmail}
            </LegalLink>{' '}
            с темой «Персональные данные» и укажите email, с которым
            регистрировались. Отвечаем в течение 10 рабочих дней.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-secondary">
            Подробнее — в{' '}
            <LegalLink href={LEGAL_LINKS.privacy.href}>
              {LEGAL_LINKS.privacy.label}
            </LegalLink>{' '}
            и{' '}
            <LegalLink href={LEGAL_LINKS.terms.href}>
              {LEGAL_LINKS.terms.label}
            </LegalLink>
            .
          </p>
        </section>

        <p className="mt-6 text-helper text-secondary">
          Оператор: {LEGAL_INFO.operator}. Данные пользователей хранятся на
          серверах в Российской Федерации в соответствии с 152-ФЗ.
        </p>
      </main>

      <Footer />
    </div>
  );
}
