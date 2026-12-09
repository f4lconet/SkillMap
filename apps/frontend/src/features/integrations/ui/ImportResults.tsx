'use client';

import Link from 'next/link';
import { cn } from '@/shared/lib/cn';
import { Badge, Button } from '@/shared/ui';
import {
  IMPORT_SCANNED_UNITS,
  IMPORT_SOURCES,
  IMPORT_SOURCE_LABELS,
  type ImportRun,
  type ImportSource,
  type ImportSuggestion,
} from '@/entities/integration';
import { formatDateTime, pluralByCount } from '../model/format';

interface ImportResultsProps {
  /** Последний прогон каждого сервиса: GitHub и Stepik хранятся отдельно. */
  runs: Partial<Record<ImportSource, ImportRun>>;
  /** Сервис, выбранный во вкладках результатов. */
  activeSource: ImportSource | null;
  /** Прогон выбранного сервиса; null — по нему импорта ещё не было. */
  activeRun: ImportRun | null;
  /** Выбрана ли цель обучения: без неё навыки показываем как предпросмотр. */
  hasGoal: boolean;
  masteredIds: Set<string>;
  pending: string | null;
  onSelectSource: (source: ImportSource) => void;
  onApply: (skillId: string) => Promise<boolean>;
}

const SKILL_UNITS: [string, string, string] = ['навык', 'навыка', 'навыков'];
const ONBOARDING_HREF = '/onboarding';

/** Результаты импорта: отдельная вкладка на каждый сервис. */
export function ImportResults({
  runs,
  activeSource,
  activeRun,
  hasGoal,
  masteredIds,
  pending,
  onSelectSource,
  onApply,
}: ImportResultsProps) {
  const hasRuns = IMPORT_SOURCES.some((source) => runs[source]);
  const run = activeRun;

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text">Результаты импорта</h2>
          <p className="mt-1 text-sm text-secondary">
            {run
              ? `${IMPORT_SOURCE_LABELS[run.source]} · ${formatDateTime(run.createdAt)} · проверено ${
                  run.scannedItems
                } ${pluralByCount(run.scannedItems, IMPORT_SCANNED_UNITS[run.source])}`
              : 'Здесь появятся навыки, которые мы нашли в подключённых сервисах.'}
          </p>
        </div>
        {run && (
          <Badge variant={run.suggestions.length > 0 ? 'in-progress' : 'success'}>
            {run.suggestions.length === 0
              ? 'Всё разобрано'
              : hasGoal
                ? `${run.suggestions.length} на проверку`
                : `${run.suggestions.length} найдено`}
          </Badge>
        )}
      </div>

      {hasRuns && (
        <div
          role="group"
          aria-label="Результаты по сервисам"
          className="mt-4 flex gap-1 rounded-xl bg-page p-1"
        >
          {IMPORT_SOURCES.map((source) => (
            <SourceTab
              key={source}
              source={source}
              run={runs[source] ?? null}
              active={source === activeSource}
              onSelect={onSelectSource}
            />
          ))}
        </div>
      )}

      {run === null ? (
        <p className="mt-6 rounded-xl border border-dashed border-border bg-page px-4 py-8 text-center text-sm text-secondary">
          {activeSource
            ? `Импорта из ${IMPORT_SOURCE_LABELS[activeSource]} ещё не было. Он появится после подключения аккаунта или обновления данных.`
            : 'Импорта ещё не было. Подключите GitHub или Stepik — навыки появятся здесь, и вы подтвердите их одним кликом.'}
        </p>
      ) : (
        <div className="mt-4">
          {run.suggestions.length === 0 ? (
            <p className="rounded-xl border border-border bg-page px-4 py-6 text-center text-sm text-secondary">
              Новых навыков не нашлось. Можно отметить опыт вручную справа.
            </p>
          ) : (
            <>
              {!hasGoal && <GoalPreviewHint count={run.suggestions.length} />}
              <ul className="divide-y divide-border">
                {run.suggestions.map((suggestion) => (
                  <SuggestionRow
                    key={suggestion.skillId}
                    suggestion={suggestion}
                    mastered={masteredIds.has(suggestion.skillId)}
                    canConfirm={hasGoal}
                    pending={pending}
                    onApply={onApply}
                  />
                ))}
              </ul>
            </>
          )}

          <RunFootnotes run={run} />
        </div>
      )}
    </section>
  );
}

