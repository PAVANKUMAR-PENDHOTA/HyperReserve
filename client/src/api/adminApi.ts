import { http } from './http';
import type { ApiEnvelope } from '../types';

export const adminApi = {
  async assignRole(input: { userId: string; roleName: string }) {
    const { data } = await http.post<ApiEnvelope<{ userId: string; roleName: string; roles: string[] }>>('/users/assign-role', input);
    return data.data;
  },
  async analytics() {
    const { data } = await http.get<ApiEnvelope<{ events: number; reservations: Record<string, number>; seats: Record<string, number> }>>('/analytics');
    return data.data;
  },
};
