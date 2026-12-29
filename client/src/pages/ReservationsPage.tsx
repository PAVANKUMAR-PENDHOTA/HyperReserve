import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CalendarDays, Ticket } from 'lucide-react';
import { reservationApi } from '../api/reservationApi';
import { Card, EmptyState, PageHeading, Spinner, StatusPill } from '../components/ui';
import { formatDate } from '../lib/format';

export default function ReservationsPage() {
  const query = useQuery({ queryKey: ['reservations', 'mine'], queryFn: reservationApi.mine });
  if (query.isLoading) return <Spinner label="Loading your reservations…" />;
  if (query.isError) return <Card className="border-rose-200"><h2 className="font-semibold text-rose-700">Reservations unavailable</h2><p className="mt-1 text-sm text-slate-500">Your session may have expired or the API is unavailable.</p><button className="mt-3 text-sm font-semibold text-brand-600" onClick={() => query.refetch()}>Retry</button></Card>;
  const reservations = query.data || [];
  return <div className="space-y-6"><PageHeading eyebrow="YOUR ACCOUNT" title="My reservations" description="Track active holds, confirmed seats and expired reservations." />
    {!reservations.length ? <EmptyState title="No reservations yet" description="Your next event experience starts with choosing an available seat." action={<Link to="/events" className="btn btn-primary mt-3">Browse events</Link>} /> : <div className="space-y-3">{reservations.map((reservation) => {
      const event = typeof reservation.eventId === 'object' ? reservation.eventId : null;
      const seatNames = reservation.seats.map((seat) => typeof seat === 'object' ? seat.seatNumber : String(seat).slice(-6)).join(', ');
      return <Card key={reservation._id} className="reservation-row"><div className="flex min-w-0 items-start gap-3"><div className="reservation-icon"><Ticket /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold text-ink-900">{event?.name || 'Event reservation'}</h3><StatusPill value={reservation.status} /></div><p className="mt-1 text-sm text-slate-500">{event?.venue || 'Venue details unavailable'}</p><p className="mt-2 text-xs text-slate-500">Seats: {seatNames || '—'}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400"><CalendarDays className="h-3.5 w-3.5" />Created {formatDate(reservation.createdAt)}</p></div></div><div className="reservation-meta"><span className="text-xs text-slate-400">Reservation ID</span><strong>{reservation._id.slice(-8).toUpperCase()}</strong></div></Card>;
    })}</div>}
  </div>;
}
