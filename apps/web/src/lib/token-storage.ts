// Storage where the 2 tokens (access and refresh) live
const REFRESH_KEY = 'tedi.refreshToken';

let accessToken: string | null = null;

export const tokenStorage = {
  // Access token is kept in a module variable only, not in local storage
  getAccessToken(): string | null {
    return accessToken;
  },

  setAccessToken(token: string | null): void {
    accessToken = token;
  },

  // Refresh token is kept in local storage
  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },

  setRefreshToken(token: string | null): void {
    try {
      if (token) localStorage.setItem(REFRESH_KEY, token);
      else localStorage.removeItem(REFRESH_KEY);
    } catch {
    }
  },

  clear(): void {
    accessToken = null;
    this.setRefreshToken(null);
  },
};