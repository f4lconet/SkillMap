import type {
  AuthResponse,
  AuthTokens,
  ForgotPasswordPayload,
  LoginPayload,
  MessageResponse,
  RegisterPayload,
  ResetPasswordPayload,
  User,
  UserUpdatePayload,
} from '@/entities/user/model/types';
import { api } from '@/shared/api';
import { authStorage } from '../model/storage';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function patchProfile(payload: UserUpdatePayload): Promise<User> {
  const user = await api.patch<User>('/me', payload);
  authStorage.updateUser(user);
  return user;
}

/** Backend отдаёт токены без пользователя — профиль читаем отдельным запросом. */
async function loadUser(accessToken: string): Promise<User> {
  return api.get<User>('/me', { token: accessToken });
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const tokens = await api.post<AuthTokens>('/auth/register', {
      name: payload.name.trim(),
      email: normalizeEmail(payload.email),
      password: payload.password,
      acceptTerms: payload.acceptTerms,
    });
    const user = await loadUser(tokens.accessToken);
    return { ...tokens, user };
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const tokens = await api.post<AuthTokens>('/auth/login', {
      email: normalizeEmail(payload.email),
      password: payload.password,
    });
    const user = await loadUser(tokens.accessToken);
    return { ...tokens, user };
  },

  /** Возвращает сообщение бэкенда для показа пользователю. */
  async forgotPassword(payload: ForgotPasswordPayload): Promise<string> {
    const response = await api.post<MessageResponse>('/auth/password-reset/request', {
      email: normalizeEmail(payload.email),
    });
    return response.detail;
  },

  /** POST /auth/password-reset/confirm — задать новый пароль по токену из письма. */
  async resetPassword(payload: ResetPasswordPayload): Promise<string> {
    const response = await api.post<MessageResponse>('/auth/password-reset/confirm', {
      token: payload.token,
      password: payload.password,
    });
    return response.detail;
  },

  /** POST /auth/verify-email — подтвердить email по токену из письма. */
  async verifyEmail(token: string): Promise<string> {
    const response = await api.post<MessageResponse>('/auth/verify-email', { token });
    return response.detail;
  },

  /** POST /auth/resend-verification — повторное письмо (нужна активная сессия). */
  async resendVerification(): Promise<string> {
    const response = await api.post<MessageResponse>('/auth/resend-verification');
    return response.detail;
  },

  async logout(): Promise<void> {
    try {
      await api.post<void>('/auth/logout');
    } finally {
      authStorage.clear();
    }
  },

  /** Загружает актуальный профиль и обновляет сохранённого пользователя. */
  async me(): Promise<User> {
    const user = await api.get<User>('/me');
    authStorage.updateUser(user);
    return user;
  },

  /** PATCH /me — профиль, цель, уровень, часы, завершение онбординга. */
  async updateProfile(payload: UserUpdatePayload): Promise<User> {
    return patchProfile(payload);
  },

  /** Сохраняет выбранную профессию как цель пользователя. */
  async setTargetProfession(professionId: string): Promise<User> {
    return patchProfile({ targetProfessionId: professionId });
  },

  /** Сохранить сессию после успешного login/register. */
  persistSession(response: AuthResponse, remember = true) {
    authStorage.setSession(response.accessToken, response.user, remember);
  },

  getCurrentUser(): User | null {
    return authStorage.getUser();
  },

  getAccessToken(): string | null {
    return authStorage.getAccessToken();
  },

  /** Сброс локальной сессии без запроса к бэкенду (токен уже недействителен). */
  clearSession(): void {
    authStorage.clear();
  },
};
