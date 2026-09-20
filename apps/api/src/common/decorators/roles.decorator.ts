import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@tedi/shared';

// Key to be associated with the role of each user
export const ROLES_KEY = 'roles';

// Set the key to a certain role to restrict a route to this role
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);