import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { reservationApi } from '../api/reservationApi';
import { getApiError } from '../api/http';
import { Button, Card, PageHeading, Spinner, StatusPill } from '../components/ui';
import { useAuthStore } from '../stores/authStore';

export default function SupportReservationsPage() {
  const [status, setStatus] = useState('');
  const canRelease = useAuthStore((state) => Boolean(state.user?.permissions?.includes('reservation:release')));
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['reservations', 'all', status], queryFn: () => reservationApi.all({ limit: 100, page: 1, status: status || undefined }) });
  const release = useMutation({ mutationFn: reservationApi.release, onSuccess: () => { toast.success('Reservation released.'); queryClient.invalidateQueries({ queryKey: ['reservations', 'all'] }); }, onError: (error) => toast.error(getApiError(error)) });
  if (query.isLoading) return <Spinner label="Loading reservation desk…" />;
  if (query.isError) return <Card className="border-rose-200"><p className="font-semibold text-rose-700">Could not load reservations</p><Button className="mt-3" variant="secondary" onClick={() => query.refetch()}>Retry</Button></Card>;
  return <div className="space-y-6"><PageHeading eyebrow="SUPPORT OPERATIONS" title="Reservation desk" description="Review reservation status and release a pending hold when authorized." action={<Button variant="secondary" onClick={() => query.refetch()}><RefreshCw className="h-4 w-4" />Refresh</Button>} />
    <Card><div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-ink-900">Reservation records</p><p className="text-sm text-slate-500">{query.data?.total || 0} total result(s)</p></div><select className="input sm:max-w-52" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="PENDING_PAYMENT">Pending payment</option><option value="CONFIRMED">Confirmed</option><option value="EXPIRED">Expired</option></select></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Reservation</th><th>Customer</th><th>Event</th><th>Status</th><th>Expires</th><th>Action</th></tr></thead><tbody>{(query.data?.items || []).map((item) => <tr key={item._id}><td className="font-mono text-xs">{item._id.slice(-8)}</td><td>{(typeof item.userId === 'object' ? item.userId?.name : undefined) || '—'}</td><td>{(typeof item.eventId === 'object' ? item.eventId.name : undefined) || '—'}</td><td><StatusPill value={item.status} /></td><td className="text-xs text-slate-500">{new Date(item.expiresAt).toLocaleString()}</td><td>{item.status === 'PENDING_PAYMENT' && canRelease ? <Button variant="danger" className="min-h-8 px-3 py-1.5 text-xs" loading={release.isPending && release.variables === item._id} onClick={() => release.mutate(item._id)}>Release</Button> : <span className="text-xs text-slate-400">{item.status === 'PENDING_PAYMENT' ? 'View only' : '—'}</span>}</td></tr>)}</tbody></table></div>
      {!query.data?.items.length && <p className="py-8 text-center text-sm text-slate-500">No reservations match this filter.</p>}
    </Card>
  </div>;
}
