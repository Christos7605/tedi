import {
  AuthTokensSchema,
  RegistrationResultSchema,
  UsernameAvailabilitySchema,
  type AuthTokens,
  type RegisterInput,
  type RegistrationResult,
  type UsernameAvailability,
} from '@tedi/shared';
import { request } from './http';

// Actions that a user can make
export const authApi = {
  login(username: string, password: string): Promise<AuthTokens> {
    return request('/auth/login', {
      method: 'POST',
      body: { username, password },
      schema: AuthTokensSchema,
      anonymous: true,
    });
  },

  register(input: RegisterInput): Promise<RegistrationResult> {
    return request('/auth/register', {
      method: 'POST',
      body: input,
      schema: RegistrationResultSchema,
      anonymous: true,
    });
  },

  refresh(refreshToken: string): Promise<AuthTokens> {
    return request('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
      schema: AuthTokensSchema,
      anonymous: true,
    });
  },

  logout(refreshToken: string): Promise<{ success: true }> {
    return request('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
      anonymous: true,
    });
  },

  // Immediate check for the availability of a name
  usernameAvailable(username: string): Promise<UsernameAvailability> {
    return request('/auth/username-available', {
      query: { username },
      schema: UsernameAvailabilitySchema,
      anonymous: true,
    });
  },
};