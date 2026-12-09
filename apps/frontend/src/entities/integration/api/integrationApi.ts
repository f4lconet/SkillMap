import { api } from '@/shared/api';
import type {
  ImportRun,
  ImportSource,
  IntegrationConnectResponse,
  IntegrationSyncResponse,
  IntegrationsResponse,
} from '../model/types';

/**
 * Интеграции GitHub/Stepik — это подключение аккаунта по OAuth: сервис
 * возвращает ссылку на страницу согласия, а токен хранит только backend.
 */
export const integrationApi = {
  /** GET /me/integrations — состояние обоих сервисов, включая неподключённые. */
  list(): Promise<IntegrationsResponse> {
    return api.get<IntegrationsResponse>('/me/integrations');
  },

  /** GET /me/integrations/{source}/connect — ссылка на страницу согласия. */
  connect(source: ImportSource): Promise<IntegrationConnectResponse> {
    return api.get<IntegrationConnectResponse>(`/me/integrations/${source}/connect`);
  },

  /** POST /me/integrations/{source}/sync — повторный импорт по подключённому аккаунту. */
  sync(source: ImportSource): Promise<IntegrationSyncResponse> {
    return api.post<IntegrationSyncResponse>(`/me/integrations/${source}/sync`);
  },

  /** DELETE /me/integrations/{source} — подтверждённые навыки остаются на карте. */
  disconnect(source: ImportSource): Promise<void> {
    return api.delete<void>(`/me/integrations/${source}`);
  },

  /** GET /me/integrations/{source}/last-import — null, если импорта ещё не было. */
  lastImport(source: ImportSource): Promise<ImportRun | null> {
    return api.get<ImportRun | null>(`/me/integrations/${source}/last-import`);
  },

  /** POST /me/import/apply — записать выбранные подсказки как «Освоено». */
  applySuggestions(skillIds: string[], source: ImportSource): Promise<unknown> {
    return api.post('/me/import/apply', { skillIds, source });
  },
};
