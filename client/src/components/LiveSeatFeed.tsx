import { Radio, RadioTower } from 'lucide-react';
import { useRealtime } from '../realtime/SocketProvider';

export default function LiveSeatFeed() {
  const { status, lastSeatUpdate } = useRealtime();
  const isLive = status === 'connected';
  return <div className="live-feed" aria-live="polite">
    <span className={isLive ? 'live-dot' : 'live-dot live-dot-muted'} />
    <div className="min-w-0"><p className="text-sm font-semibold">{isLive ? 'Live inventory connected' : status === 'connecting' || status === 'reconnecting' ? 'Reconnecting to live inventory…' : 'Live inventory offline'}</p>
      <p className="truncate text-xs text-slate-500">{lastSeatUpdate ? `${lastSeatUpdate.seatIds.length} seat(s) changed to ${lastSeatUpdate.status}` : 'Seat availability refreshes automatically'}</p></div>
    {isLive ? <RadioTower className="ml-auto h-4 w-4 text-emerald-600" /> : <Radio className="ml-auto h-4 w-4 text-slate-400" />}
  </div>;
}
