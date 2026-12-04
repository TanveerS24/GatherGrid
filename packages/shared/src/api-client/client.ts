export interface ApiErrorDetails {
  status: number;
  code: string;
  message: string;
  requestId?: string;
  details?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly details?: unknown;

  constructor({ status, code, message, requestId, details }: ApiErrorDetails) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

let isRefreshing = false;
let refreshSubscribers: ((success: boolean) => void)[] = [];

function onRefreshed(success: boolean) {
  refreshSubscribers.forEach((cb) => cb(success));
  refreshSubscribers = [];
}

export async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const isBrowser = typeof globalThis !== 'undefined' && 'window' in globalThis;
  const viteApiBase = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL;
  const defaultBase = !isBrowser ? 'http://localhost:4000' : viteApiBase || '';
  const customGlobal = globalThis as typeof globalThis & { __API_BASE_URL__?: string };
  const baseUrl = customGlobal.__API_BASE_URL__ || defaultBase;
  const url = endpoint.startsWith('http') ? endpoint : `${baseUrl}${endpoint}`;

  const requestId =
    (options.headers as Record<string, string>)?.[`X-Request-Id`] ||
    `req-${Math.random().toString(36).slice(2, 10)}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-Id': requestId,
    ...((options.headers as Record<string, string>) || {}),
  };

  const config: RequestInit = {
    ...options,
    headers,
    credentials: 'include', // httpOnly cookie sessions
  };

  let response: Response;
  try {
    response = await fetch(url, config);
  } catch (err: unknown) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: `Unable to reach the server. Please check your connection.${detail}`,
      requestId,
    });
  }

  // Handle 401 with automatic token refresh attempt
  if (response.status === 401 && !endpoint.includes('/auth/refresh') && !endpoint.includes('/auth/login')) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        isRefreshing = false;
        onRefreshed(refreshRes.ok);
        if (refreshRes.ok) {
          return request<T>(endpoint, options);
        }
      } catch {
        isRefreshing = false;
        onRefreshed(false);
      }
    } else {
      const success = await new Promise<boolean>((resolve) => {
        refreshSubscribers.push(resolve);
      });
      if (success) {
        return request<T>(endpoint, options);
      }
    }
  }

  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  const body = (isJson ? await response.json() : null) as Record<string, unknown> | null;

  if (!response.ok) {
    const resolvedRequestId =
      (typeof body?.requestId === 'string' && body.requestId) ||
      response.headers.get('x-request-id') ||
      requestId;

    const defaultCode =
      response.status === 401
        ? 'UNAUTHORIZED'
        : response.status === 403
          ? 'FORBIDDEN'
          : response.status === 400 || response.status === 422
            ? 'VALIDATION_ERROR'
            : response.status === 503
              ? 'SERVICE_UNAVAILABLE'
              : response.status >= 500
                ? 'SERVER_ERROR'
                : 'API_ERROR';

    const code = (typeof body?.code === 'string' && body.code) || defaultCode;

    let message: string;
    if (response.status >= 500) {
      const safeBase =
        response.status === 503
          ? 'Service temporarily unavailable (503). Please try again shortly.'
          : `Server error (${response.status}). Please try again later.`;
      message = `${safeBase} (Ref: ${resolvedRequestId})`;
    } else if (typeof body?.message === 'string' && body.message) {
      message = body.message;
    } else if (response.status === 401) {
      message = 'Authentication required or invalid credentials.';
    } else if (response.status === 403) {
      message = 'You do not have permission to perform this action.';
    } else if (response.status === 400 || response.status === 422) {
      message = 'Please check your input and try again.';
    } else {
      message = response.statusText || `Request failed (${response.status})`;
    }

    throw new ApiError({
      status: response.status,
      code,
      message,
      requestId: resolvedRequestId,
      details: body?.details,
    });
  }

  return (body?.data !== undefined ? body.data : body) as T;
}
