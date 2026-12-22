import { client, extractData } from './client';
import type { ApiEnvelope, LoginPayload, RegisterPayload, User } from '../types';

export interface AuthEnvelope {
  user: User;
  accessToken: string;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthEnvelope> {
    const response = await client.post<ApiEnvelope<AuthEnvelope>>('/auth/login', payload);
    return extractData(response);
  },

  async register(payload: RegisterPayload): Promise<AuthEnvelope> {
    const response = await client.post<ApiEnvelope<AuthEnvelope>>('/auth/register', payload);
    return extractData(response);
  },

  async me(): Promise<User> {
    const response = await client.get<ApiEnvelope<{ user: User }>>('/auth/me');
    return extractData(response).user;
  },
};