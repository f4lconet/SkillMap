'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiClientError } from '@/shared/api';
import { authApi } from '@/features/auth';
import {
  IMPORT_SOURCE_LABELS,
  integrationApi,
  type ImportRun,
  type ImportSource,
  type IntegrationState,
} from '@/entities/integration';
import {
  skillApi,
  type ManualSkillPayload,
  type ProfessionMap,
} from '@/entities/skill';
import type { User } from '@/entities/user';

const AUTH_REDIRECT = '/auth';
const INTEGRATIONS_PATH = '/integrations';
const LOAD_ERROR =
  'Не удалось загрузить интеграции. Проверьте соединение и попробуйте снова.';
const GENERIC_ERROR = 'Не получилось сохранить изменения. Попробуйте ещё раз.';
const CONNECT_ERROR = 'Не удалось подключить сервис. Попробуйте ещё раз.';

export interface SkillOption {
  value: string;
  label: string;
}

export interface IntegrationsData {
  user: User | null;
  /** Оба сервиса в стабильном порядке: GitHub, затем Stepik. */
  connections: IntegrationState[];
  github: IntegrationState | null;
  stepik: IntegrationState | null;
  /** Последний прогон по каждому сервису: результаты GitHub и Stepik не перекрываются. */
  runs: Partial<Record<ImportSource, ImportRun>>;
  /** Сервис, чьи результаты показаны сейчас; null — импортов ещё не было. */
  activeSource: ImportSource | null;
  /** Прогон выбранного сервиса — его показывает таблица результатов. */
  activeRun: ImportRun | null;
  /** Навыки уже освоены — подсказку по ним подтверждать не нужно. */
  masteredIds: Set<string>;
  /** Навыки целевой профессии для ручной отметки. */
  skillOptions: SkillOption[];
  professionMap: ProfessionMap | null;
  /**
   * Выбрана ли цель обучения. Подключать сервисы можно и без неё, а вот
   * подтверждать навыки — нет: они должны попадать в карту профессии.
   */
  hasGoal: boolean;
  loading: boolean;
  error: string | null;
  notice: string | null;
  /** Ключ действия, которое сейчас выполняется (кнопки показывают спиннер). */
  pending: string | null;
  reload: () => Promise<void>;
  /** Переключает таблицу результатов на другой сервис. */
  selectRunSource: (source: ImportSource) => void;
  /** Начинает OAuth-подключение: браузер уходит на страницу согласия сервиса. */
  connect: (source: ImportSource) => Promise<boolean>;
  sync: (source: ImportSource) => Promise<boolean>;
  disconnect: (source: ImportSource) => Promise<boolean>;
  applySuggestion: (source: ImportSource, skillId: string) => Promise<boolean>;
  markManually: (payload: ManualSkillPayload) => Promise<boolean>;
  dismissNotice: () => void;
}

function messageOf(error: unknown, fallback = GENERIC_ERROR): string {
  return error instanceof ApiClientError && error.message ? error.message : fallback;
}

function sourceOf(value: string | null): ImportSource | null {
  return value === 'github' || value === 'stepik' ? value : null;
}

