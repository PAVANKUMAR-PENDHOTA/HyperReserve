import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Armchair, CalendarCheck, ShieldCheck, Ticket, Users } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { reservationApi } from '../api/reservationApi';
import { useAuthStore } from '../stores/authStore';
import { Card, PageHeading, Spinner } from '../components/ui';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const canSeeAnalytics = Boolean(user?.permissions?.includes('analytics:view'));
  const canSeeMine = Boolean(user?.permissions?.includes('reservation:view_own'));
  const analytics = useQuery({ queryKey: ['analytics'], queryFn: adminApi.analytics, enabled: canSeeAnalytics });
  const mine = useQuery({ queryKey: ['reservations', 'mine'], queryFn: reservationApi.mine, enabled: canSeeMine });
  if ((canSeeAnalytics && analytics.isLoading) || (canSeeMine && mine.isLoading)) return <Spinner label="Loading your workspace…" />;
  const metrics = analytics.data;
  const shortcuts = [
    { label: 'Browse events', description: 'Explore live events and choose your seats.', to: '/events', icon: CalendarCheck, show: user?.permissions?.includes('event:view') },
    { label: 'My reservations', description: 'Review held and confirmed bookings.', to: '/reservations', icon: Ticket, show: canSeeMine },
    { label: 'Create an event', description: 'Configure venue inventory and pricing.', to: '/manager/events/new', icon: Armchair, show: user?.permissions?.includes('event:create') },
    { label: 'Administration', description: 'Manage roles and access assignments.', to: '/admin', icon: ShieldCheck, show: user?.permissions?.includes('user:manage') },
  ].filter((item) => item.show);
  return <div className="space-y-7"><PageHeading eyebrow="WORKSPACE OVERVIEW" title={`Good to see you, ${user?.name?.split(' ')[0] || 'there'}.`} description="Your reservation workspace, access and live inventory at a glance." />
    {canSeeAnalytics && metrics && <div className="stats-grid"><Stat label="Active events" value={metrics.events} icon={CalendarCheck} /><Stat label="Reservations" value={Object.values(metrics.reservations).reduce((a, b) => a + b, 0)} icon={Ticket} /><Stat label="Seats available" value={metrics.seats.AVAILABLE || 0} icon={Armchair} /><Stat label="Seats sold" value={metrics.seats.SOLD || 0} icon={Users} /></div>}
    {canSeeMine && <Card className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-ink-900">Your reservation activity</p><p className="mt-1 text-sm text-slate-500">{mine.data?.length || 0} reservation record(s) in your account.</p></div><Link className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600" to="/reservations">View reservations <ArrowUpRight className="h-4 w-4" /></Link></Card>}
    <section><div className="mb-4"><h2 className="section-title">Quick actions</h2><p className="section-subtitle">Available actions depend on your assigned permissions.</p></div><div className="shortcut-grid">{shortcuts.map((item) => <Link key={item.to} to={item.to} className="shortcut-card"><div className="shortcut-icon"><item.icon /></div><div className="flex-1"><h3>{item.label}</h3><p>{item.description}</p></div><ArrowUpRight className="h-4 w-4 text-slate-400" /></Link>)}</div></section>
    {analytics.isError && <p className="text-sm text-rose-600">Analytics could not be loaded. Refresh or check your API connection.</p>}
  </div>;
}

function Stat({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Ticket }) {
  return <Card className="stat-card"><div><p>{label}</p><strong>{value.toLocaleString('en-IN')}</strong></div><div className="stat-icon"><Icon /></div></Card>;
}
