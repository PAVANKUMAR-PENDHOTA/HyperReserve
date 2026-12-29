import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, Ticket } from 'lucide-react';
import { eventApi } from '../api/eventApi';
import { Card, EmptyState, PageHeading, Spinner, StatusPill } from '../components/ui';
import { formatDate } from '../lib/format';

export default function EventsPage() {
  const query = useQuery({ queryKey: ['events'], queryFn: eventApi.list, staleTime: 15000 });
  if (query.isLoading) return <Spinner label="Finding events…" />;
  if (query.isError) return <div className="space-y-5"><PageHeading eyebrow="DISCOVER" title="Events" description="Live events and seat inventory." /><Card className="border-rose-200"><p className="font-semibold text-rose-700">Could not load events</p><p className="mt-1 text-sm text-slate-600">Check that the backend is running and your account has event:view permission.</p><button className="mt-3 text-sm font-semibold text-brand-600" onClick={() => query.refetch()}>Try again</button></Card></div>;
  const events = query.data || [];
  return <div className="space-y-6"><PageHeading eyebrow="DISCOVER" title="Find your next experience" description="Choose an event, view the live seat map and reserve available seats." />
    {events.length === 0 ? <EmptyState title="No published events yet" description="When an event manager publishes an event, it will appear here." /> : <div className="event-grid">{events.map((event) => <Card key={event._id} className="event-card"><div className="event-card-banner"><div className="event-banner-glow" /><div className="event-banner-icon"><Ticket /></div><span className="event-banner-tag">LIVE INVENTORY</span></div><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="event-card-title">{event.name}</h2><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{event.venue}</p></div><StatusPill value={event.status} /></div><div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-500"><span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{formatDate(event.startsAt)}</span><span>{event.totalSeats.toLocaleString('en-IN')} seats</span></div><Link to={`/events/${event._id}`} className="btn btn-primary mt-4 w-full justify-center">View seat map</Link></Card>)}</div>}
  </div>;
}
