/** «16 ноября, 12:35» — время синхронизации в карточках интеграций. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return 'ещё не было';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'ещё не было';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Склонение по числу: 8 репозиториев, 2 репозитория, 1 репозиторий. */
export function pluralByCount(
  count: number,
  forms: [string, string, string]
): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}
