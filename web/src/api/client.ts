import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiEnvelope, ApiErrorShape } from '../types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
const TOKEN_STORAGE_KEY = 'nvb_access_token';

export class ApiError extends Error {
  readonly status: number | undefined;
  readonly fieldErrors: Record<string, string[]> | undefined;

  constructor(message: string, status?: number, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export const tokenStore = {
  get(): string | null {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw || raw === 'undefined' || raw === 'null' || raw.trim() === '') return null;
    return raw;
  },
  set(token: string | null): void {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  },
};

export const client = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStore.get();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.delete('Authorization');
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorShape>) => {
    if (axios.isCancel(error)) {
      return Promise.reject(new ApiError('request cancelled'));
    }
    const status = error.response?.status;
    const data = error.response?.data;
    const message = data?.message ?? error.message ?? 'Unexpected network error. Please try again.';
    return Promise.reject(new ApiError(message, status, data?.fieldErrors));
  },
);

/** Backend responses are wrapped in `{ success, message?, data }` envelopes. */
export const extractData = <T>(resp: { data: ApiEnvelope<T> }): T => resp.data.data;

export { BASE_URL };