export function useIntegrations(): IntegrationsData {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [connections, setConnections] = useState<IntegrationState[]>([]);
  const [professionMap, setProfessionMap] = useState<ProfessionMap | null>(null);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  // Сервис, выбранный в «Результатах импорта» вручную: иначе показываем свежий.
  const [pickedSource, setPickedSource] = useState<ImportSource | null>(null);
  const feedback = searchParams.toString();

  const load = useCallback(async () => {
    if (!authApi.getAccessToken()) {
      router.replace(AUTH_REDIRECT);
      return;
    }

    const [me, states, mySkills] = await Promise.all([
      authApi.me(),
      integrationApi.list(),
      skillApi.listMySkills(),
    ]);
    setUser(me);
    setConnections(states.connections);
    setMasteredIds(
      new Set(
        mySkills.filter((row) => row.status === 'mastered').map((row) => row.skillId)
      )
    );

    const professionId = me.targetProfession?.id;
    if (!professionId) {
      setProfessionMap(null);
      return;
    }
    // Карта профессии нужна только для выбора навыка в ручной форме.
    setProfessionMap(await skillApi.getProfessionMap(professionId));
  }, [router]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await load();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.replace(AUTH_REDIRECT);
        return;
      }
      setError(messageOf(err, LOAD_ERROR));
    } finally {
      setLoading(false);
    }
  }, [load, router]);

  useEffect(() => {
    let cancelled = false;
    // Откладываем запуск на микротаск, чтобы не дёргать setState синхронно в эффекте.
    void Promise.resolve().then(() => {
      if (!cancelled) return reload();
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  /**
   * Возврат со страницы согласия сервиса: `?connected=github` или
   * `?integration_error=...&integration_message=...`. Параметры убираем из
   * адреса, чтобы сообщение не повторялось при обновлении страницы.
   */
  useEffect(() => {
    if (loading || !feedback) return;
    const params = new URLSearchParams(feedback);
    const connected = sourceOf(params.get('connected'));
    const failed = params.get('integration_error');
    if (!connected && !failed) return;
    const message = params.get('integration_message');

    // Микротаск: состояние не обновляем синхронно в теле эффекта.
    void Promise.resolve().then(() => {
      if (connected) {
        setPickedSource(connected);
        setNotice(
          `${IMPORT_SOURCE_LABELS[connected]} подключён — проверьте найденные навыки.`
        );
      } else {
        setError(message || CONNECT_ERROR);
      }
      router.replace(INTEGRATIONS_PATH);
    });
  }, [feedback, loading, router]);

  /** Общая обёртка действия: спиннер на кнопке, ошибка, перезагрузка данных. */
  const run = useCallback(
    async (key: string, action: () => Promise<string | null>): Promise<boolean> => {
      setPending(key);
      setError(null);
      setNotice(null);
      try {
        const message = await action();
        await load();
        if (message) setNotice(message);
        return true;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace(AUTH_REDIRECT);
          return false;
        }
        setError(messageOf(err));
        return false;
      } finally {
        setPending(null);
      }
    },
    [load, router]
  );

  const connect = useCallback(
    async (source: ImportSource): Promise<boolean> => {
      setPending(source);
      setError(null);
      setNotice(null);
      try {
        const { authorizeUrl } = await integrationApi.connect(source);
        window.location.assign(authorizeUrl);
        return true;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace(AUTH_REDIRECT);
          return false;
        }
        setError(messageOf(err));
        setPending(null);
        return false;
      }
    },
    [router]
  );

  const sync = useCallback(
    (source: ImportSource) =>
      run(`${source}:sync`, async () => {
        const { run: imported } = await integrationApi.sync(source);
        // Показываем результаты того сервиса, который сейчас обновили.
        setPickedSource(source);
        return importSummary(imported);
      }),
    [run]
  );

  const disconnect = useCallback(
    (source: ImportSource) =>
      run(`${source}:disconnect`, async () => {
        await integrationApi.disconnect(source);
        // История отключённого сервиса удалена — вернёмся к свежему прогону.
        setPickedSource(null);
        return 'Сервис отключён. Подтверждённые навыки остались на карте.';
      }),
    [run]
  );

  const applySuggestion = useCallback(
    (source: ImportSource, skillId: string) =>
      run(`apply:${skillId}`, async () => {
        await integrationApi.applySuggestions([skillId], source);
        return 'Навык отмечен как освоенный.';
      }),
    [run]
  );

  const markManually = useCallback(
    (payload: ManualSkillPayload) =>
      run('manual', async () => {
        await skillApi.markSkillManually(payload);
        return 'Отметка сохранена.';
      }),
    [run]
  );

  const github = useMemo(
    () => connections.find((row) => row.source === 'github') ?? null,
    [connections]
  );
  const stepik = useMemo(
    () => connections.find((row) => row.source === 'stepik') ?? null,
    [connections]
  );

  const runs = useMemo<Partial<Record<ImportSource, ImportRun>>>(() => {
    const bySource: Partial<Record<ImportSource, ImportRun>> = {};
    for (const row of connections) {
      if (row.lastRun) bySource[row.source] = row.lastRun;
    }
    return bySource;
  }, [connections]);

  /** Пока сервис не выбран вручную, показываем самый свежий прогон. */
  const newestSource = useMemo<ImportSource | null>(() => {
    let newest: ImportRun | null = null;
    for (const row of Object.values(runs)) {
      if (row && (!newest || row.createdAt > newest.createdAt)) newest = row;
    }
    return newest?.source ?? null;
  }, [runs]);

  const activeSource = pickedSource ?? newestSource;
  const activeRun = activeSource ? runs[activeSource] ?? null : null;

  const selectRunSource = useCallback(
    (source: ImportSource) => setPickedSource(source),
    []
  );

  const skillOptions = useMemo<SkillOption[]>(
    () =>
      [...(professionMap?.skills ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((skill) => ({ value: skill.id, label: skill.title })),
    [professionMap]
  );

  return {
    user,
    connections,
    github,
    stepik,
    runs,
    activeSource,
    activeRun,
    masteredIds,
    skillOptions,
    professionMap,
    hasGoal: user?.targetProfession != null,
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
    dismissNotice: useCallback(() => setNotice(null), []),
  };
}

function importSummary(run: ImportRun): string {
  if (run.suggestions.length === 0) {
    return `Проверено ${run.scannedItems}, новых навыков не нашлось.`;
  }
  return `Импорт завершён: найдено соответствий — ${run.suggestions.length}.`;
}
