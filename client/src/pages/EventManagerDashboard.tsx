import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Armchair, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { eventApi } from '../api/eventApi';
import { getApiError } from '../api/http';
import { Button, Card, Field, Input, PageHeading } from '../components/ui';

export default function EventManagerDashboard() {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [rows, setRows] = useState(5);
  const [columns, setColumns] = useState(8);
  const [price, setPrice] = useState('499');
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const queryClient = useQueryClient();
  const count = rows * columns;
  const mutation = useMutation({
    mutationFn: eventApi.create,
    onSuccess: (event) => { toast.success(`Event “${event.name}” created.`); queryClient.invalidateQueries({ queryKey: ['events'] }); setName(''); setVenue(''); setStartsAt(''); },
    onError: (error) => toast.error(getApiError(error, 'Event creation failed.')),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const priceMinor = Math.round(Number(price) * 100);
    if (!Number.isSafeInteger(priceMinor) || priceMinor < 1) { toast.error('Enter a valid seat price greater than zero.'); return; }
    if (count < 1 || count > 100000) { toast.error('Seat count must be between 1 and 100,000.'); return; }
    const seats = Array.from({ length: count }, (_, index) => {
      const row = Math.floor(index / columns);
      const column = (index % columns) + 1;
      const rowLabel = String.fromCharCode(65 + row);
      return { seatNumber: `${rowLabel}${column}`, section: 'GENERAL', row: rowLabel, column, x: 60 + (column - 1) * 58, y: 70 + row * 58, priceMinor };
    });
    mutation.mutate({ name: name.trim(), venue: venue.trim(), totalSeats: count, status, startsAt: startsAt ? new Date(startsAt).toISOString() : null, svgMapConfig: { layout: 'grid', stageLabel: 'STAGE', rows, columns }, seats });
  };

  return <div className="space-y-6"><PageHeading eyebrow="EVENT MANAGEMENT" title="Create an event" description="Configure the event, generate a consistent seat inventory and publish it for customers." />
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"><Card><form className="space-y-5" onSubmit={submit}><div className="grid gap-4 sm:grid-cols-2"><Field label="Event name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Example: Product Summit 2027" required minLength={2} maxLength={160} /></Field><Field label="Venue"><Input value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Convention Centre, Hyderabad" required minLength={2} maxLength={200} /></Field></div><Field label="Event date and time"><Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></Field><div className="grid gap-4 sm:grid-cols-3"><Field label="Rows"><Input type="number" min={1} max={20} value={rows} onChange={(e) => setRows(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} /></Field><Field label="Seats per row"><Input type="number" min={1} max={50} value={columns} onChange={(e) => setColumns(Math.min(50, Math.max(1, Number(e.target.value) || 1)))} /></Field><Field label="Price per seat (₹)"><Input type="number" min="1" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required /></Field></div><Field label="Publishing status"><select className="input" value={status} onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}><option value="PUBLISHED">Publish immediately</option><option value="DRAFT">Save as draft</option></select></Field><div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900"><div className="flex items-start gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>The backend requires <strong>totalSeats</strong> to exactly match the supplied seat array. This form generates every seat server-compatible, including unique seat numbers and map coordinates.</p></div></div><Button type="submit" loading={mutation.isPending} className="w-full justify-center sm:w-auto"><Armchair className="h-4 w-4" />Create {status === 'PUBLISHED' ? 'published' : 'draft'} event</Button></form></Card>
      <Card className="h-fit"><p className="eyebrow">INVENTORY PREVIEW</p><h2 className="mt-1 text-2xl font-bold text-ink-900">{count.toLocaleString('en-IN')} seats</h2><p className="mt-1 text-sm text-slate-500">{rows} rows · {columns} seats per row</p><div className="preview-stage">STAGE</div><div className="preview-grid" style={{ gridTemplateColumns: `repeat(${Math.min(columns, 8)}, minmax(0, 1fr))` }}>{Array.from({ length: Math.min(count, 40) }, (_, index) => <span key={index} />)}</div><p className="mt-4 text-xs text-slate-500">Preview is illustrative. The event's seat records and server state are the source of truth.</p></Card>
    </div>
  </div>;
}
