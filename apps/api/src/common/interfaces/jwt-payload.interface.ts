import type { UserRole } from '@tedi/shared';

// Interface structure for the JwtPayload
export interface JwtPayload {
  // Subject (user's UUID), username and role
  sub: string;
  username: string;
  role: UserRole;
}

// The structure that the JWT strategy attaches to the request after validation
export interface AuthenticatedUser {
  // Id, username and role
  id: string;
  username: string;
  role: UserRole;
}