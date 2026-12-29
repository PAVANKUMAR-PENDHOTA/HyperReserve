import { useMemo } from 'react';
import clsx from 'clsx';
import type { Seat, SeatStatus } from '../types';

interface Props {
  seats: Seat[];
  selectedSeatIds: string[];
  onToggle: (seatId: string) => void;
  disabled?: boolean;
}

interface PositionedSeat extends Seat { px: number; py: number; }

function fallbackCoordinates(seat: Seat, index: number, columns: number) {
  const rowText = String(seat.row || seat.seatNumber.match(/^[A-Za-z]+/)?.[0] || 'A').toUpperCase();
  const rowIndex = [...rowText].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1;
  const columnMatch = seat.seatNumber.match(/(\d+)$/);
  const col = Number(seat.column || columnMatch?.[1] || (index % columns) + 1) - 1;
  const row = Math.max(0, Number.isFinite(rowIndex) ? rowIndex : Math.floor(index / columns));
  return { px: 60 + col * 58, py: 70 + row * 58 };
}

export default function VenueMap({ seats, selectedSeatIds, onToggle, disabled = false }: Props) {
  const positioned = useMemo<PositionedSeat[]>(() => {
    const maxColumn = Math.max(1, ...seats.map((seat) => Number(seat.column) || Number(seat.seatNumber.match(/(\d+)$/)?.[1]) || 1));
    return seats.map((seat, index) => {
      const fallback = fallbackCoordinates(seat, index, maxColumn);
      return { ...seat, px: Number.isFinite(seat.x) ? Number(seat.x) : fallback.px, py: Number.isFinite(seat.y) ? Number(seat.y) : fallback.py };
    });
  }, [seats]);
  const width = Math.max(420, ...positioned.map((seat) => seat.px + 48));
  const height = Math.max(220, ...positioned.map((seat) => seat.py + 48));
  const selected = new Set(selectedSeatIds);

  if (!seats.length) return <div className="empty-map">No seat inventory is configured for this event.</div>;

  return <div className="venue-map-wrap">
    <div className="venue-stage">STAGE</div>
    <div className="venue-svg-scroll">
      <svg className="venue-svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Interactive venue seat map">
        {positioned.map((seat) => {
          const isSelected = seat.status === 'AVAILABLE' && selected.has(seat._id);
          const state: SeatStatus | 'SELECTED' = isSelected ? 'SELECTED' : seat.status;
          const isFree = seat.status === 'AVAILABLE' && !disabled;
          const color = state === 'SELECTED' ? '#4f46e5' : state === 'AVAILABLE' ? '#16a34a' : state === 'LOCKED' ? '#eab308' : '#ef4444';
          const label = `${seat.seatNumber}, ${seat.status}${isSelected ? ', selected' : ''}, ${Math.round(seat.priceMinor / 100)} rupees`;
          return <g key={seat._id} className={clsx('seat-node', isFree && 'seat-node-interactive')} role="button" tabIndex={isFree ? 0 : -1}
            aria-label={label} aria-pressed={isSelected} aria-disabled={!isFree}
            onClick={() => isFree && onToggle(seat._id)}
            onKeyDown={(event) => { if (isFree && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onToggle(seat._id); } }}>
            <rect x={seat.px - 22} y={seat.py - 21} width="44" height="42" rx="11" fill={color} fillOpacity={isSelected ? 1 : 0.13} stroke={color} strokeWidth={isSelected ? 2.8 : 1.6} />
            <text x={seat.px} y={seat.py + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={isSelected ? '#fff' : color}>{seat.seatNumber}</text>
          </g>;
        })}
      </svg>
    </div>
    <div className="seat-legend">
      <span><i className="legend-dot legend-available" /> Available</span>
      <span><i className="legend-dot legend-selected" /> Selected</span>
      <span><i className="legend-dot legend-locked" /> On hold</span>
      <span><i className="legend-dot legend-sold" /> Sold</span>
    </div>
    <p className="text-xs text-slate-500">Seat status is authoritative on the server. Another customer may reserve a seat while you are viewing this map.</p>
  </div>;
}
