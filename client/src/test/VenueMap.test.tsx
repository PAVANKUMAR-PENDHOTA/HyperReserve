import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import VenueMap from '../components/VenueMap';
import type { Seat } from '../types';

const seats: Seat[] = [
  { _id: 'a1', seatNumber: 'A1', row: 'A', column: 1, priceMinor: 49900, status: 'AVAILABLE' },
  { _id: 'a2', seatNumber: 'A2', row: 'A', column: 2, priceMinor: 49900, status: 'LOCKED' },
  { _id: 'a3', seatNumber: 'A3', row: 'A', column: 3, priceMinor: 49900, status: 'SOLD' },
];

describe('VenueMap', () => {
  it('renders all seat states with accessible names', () => {
    render(<VenueMap seats={seats} selectedSeatIds={[]} onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: /A1, AVAILABLE/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /A2, LOCKED/i })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: /A3, SOLD/i })).toHaveAttribute('aria-disabled', 'true');
  });

  it('allows selection of available seats only', () => {
    const onToggle = vi.fn();
    render(<VenueMap seats={seats} selectedSeatIds={[]} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('button', { name: /A1, AVAILABLE/i }));
    fireEvent.click(screen.getByRole('button', { name: /A2, LOCKED/i }));
    fireEvent.click(screen.getByRole('button', { name: /A3, SOLD/i }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('a1');
  });

  it('renders an empty-state message for an event with no seats', () => {
    render(<VenueMap seats={[]} selectedSeatIds={[]} onToggle={vi.fn()} />);
    expect(screen.getByText(/No seat inventory/i)).toBeInTheDocument();
  });
});