interface SuggestionRowProps {
  suggestion: ImportSuggestion;
  mastered: boolean;
  /** Подтверждать навыки можно только после выбора цели обучения. */
  canConfirm: boolean;
  pending: string | null;
  onApply: (skillId: string) => Promise<boolean>;
}

function SuggestionRow({
  suggestion,
  mastered,
  canConfirm,
  pending,
  onApply,
}: SuggestionRowProps) {
  const first = suggestion.evidence[0];
  const busy = pending === `apply:${suggestion.skillId}`;

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-text">{suggestion.title}</p>
        <p className="mt-0.5 truncate text-xs text-secondary">
          {first ? (
            first.url ? (
              <a
                href={first.url}
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-accent"
              >
                {first.context || first.title}
              </a>
            ) : (
              first.context || first.title
            )
          ) : (
            'Источник не указан'
          )}
        </p>
      </div>

      <span className="text-xs font-medium text-secondary">
        {Math.round(suggestion.confidence * 100)}%
      </span>

      {mastered ? (
        <Badge variant="success">Уже на карте</Badge>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          isLoading={busy}
          disabled={!canConfirm || pending !== null}
          title={
            canConfirm
              ? undefined
              : 'Сначала выберите профессию — навыки отмечаются на её карте'
          }
          onClick={() => void onApply(suggestion.skillId)}
        >
          Подтвердить
        </Button>
      )}
    </li>
  );
}

/** Без цели навыки показываем как предпросмотр: подтвердить их пока некуда. */
function GoalPreviewHint({ count }: { count: number }) {
  return (
    <div className="mb-3 rounded-xl border border-dashed border-border bg-page px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-4">
      <p className="text-sm leading-relaxed text-secondary">
        Найдено {count} {pluralByCount(count, SKILL_UNITS)}. Выберите профессию,
        чтобы отметить их на карте.
      </p>
      <Link
        href={ONBOARDING_HREF}
        className="mt-3 inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-accent px-3 text-sm font-semibold text-white transition-colors hover:bg-[#4448C4] sm:mt-0"
      >
        Выбрать профессию
      </Link>
    </div>
  );
}

function RunFootnotes({ run }: { run: ImportRun }) {
  const hasUnmatched = run.unmatched.length > 0;
  const hasMastered = run.alreadyMastered.length > 0;
  if (!hasUnmatched && !hasMastered) return null;

  return (
    <div className="mt-4 space-y-2 border-t border-border pt-4">
      {hasMastered && (
        <p className="text-xs text-secondary">
          Уже было освоено:{' '}
          {run.alreadyMastered
            .map((slug) => slug.replace(/-/g, ' '))
            .join(', ')}
        </p>
      )}
      {hasUnmatched && (
        <details className="text-xs text-secondary">
          <summary className="cursor-pointer font-medium">
            Не удалось сопоставить: {run.unmatched.length}
          </summary>
          <p className="mt-1 leading-relaxed">{run.unmatched.join(', ')}</p>
        </details>
      )}
    </div>
  );
}

/** Вкладка сервиса в результатах: подпись и число навыков на проверку. */
function SourceTab({
  source,
  run,
  active,
  onSelect,
}: {
  source: ImportSource;
  run: ImportRun | null;
  active: boolean;
  onSelect: (source: ImportSource) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(source)}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        active
          ? 'bg-surface text-text shadow-[var(--shadow-soft)]'
          : 'text-secondary hover:text-text'
      )}
    >
      {IMPORT_SOURCE_LABELS[source]}
      {run && (
        <span
          className={cn(
            'rounded-full px-1.5 text-xs',
            active ? 'bg-accent-soft text-accent' : 'bg-surface text-secondary'
          )}
        >
          {run.suggestions.length}
        </span>
      )}
    </button>
  );
}
