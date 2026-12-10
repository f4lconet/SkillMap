/**
 * Реквизиты учебного проекта для юридических документов.
 * При смене оператора или контактов достаточно поправить этот файл:
 * политика, условия и страница контактов читают данные отсюда.
 */
export const LEGAL_INFO = {
  projectName: 'SkillMap',
  operator: 'коллектив авторов учебного проекта SkillMap (команда «Spaghetti code»)',
  contactEmail: 'sokol2006312@mail.ru',
  repositoryUrl: 'https://github.com/f4lconet/SkillMap',
  updatedAt: '10 декабря 2026 г.',
} as const;

export const LEGAL_LINKS = {
  privacy: { href: '/privacy', label: 'Политика конфиденциальности' },
  terms: { href: '/terms', label: 'Условия использования' },
  contact: { href: '/contact', label: 'Связаться с нами' },
} as const;

export const CONTACT_EMAIL_HREF = `mailto:${LEGAL_INFO.contactEmail}`;
