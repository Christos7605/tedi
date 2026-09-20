import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UserRole, UserStatus, type RegisterInput, type UserProfile } from '@tedi/shared';
import { authApi } from '../api/auth';
import { setSessionExpiredHandler } from '../api/http';
import { tokenStorage } from './token-storage';

export interface AuthState {
  user: UserProfile | null;
  // Parameter that stays true until the initial session restore finishes, and routes must wait for it
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<{ id: string; username: string; message: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

let restoreInFlight: Promise<UserProfile | null> | null = null;

async function restoreSession(): Promise<UserProfile | null> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return null;

  if (!restoreInFlight) {
    restoreInFlight = (async () => {
      try {
        const tokens = await authApi.refresh(refreshToken);
        // Discarding the rotated token because the
        // component unmounted would strand the session on a dead token
        tokenStorage.setAccessToken(tokens.accessToken);
        tokenStorage.setRefreshToken(tokens.refreshToken);
        return tokens.user;
      } catch {
        tokenStorage.clear();
        return null;
      }
    })();
  }

  return restoreInFlight;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    // A different user must never see the previous one's cached data.
    queryClient.clear();
  }, [queryClient]);

  // Exchange the stored refresh token for a live session on first load
  useEffect(() => {
    let cancelled = false;

    void restoreSession()
      .then((restored) => {
        if (cancelled) return;
        setUser(restored);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      queryClient.clear();
    });
    return () => setSessionExpiredHandler(null);
  }, [queryClient]);

  const login = useCallback(async (username: string, password: string): Promise<UserProfile> => {
    const tokens = await authApi.login(username, password);
    tokenStorage.setAccessToken(tokens.accessToken);
    tokenStorage.setRefreshToken(tokens.refreshToken);
    // A fresh sign-in supersedes any earlier restore attempt
    restoreInFlight = null;
    setUser(tokens.user);
    return tokens.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await authApi.register(input);
    // No tokens are issued: the account is PENDING until an admin approves it
    return { id: result.id, username: result.username, message: result.message };
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
      }
    }
    restoreInFlight = null;
    clearSession();
  }, [clearSession]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null && user.status === UserStatus.APPROVED,
      isAdmin: user?.role === UserRole.ADMIN,
      login,
      register,
      logout,
    }),
    [user, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}