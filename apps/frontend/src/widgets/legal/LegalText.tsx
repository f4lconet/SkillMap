import Link from 'next/link';
import type { ReactNode } from 'react';

const LINK_CLASS =
  'font-medium text-accent underline decoration-accent/30 underline-offset-2 transition-colors hover:decoration-accent';

type LegalLinkProps = {
  href: string;
  children: ReactNode;
};

/** Ссылка внутри юридического текста: внешние адреса и mailto открываются как обычно. */
export function LegalLink({ href, children }: LegalLinkProps) {
  const isExternal = /^https?:\/\//.test(href);
  const isMail = href.startsWith('mailto:');

  if (isExternal || isMail) {
    return (
      <a
        href={href}
        className={LINK_CLASS}
        {...(isExternal
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : {})}
      >
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={LINK_CLASS}>
      {children}
    </Link>
  );
}

/** Маркированный список в едином ритме с остальным текстом документа. */
export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-secondary">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

/** Выделенный блок для важных оговорок (например, о хранении данных в РФ). */
export function LegalNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-accent-soft bg-accent-soft/40 px-4 py-3 text-text">
      {children}
    </div>
  );
}
