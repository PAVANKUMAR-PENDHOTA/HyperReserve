import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock3, CreditCard, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { paymentApi } from '../../api/paymentApi';
import { reservationApi } from '../../api/reservationApi';
import { getApiError } from '../../api/http';
import { useAuthStore } from '../../stores/authStore';
import type { EventRecord, PaymentRecord, Reservation } from '../../types';
import { formatMoney, makeIdempotencyKey } from '../../lib/format';
import { Button, Card } from '../../components/ui';

declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, callback: (error: unknown) => void) => void }; }
}

async function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
    if (existing) { existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true }); existing.addEventListener('error', () => resolve(false), { once: true }); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true; script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve(Boolean(window.Razorpay)); script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface Props {
  event: EventRecord;
  seatIds: string[];
  totalMinor: number;
  onClearSelection: () => void;
}

export default function CustomerCheckout({ event, seatIds, totalMinor, onClearSelection }: Props) {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const paymentStatusQuery = useQuery({
    queryKey: ['payment', payment?._id],
    queryFn: () => paymentApi.status(payment!._id),
    enabled: Boolean(payment?._id) && !done,
    refetchInterval: (query) => query.state.data?.status === 'SUCCEEDED' || query.state.data?.status === 'FAILED' ? false : 3000,
    retry: false,
  });

  useEffect(() => {
    if (paymentStatusQuery.data?.status === 'SUCCEEDED' && !done) {
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
      queryClient.invalidateQueries({ queryKey: ['reservations', 'mine'] });
    }
    if (paymentStatusQuery.data?.status === 'FAILED') setError('The payment provider reported a failed payment. Check your reservation status before trying again.');
  }, [paymentStatusQuery.data?.status, done, queryClient, event._id]);

  const createIntent = async (reservationId: string, key: string) => {
    const result = await paymentApi.createIntent(reservationId, key);
    setPayment(result);
    return result;
  };

  const startCheckout = async () => {
    if (!seatIds.length || busy) return;
    setBusy(true); setError('');
    let holdCreated = false;
    try {
      const hold = await reservationApi.hold({ eventId: event._id, seatIds });
      holdCreated = true;
      setReservation(hold); onClearSelection();
      const key = makeIdempotencyKey();
      setIdempotencyKey(key);
      const intent = await createIntent(hold._id, key);
      toast.success('Seats held. Complete payment before the hold expires.');
      if (intent.provider === 'razorpay') await openRazorpay(intent);
    } catch (cause) {
      setError(getApiError(cause, 'Could not start checkout. Refresh the seat map and try again.'));
      if (!holdCreated) { onClearSelection(); queryClient.invalidateQueries({ queryKey: ['event', event._id] }); }
    } finally { setBusy(false); }
  };

  const retryIntent = async () => {
    if (!reservation || !idempotencyKey || busy) return;
    setBusy(true); setError('');
    try {
      const intent = await createIntent(reservation._id, idempotencyKey);
      if (intent.provider === 'razorpay') await openRazorpay(intent);
    } catch (cause) { setError(getApiError(cause, 'Could not create the payment order. Retry with the same idempotency key.')); }
    finally { setBusy(false); }
  };

  const retryPaymentAttempt = async () => {
    if (!reservation || busy) return;
    setBusy(true); setError(''); setPayment(null);
    try {
      const nextKey = makeIdempotencyKey();
      setIdempotencyKey(nextKey);
      const intent = await createIntent(reservation._id, nextKey);
      if (intent.provider === 'razorpay') await openRazorpay(intent);
    } catch (cause) { setError(getApiError(cause, 'Could not start a new payment attempt. The original seat hold may have expired.')); }
    finally { setBusy(false); }
  };

  const retryRazorpay = async () => {
    if (!payment) return;
    setBusy(true); setError('');
    try { await openRazorpay(payment); } catch (cause) { setError(getApiError(cause, 'Could not open Razorpay checkout.')); }
    finally { setBusy(false); }
  };

  const openRazorpay = async (intent: PaymentRecord) => {
    const key = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!key) throw new Error('Set VITE_RAZORPAY_KEY_ID in client/.env.local before using Razorpay checkout.');
    const loaded = await loadRazorpay();
    if (!loaded || !window.Razorpay) throw new Error('Razorpay Checkout could not load. Check your network connection and retry.');
    const checkout = new window.Razorpay({
      key, amount: intent.amountMinor, currency: intent.currency, name: 'HyperReserve',
      description: `Reservation for ${event.name}`, order_id: intent.providerOrderId,
      prefill: { name: user?.name || '', email: user?.email || '' },
      theme: { color: '#4f46e5' },
      handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          await paymentApi.verifyRazorpay(response);
          setDone(true); toast.success('Payment verified. Your seats are confirmed.');
          queryClient.invalidateQueries({ queryKey: ['event', event._id] });
          queryClient.invalidateQueries({ queryKey: ['reservations', 'mine'] });
        } catch (cause) { setError(getApiError(cause, 'Payment was received but verification has not completed. Check your reservation status before retrying.')); }
      },
      modal: { ondismiss: () => toast('Checkout closed. Your seat hold remains until its timer expires.') },
    });
    checkout.on('payment.failed', (failure) => setError(getApiError(failure, 'Payment failed. Your seat hold remains active until expiry.')));
    checkout.open();
  };

  const completeMock = async () => {
    if (!payment || busy) return;
    setBusy(true); setError('');
    try {
      await paymentApi.completeMock(payment._id);
      setDone(true); toast.success('Mock payment accepted. Reservation confirmed.');
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
      queryClient.invalidateQueries({ queryKey: ['reservations', 'mine'] });
    } catch (cause) { setError(getApiError(cause, 'Mock payment could not be completed. Ensure the backend mock-payment route is enabled.')); }
    finally { setBusy(false); }
  };

  if (done) return <Card className="checkout-card border-emerald-200"><div className="success-mark"><ShieldCheck /></div><h3>Reservation confirmed</h3><p>Your payment was verified by the server. Your seats are now marked as SOLD.</p><Button className="mt-4 w-full justify-center" onClick={() => { setReservation(null); setPayment(null); setIdempotencyKey(''); setDone(false); }}>Reserve more seats</Button></Card>;

  if (reservation && !payment) return <Card className="checkout-card"><p className="eyebrow">SEATS ON HOLD</p><h3>Payment setup needs a retry</h3><p className="mt-2 text-sm text-slate-500">Your reservation is saved. Retry payment setup using the same idempotency key; do not create another hold.</p><p className="mt-4 flex items-center gap-2 text-xs text-amber-700"><Clock3 className="h-4 w-4" />Hold expires {new Date(reservation.expiresAt).toLocaleTimeString()}.</p><Button className="mt-5 w-full justify-center" loading={busy} onClick={retryIntent}>Retry payment setup</Button>{error && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}</Card>;

  if (reservation && payment) return <Card className="checkout-card"><div className="flex items-start justify-between gap-3"><div><p className="eyebrow">PAYMENT REQUIRED</p><h3>Complete your reservation</h3></div><span className="checkout-icon"><CreditCard /></span></div><div className="checkout-summary"><div><span>Seats held</span><strong>{seatIds.length || (Array.isArray(reservation.seats) ? reservation.seats.length : 0)}</strong></div><div><span>Amount due</span><strong>{formatMoney(payment.amountMinor, payment.currency)}</strong></div><div><span>Reservation</span><strong className="truncate">{reservation._id.slice(-8).toUpperCase()}</strong></div></div><p className="mt-4 flex items-center gap-2 text-xs text-amber-700"><Clock3 className="h-4 w-4" />Hold expires {new Date(reservation.expiresAt).toLocaleTimeString()} — unpaid holds are released automatically.</p>
    {payment.status === 'FAILED' ? <Button className="mt-5 w-full justify-center" loading={busy} onClick={retryPaymentAttempt}>Start a new payment attempt</Button> : payment.provider === 'mock' ? <Button className="mt-5 w-full justify-center" loading={busy} onClick={completeMock}>Complete test payment</Button> : <Button className="mt-5 w-full justify-center" loading={busy} onClick={retryRazorpay}>Open secure payment checkout</Button>}
    <p className="mt-3 text-center text-xs text-slate-500">{payment.provider === 'mock' ? 'Development-only mock payment. No money is charged.' : 'Payment confirmation is verified by the backend, not trusted from the browser.'}</p>{paymentStatusQuery.isFetching && <p className="mt-2 text-center text-xs text-slate-400">Checking payment confirmation…</p>}
    {error && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
  </Card>;

  return <Card className="checkout-card"><div className="flex items-start justify-between gap-3"><div><p className="eyebrow">SECURE CHECKOUT</p><h3>Reserve your seats</h3><p className="mt-1 text-sm text-slate-500">Select seats on the map. The server will re-check availability when you hold them.</p></div><span className="checkout-icon"><ShieldCheck /></span></div><div className="checkout-summary"><div><span>Selected seats</span><strong>{seatIds.length}</strong></div><div><span>Estimated total</span><strong>{formatMoney(totalMinor)}</strong></div></div><Button className="mt-5 w-full justify-center" disabled={!seatIds.length} loading={busy} onClick={startCheckout}>Hold seats & continue <CreditCard className="h-4 w-4" /></Button><p className="mt-3 text-center text-xs text-slate-500">A hold is temporary. It is not a confirmed booking until payment verification succeeds.</p>{error && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}</Card>;
}
