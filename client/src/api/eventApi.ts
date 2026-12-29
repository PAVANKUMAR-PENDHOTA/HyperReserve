import { http } from './http';
import type { ApiEnvelope, EventRecord, Seat } from '../types';

export const eventApi = {
  async list() {
    const { data } = await http.get<ApiEnvelope<{ events: EventRecord[] }>>('/events');
    return data.data.events;
  },
  async get(id: string) {
    const { data } = await http.get<ApiEnvelope<{ event: EventRecord; seats: Seat[] }>>(`/events/${id}`);
    return data.data;
  },
  async create(input: Record<string, unknown>) {
    const { data } = await http.post<ApiEnvelope<{ event: EventRecord }>>('/events', input);
    return data.data.event;
  },
  async update(id: string, input: Record<string, unknown>) {
    const { data } = await http.put<ApiEnvelope<{ event: EventRecord }>>(`/events/${id}`, input);
    return data.data.event;
  },
  async remove(id: string) {
    await http.delete(`/events/${id}`);
  },
};
