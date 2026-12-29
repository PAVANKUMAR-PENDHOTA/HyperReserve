import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../stores/authStore';

type ConnectionState = 'offline' | 'connecting' | 'connected' | 'reconnecting';
interface RealtimeContextValue {
  status: ConnectionState;
  lastSeatUpdate: { eventId: string; status: string; seatIds: string[]; at: string } | null;
  socket: Socket | null;
}
const RealtimeContext = createContext<RealtimeContextValue>({ status: 'offline', lastSeatUpdate: null, socket: null });
const socketUrl = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000';

export function SocketProvider({ children }: { children: ReactNode }) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ConnectionState>('offline');
  const [lastSeatUpdate, setLastSeatUpdate] = useState<RealtimeContextValue['lastSeatUpdate']>(null);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!token) { setStatus('offline'); setSocket(null); return; }
    setStatus('connecting');
    const client = io(socketUrl, { auth: { token }, transports: ['websocket', 'polling'], reconnection: true, reconnectionAttempts: Infinity, timeout: 10000 });
    setSocket(client);
    client.on('connect', () => setStatus('connected'));
    client.on('disconnect', () => setStatus('reconnecting'));
    client.on('connect_error', () => setStatus('reconnecting'));
    client.on('seats:updated', (payload: { eventId: string; status: string; seatIds: string[] }) => {
      setLastSeatUpdate({ ...payload, at: new Date().toISOString() });
      queryClient.setQueryData<{ event: { _id: string }; seats: Array<{ _id: string; status: string; lockedUntil?: string | null }> }>(['event', String(payload.eventId)], (current) => {
        if (!current) return current;
        const idSet = new Set((payload.seatIds || []).map(String));
        return { ...current, seats: current.seats.map((seat) => idSet.has(String(seat._id)) ? { ...seat, status: payload.status, lockedUntil: payload.status === 'LOCKED' ? undefined : null } : seat) };
      });
      queryClient.invalidateQueries({ queryKey: ['event', String(payload.eventId)] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    });
    // MongoDB Change Streams emit individual seat:changed events; service-level events may batch IDs.
    client.on('seat:changed', (payload: { eventId: string; seat: { id: string; status: string; lockedUntil?: string | null } }) => {
      setLastSeatUpdate({ eventId: String(payload.eventId), seatIds: [String(payload.seat.id)], status: payload.seat.status, at: new Date().toISOString() });
      queryClient.setQueryData<{ event: { _id: string }; seats: Array<{ _id: string; status: string; lockedUntil?: string | null }> }>(['event', String(payload.eventId)], (current) => {
        if (!current) return current;
        return { ...current, seats: current.seats.map((seat) => String(seat._id) === String(payload.seat.id) ? { ...seat, status: payload.seat.status, lockedUntil: payload.seat.lockedUntil ?? null } : seat) };
      });
      queryClient.invalidateQueries({ queryKey: ['event', String(payload.eventId)] });
    });
    return () => { client.removeAllListeners(); client.disconnect(); };
  }, [token, queryClient]);

  const value = useMemo(() => ({ status, lastSeatUpdate, socket }), [status, lastSeatUpdate, socket]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() { return useContext(RealtimeContext); }

export function useJoinEventRoom(eventId?: string) {
  const { socket, status } = useRealtime();
  useEffect(() => {
    if (!socket || status !== 'connected' || !eventId) return;
    socket.emit('event:join', eventId, () => undefined);
  }, [socket, status, eventId]);
}
