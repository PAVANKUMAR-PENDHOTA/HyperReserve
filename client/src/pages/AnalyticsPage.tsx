import { useQuery } from '@tanstack/react-query';
import { Activity, Armchair, CalendarCheck, Ticket } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Card, PageHeading, Spinner } from '../components/ui';

export default function AnalyticsPage() {
  const query = useQuery({ queryKey: ['analytics'], queryFn: adminApi.analytics, refetchInterval: 30000 });
  if (query.isLoading) return <Spinner label="Loading operational analytics…" />;
  if (query.isError || !query.data) return <Card className="border-rose-200"><h2 className="font-semibold text-rose-700">Analytics unavailable</h2><p className="mt-1 text-sm text-slate-500">Check the API and analytics:view permission.</p><button onClick={() => query.refetch()} className="mt-3 text-sm font-semibold text-brand-600">Retry</button></Card>;
  const data = query.data;
  const reservationTotal = Object.values(data.reservations).reduce((sum, value) => sum + value, 0);
  const seatTotal = Object.values(data.seats).reduce((sum, value) => sum + value, 0);
  const metrics = [
    { label: 'Events', value: data.events, icon: CalendarCheck },
    { label: 'Reservations', value: reservationTotal, icon: Ticket },
    { label: 'Total seats', value: seatTotal, icon: Armchair },
    { label: 'Confirmed reservations', value: data.reservations.CONFIRMED || 0, icon: Activity },
  ];
  return <div className="space-y-6"><PageHeading eyebrow="OPERATIONS" title="Analytics" description="Inventory and reservation counts from the backend aggregation endpoints." />
    <div className="stats-grid">{metrics.map((item) => <Card key={item.label} className="stat-card"><div><p>{item.label}</p><strong>{item.value.toLocaleString('en-IN')}</strong></div><div className="stat-icon"><item.icon /></div></Card>)}</div>
    <div className="grid gap-6 lg:grid-cols-2"><Breakdown title="Seat inventory" values={data.seats} total={seatTotal} /><Breakdown title="Reservation lifecycle" values={data.reservations} total={reservationTotal} /></div>
    <p className="text-xs text-slate-500">These counts are snapshots returned by the API. They are not a financial settlement report.</p>
  </div>;
}

function Breakdown({ title, values, total }: { title: string; values: Record<string, number>; total: number }) {
  const colors: Record<string, string> = { AVAILABLE: 'bg-emerald-500', LOCKED: 'bg-amber-400', SOLD: 'bg-rose-500', PENDING_PAYMENT: 'bg-amber-400', CONFIRMED: 'bg-emerald-500', EXPIRED: 'bg-slate-400' };
  return <Card><h2 className="section-title">{title}</h2><p className="mt-1 text-sm text-slate-500">{total.toLocaleString('en-IN')} records</p><div className="mt-5 space-y-4">{Object.entries(values).map(([key, value]) => <div key={key}><div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-slate-700">{key.replaceAll('_', ' ')}</span><strong className="text-ink-900">{value.toLocaleString('en-IN')}</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`${colors[key] || 'bg-brand-500'} h-full rounded-full`} style={{ width: `${total ? Math.min(100, value / total * 100) : 0}%` }} /></div></div>)}</div></Card>;
}
