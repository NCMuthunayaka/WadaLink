import { env } from '@/config/env';
import { mockAuthGateway } from '@/services/mock/auth';
import type {
  AuthSession,
  ForgotPasswordInput,
  GoogleLoginInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@/types/auth';
import type { User } from '@/types/user';
import { http } from './client';
import { mapAuthResponse, mapUser, type AuthResponseDto, type UserDto } from './mappers';

export interface AuthGateway {
  login(input: LoginInput): Promise<AuthSession>;
  register(input: RegisterInput): Promise<AuthSession>;
  loginWithGoogle(input: GoogleLoginInput): Promise<AuthSession>;
  forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }>;
  resetPassword(input: ResetPasswordInput): Promise<{ message: string }>;
  me(): Promise<User>;
}

// Real backend: /api/v1/auth/* endpoints.
const httpAuthGateway: AuthGateway = {
  async login(input) {
    const { data } = await http.post<AuthResponseDto>('/auth/login', {
      email: input.email,
      password: input.password,
    });
    return mapAuthResponse(data);
  },

  async register(input) {
    const { data } = await http.post<AuthResponseDto>('/auth/register', {
      full_name: input.name,
      email: input.email,
      password: input.password,
      phone: input.phone ?? null,
      role: input.role,
      ...(input.role === 'provider' ? { service_category_ids: input.serviceCategoryIds ?? [] } : {}),
    });
    return mapAuthResponse(data);
  },

  async loginWithGoogle(input) {
    const { data } = await http.post<AuthResponseDto>('/auth/google', {
      id_token: input.idToken,
      role: input.role,
      ...(input.role === 'provider' && input.serviceCategoryIds
        ? { service_category_ids: input.serviceCategoryIds }
        : {}),
    });
    return mapAuthResponse(data);
  },

  async forgotPassword(input) {
    const { data } = await http.post<{ message: string }>('/auth/forgot-password', {
      email: input.email,
    });
    return data;
  },

  async resetPassword(input) {
    const { data } = await http.post<{ message: string }>('/auth/reset-password', {
      email: input.email,
      code: input.code,
      new_password: input.newPassword,
    });
    return data;
  },

  async me() {
    const { data } = await http.get<UserDto>('/auth/me');
    return mapUser(data);
  },
};

export const authGateway: AuthGateway = env.useMock ? mockAuthGateway : httpAuthGateway;