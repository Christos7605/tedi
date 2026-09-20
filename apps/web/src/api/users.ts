import {
  AdminUserSchema,
  UserProfileSchema,
  paginated,
  type AdminUser,
  type Paginated,
  type UserProfile,
  type UserStatus,
} from '@tedi/shared';
import { request } from './http';

export interface UserListQuery {
  page?: number;
  limit?: number;
  status?: UserStatus;
  search?: string;
}

// Actions of admin that are related to users
export const usersApi = {
  me(): Promise<UserProfile> {
    return request('/users/me', { schema: UserProfileSchema });
  },

  list(query: UserListQuery = {}): Promise<Paginated<AdminUser>> {
    return request('/users', { query: { ...query }, schema: paginated(AdminUserSchema) });
  },

  detail(id: string): Promise<AdminUser> {
    return request(`/users/${id}`, { schema: AdminUserSchema });
  },

  approve(id: string): Promise<AdminUser> {
    return request(`/users/${id}/approve`, { method: 'PATCH', schema: AdminUserSchema });
  },

  reject(id: string, reason: string): Promise<AdminUser> {
    return request(`/users/${id}/reject`, {
      method: 'PATCH',
      body: { reason },
      schema: AdminUserSchema,
    });
  },
};