import { http } from './http';
import type { ApiEnvelope, Reservation } from '../types';

export const reservationApi = {
  async hold(input: { eventId: string; seatIds: string[] }) {
    const { data } = await http.post<ApiEnvelope<{ reservation: Reservation }>>('/reservations/hold', input);
    return data.data.reservation;
  },
  async mine() {
    const { data } = await http.get<ApiEnvelope<{ reservations: Reservation[] }>>('/reservations/my');
    return data.data.reservations;
  },
  async all(params?: { page?: number; limit?: number; status?: string }) {
    const { data } = await http.get<ApiEnvelope<{ items: Reservation[]; total: number; page: number; pages: number }>>('/reservations/all', { params });
    return data.data;
  },
  async release(id: string) {
    const { data } = await http.post<ApiEnvelope<{ reservation: Reservation }>>(`/reservations/release/${id}`);
    return data.data.reservation;
  },
};
