'use client';

import { AppShell } from '@/widgets/app-shell';
import { Badge, Button } from '@/shared/ui';
import { useSessionUser } from '@/features/auth';
import {
  GithubCard,
  ImportResults,
  ManualSkillForm,
  StepikCard,
  useIntegrations,
} from '@/features/integrations';

/**
 * Интеграции: подключение аккаунтов GitHub и Stepik по OAuth, проверка
 * найденных навыков и ручная отметка опыта.
 */
export function IntegrationsPage() {
  const { user } = useSessionUser();
  const {
    github,
    stepik,
    runs,
    activeSource,
    activeRun,
    masteredIds,
    skillOptions,
    professionMap,
    hasGoal,
    loading,
    error,
    notice,
    pending,
    reload,
    selectRunSource,
    connect,
    sync,
    disconnect,
    applySuggestion,
    markManually,
    dismissNotice,
  } = useIntegrations();

  return (
    <AppShell
      breadcrumb={['Моё обучение', 'Интеграции']}
      userName={user?.name}
      userRole={user?.role}
    >
      <div className="w-full px-4 py-4 sm:px-6 sm:py-8">
        <div className="max-w-2xl">
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-text sm:text-[32px]">
            Ваш опыт уже с вами
          </h1>
          <p className="mt-2 text-sm text-secondary sm:text-body">
            Подключите сервисы, проверьте найденные навыки и дополните карту
            вручную.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger bg-danger-soft px-4 py-3"
          >
            <p className="text-sm text-danger">{error}</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void reload()}
              isLoading={loading}
            >
              Повторить
            </Button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-success-soft px-4 py-3"
          >
            <p className="text-sm text-success">{notice}</p>
            <button
              type="button"
              onClick={dismissNotice}
              className="text-sm font-medium text-success transition-opacity hover:opacity-70"
            >
              Скрыть
            </button>
          </div>
        )}

        {loading ? (
          <p className="mt-8 rounded-2xl border border-dashed border-border bg-surface px-4 py-10 text-center text-sm text-secondary">
            Загружаем интеграции…
          </p>
        ) : (
          <>
            <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
              <GithubCard
                state={github}
                pending={pending}
                onConnect={() => connect('github')}
                onSync={() => sync('github')}
                onDisconnect={() => disconnect('github')}
              />

              <StepikCard
                state={stepik}
                pending={pending}
                onConnect={() => connect('stepik')}
                onSync={() => sync('stepik')}
                onDisconnect={() => disconnect('stepik')}
              />

              <section className="flex flex-col rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5 md:col-span-2 xl:col-span-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-lg text-accent">
                    ✎
                  </div>
                  <Badge variant="in-progress">Всегда доступен</Badge>
                </div>
                <h2 className="mt-4 text-base font-semibold text-text">
                  Добавить вручную
                </h2>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-secondary">
                  Курсы, стажировки, рабочие задачи — ваш опыт не ограничен
                  платформами.
                </p>
                <a
                  href="#manual-form"
                  className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-md border border-border bg-surface px-4 text-sm font-semibold text-text transition-colors hover:bg-[#F6F7FB]"
                >
                  + Добавить навык
                </a>
                <p className="mt-3 text-xs text-secondary">
                  Укажите навык и текущий статус.
                </p>
              </section>
            </div>

            <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-5 lg:grid-cols-[1.2fr_0.9fr]">
              <ImportResults
                runs={runs}
                activeSource={activeSource}
                activeRun={activeRun}
                hasGoal={hasGoal}
                masteredIds={masteredIds}
                pending={pending}
                onSelectSource={selectRunSource}
                onApply={(skillId) =>
                  activeRun
                    ? applySuggestion(activeRun.source, skillId)
                    : Promise.resolve(false)
                }
              />

              <div id="manual-form" className="scroll-mt-24">
                <ManualSkillForm
                  skillOptions={skillOptions}
                  goalTitle={professionMap?.professionTitle ?? null}
                  pending={pending}
                  onSubmit={markManually}
                />
              </div>
            </div>

            <section className="mt-5 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:mt-6 sm:flex-row sm:items-start sm:gap-5 sm:p-5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-page text-lg text-secondary">
                🔒
              </div>
              <div>
                <h2 className="text-base font-semibold text-text">
                  Доступ под вашим контролем
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
                  Подключения можно отключить в любой момент — уже подтверждённые
                  навыки останутся на карте. Доступ выдаётся на странице сервиса,
                  пароль SkillMap не видит, а полученный токен хранится в
                  зашифрованном виде и используется только для чтения ваших
                  репозиториев и курсов. Отозвать доступ можно и в настройках
                  GitHub или Stepik.
                </p>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
