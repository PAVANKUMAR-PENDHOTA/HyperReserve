import { http } from './http';
import type { ApiEnvelope, AuthUser } from '../types';

export const authApi = {
  async login(input: { email: string; password: string }) {
    const { data } = await http.post<ApiEnvelope<{ user: AuthUser; token: string }>>('/auth/login', input);
    return data.data;
  },
  async register(input: { name: string; email: string; password: string }) {
    const { data } = await http.post<ApiEnvelope<{ user: AuthUser; token: string }>>('/auth/register', input);
    return data.data;
  },
  async me() {
    const { data } = await http.get<ApiEnvelope<{ user: AuthUser }>>('/auth/me');
    return data.data.user;
  },
};
