import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, CalendarDays, MapPin, Ticket } from 'lucide-react';
import { eventApi } from '../api/eventApi';
import { Card, PageHeading, Spinner, StatusPill } from '../components/ui';
import VenueMap from '../components/VenueMap';
import LiveSeatFeed from '../components/LiveSeatFeed';
import CustomerCheckout from '../features/reservations/CustomerCheckout';
import { formatDate, formatMoney } from '../lib/format';
import { useAuthStore } from '../stores/authStore';
import { useJoinEventRoom } from '../realtime/SocketProvider';

export default function EventDetailsPage() {
  const { eventId = '' } = useParams();
  const canCreateReservation = useAuthStore((state) => Boolean(state.user?.permissions?.includes('reservation:create')));
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const query = useQuery({ queryKey: ['event', eventId], queryFn: () => eventApi.get(eventId), enabled: Boolean(eventId), refetchOnWindowFocus: true });
  useJoinEventRoom(eventId);
  const { event, seats } = query.data || {};
  const counts = useMemo(() => ({
    available: (seats || []).filter((seat) => seat.status === 'AVAILABLE').length,
    locked: (seats || []).filter((seat) => seat.status === 'LOCKED').length,
    sold: (seats || []).filter((seat) => seat.status === 'SOLD').length,
  }), [seats]);
  useEffect(() => {
    if (!seats) return;
    const available = new Set(seats.filter((seat) => seat.status === 'AVAILABLE').map((seat) => seat._id));
    setSelectedSeatIds((current) => current.filter((id) => available.has(id)));
  }, [seats]);
  const selectedTotal = useMemo(() => (seats || []).filter((seat) => selectedSeatIds.includes(seat._id)).reduce((sum, seat) => sum + seat.priceMinor, 0), [seats, selectedSeatIds]);
  const toggleSeat = (id: string) => setSelectedSeatIds((current) => {
    if (current.includes(id)) return current.filter((item) => item !== id);
    const configuredMax = Number(import.meta.env.VITE_MAX_HOLD_SEATS || 8);
    const maxSeats = Number.isFinite(configuredMax) && configuredMax > 0 ? configuredMax : 8;
    if (current.length >= maxSeats) { toast.error(`You can hold at most ${maxSeats} seats per reservation.`); return current; }
    return [...current, id];
  });

  if (query.isLoading) return <Spinner label="Loading the venue map…" />;
  if (query.isError || !event || !seats) return <div className="space-y-4"><Link to="/events" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600"><ArrowLeft className="h-4 w-4" />Back to events</Link><Card className="border-rose-200"><h2 className="font-semibold text-rose-700">Event unavailable</h2><p className="mt-1 text-sm text-slate-600">The event may have been removed or your account cannot view it.</p><button className="mt-3 text-sm font-semibold text-brand-600" onClick={() => query.refetch()}>Retry</button></Card></div>;

  return <div className="space-y-6"><Link to="/events" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600"><ArrowLeft className="h-4 w-4" />All events</Link>
    <PageHeading eyebrow="EVENT SEAT INVENTORY" title={event.name} description={`${event.venue} · ${formatDate(event.startsAt)}`} action={<StatusPill value={event.status} />} />
    <div className="event-summary-grid"><Card className="event-summary-card"><span><Ticket /></span><div><p>Total inventory</p><strong>{event.totalSeats.toLocaleString('en-IN')}</strong></div></Card><Card className="event-summary-card"><span className="text-emerald-600"><CalendarDays /></span><div><p>Available now</p><strong>{counts.available.toLocaleString('en-IN')}</strong></div></Card><Card className="event-summary-card"><span className="text-amber-600"><MapPin /></span><div><p>Temporarily held</p><strong>{counts.locked.toLocaleString('en-IN')}</strong></div></Card></div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"><section className="min-w-0 space-y-4"><Card><div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="section-title">Choose your seats</h2><p className="section-subtitle">Tap or click available seats to select them.</p></div><LiveSeatFeed /></div><VenueMap seats={seats} selectedSeatIds={selectedSeatIds} onToggle={toggleSeat} /></Card></section><aside className="space-y-4">{canCreateReservation ? <CustomerCheckout event={event} seatIds={selectedSeatIds} totalMinor={selectedTotal} onClearSelection={() => setSelectedSeatIds([])} /> : <Card><h3 className="font-semibold text-ink-900">Seat inventory access</h3><p className="mt-2 text-sm text-slate-500">Your current role can view live availability, but does not have permission to reserve seats.</p></Card>}{selectedSeatIds.length > 0 && <Card><p className="text-sm font-semibold text-ink-900">Your selection</p><p className="mt-2 break-words text-sm text-slate-500">{seats.filter((seat) => selectedSeatIds.includes(seat._id)).map((seat) => seat.seatNumber).join(', ')}</p><div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-sm text-slate-500">Estimated total</span><strong className="text-lg text-ink-900">{formatMoney(selectedTotal)}</strong></div><button onClick={() => setSelectedSeatIds([])} className="mt-3 text-sm font-semibold text-rose-600">Clear selection</button></Card>}</aside></div>
  </div>;
}
