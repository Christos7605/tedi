import { redirect } from '@tanstack/react-router';
import type { AuthState } from './auth-context';

// Route guards for beforeLoad parameter
// Just a convenience, because the API enforces authorization on every request
export interface RouterContext {
  auth: AuthState;
}

// Function that sends unauthenticated visitors to the welcome page, remembering where they were going
export function requireAuth(auth: AuthState, redirectTo: string): void {
  if (auth.isLoading) return;
  if (!auth.isAuthenticated) {
    throw redirect({ to: '/login', search: { redirect: redirectTo } });
  }
}

// Function that checks if the user is admin for admin only pages
export function requireAdmin(auth: AuthState, redirectTo: string): void {
  requireAuth(auth, redirectTo);
  if (!auth.isLoading && !auth.isAdmin) {
    throw redirect({ to: '/' });
  }
}

// Function that keeps signed-in users off the login and registration screens
export function requireGuest(auth: AuthState): void {
  if (auth.isLoading) return;
  if (auth.isAuthenticated) {
    throw redirect({ to: '/' });
  }
}