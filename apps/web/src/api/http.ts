import type { ZodType } from 'zod';
import { tokenStorage } from '../lib/token-storage';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'https://localhost:3030/api';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    // Every validation message, when the server has sent several
    readonly messages: string[] = [],
    // Prameter set by endpoints that name the offending field
    readonly field?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

interface ErrorBody {
  message?: string | string[];
  error?: string;
  statusCode?: number;
  field?: string;
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorBody = {};
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    // Non-JSON error
  }

  const messages = Array.isArray(body.message)
    ? body.message
    : body.message
      ? [body.message]
      : [];

  const message =
    messages[0] ?? body.error ?? `Request failed with status ${response.status}`;

  return new ApiError(response.status, message, messages, body.field);
}

// Single-flight refresh
let refreshInFlight: Promise<boolean> | null = null;

let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return false;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (!response.ok) return false;

        const data = (await response.json()) as {
          accessToken: string;
          refreshToken: string;
        };
        tokenStorage.setAccessToken(data.accessToken);
        tokenStorage.setRefreshToken(data.refreshToken);
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => {
          refreshInFlight = null;
        }, 0);
      }
    })();
  }

  return refreshInFlight;
}

export interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  // Query string valued, where undefined and null entries are dropped
  query?: Record<string, string | number | boolean | undefined | null | string[]>;
  // Schema to validate the response
  schema?: ZodType<T>;
  // Parameter to skip the Authorization header (for login, register, public browsing)
  anonymous?: boolean;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: RequestOptions<unknown>['query']): string {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, item);
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

// Custom request function that deals with tokens, refresh and errors
export async function request<T = unknown>(
  path: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  const { method = 'GET', body, query, schema, anonymous = false, signal } = options;

  const send = async (): Promise<Response> => {
    const headers: Record<string, string> = {};

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    if (!anonymous) {
      const token = tokenStorage.getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    return fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  };

  let response = await send();

  // When we get 401 on an authenticated call we try 1 silent token refresh, then retry
  if (response.status === 401 && !anonymous && tokenStorage.getRefreshToken()) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      response = await send();
    } else {
      tokenStorage.clear();
      onSessionExpired?.();
    }
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json();

  if (!schema) return data as T;

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`Response validation failed for ${path}`, parsed.error.issues, data);
    throw new ApiError(response.status, 'The server returned unexpected data');
  }
  return parsed.data;
}

// Function that uploads a single file
export async function uploadFile<T = unknown>(
  path: string,
  file: File,
  options: { field?: string; schema?: ZodType<T> } = {},
): Promise<T> {
  const { field = 'file', schema } = options;

  const send = async (): Promise<Response> => {
    const form = new FormData();
    form.append(field, file);

    const token = tokenStorage.getAccessToken();
    return fetch(buildUrl(path), {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
  };

  let response = await send();

  // We have the same 401 -> refresh -> retry path as request(), so an upload
  // that started with a stale token can recover instead of failing
  if (response.status === 401 && tokenStorage.getRefreshToken()) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      response = await send();
    } else {
      tokenStorage.clear();
      onSessionExpired?.();
    }
  }

  if (!response.ok) throw await toApiError(response);

  const data: unknown = await response.json();
  if (!schema) return data as T;

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`Response validation failed for ${path}`, parsed.error.issues, data);
    throw new ApiError(response.status, 'The server returned unexpected data');
  }
  return parsed.data;
}


// Function that downloads a file with the auth header attached
export async function downloadFile(path: string, filename: string): Promise<void> {
  const token = tokenStorage.getAccessToken();
  const response = await fetch(buildUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) throw await toApiError(response);

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}