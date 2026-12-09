/** Сервис, из которого можно импортировать навыки — app/schemas/importer.py::ImportSource */
export type ImportSource = 'github' | 'stepik';

/** app/schemas/importer.py::ImportEvidence */
export interface ImportEvidence {
  source: string;
  title: string;
  url: string;
  confidence: number;
  /** Репозиторий GitHub или название курса Stepik, где найден сигнал. */
  context: string;
}

/** app/schemas/importer.py::ImportSuggestion */
export interface ImportSuggestion {
  skillId: string;
  slug: string;
  title: string;
  confidence: number;
  evidence: ImportEvidence[];
}

/** app/schemas/integration.py::ImportRunRead */
export interface ImportRun {
  id: string;
  source: ImportSource;
  account: string;
  createdAt: string;
  scannedItems: number;
  totalSignals: number;
  suggestions: ImportSuggestion[];
  unmatched: string[];
  alreadyMastered: string[];
}

/** app/schemas/integration.py::IntegrationState */
export interface IntegrationState {
  source: ImportSource;
  /** Настроены ли OAuth-ключи приложения: иначе подключение недоступно. */
  configured: boolean;
  connected: boolean;
  /** Логин GitHub или имя пользователя Stepik. */
  account: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  /** Выданные аккаунтом права доступа — показываем в подключённой карточке. */
  scope: string | null;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  lastRun: ImportRun | null;
}

/** app/schemas/integration.py::IntegrationConnectResponse */
export interface IntegrationConnectResponse {
  source: ImportSource;
  /** Страница согласия сервиса: открывается переходом браузера. */
  authorizeUrl: string;
}

/** app/schemas/integration.py::IntegrationsResponse */
export interface IntegrationsResponse {
  connections: IntegrationState[];
}

/** app/schemas/integration.py::IntegrationSyncResponse */
export interface IntegrationSyncResponse {
  connection: IntegrationState;
  run: ImportRun;
}

export const IMPORT_SOURCE_LABELS: Record<ImportSource, string> = {
  github: 'GitHub',
  stepik: 'Stepik',
};

/** Порядок сервисов на странице: карточки и вкладки результатов. */
export const IMPORT_SOURCES: readonly ImportSource[] = ['github', 'stepik'];

/** Что именно просмотрено на стороне сервиса — для строки «Проверено N …». */
export const IMPORT_SCANNED_UNITS: Record<ImportSource, [string, string, string]> = {
  github: ['репозиторий', 'репозитория', 'репозиториев'],
  stepik: ['курс', 'курса', 'курсов'],
};
