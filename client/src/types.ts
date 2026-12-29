export type RoleName = 'ADMIN' | 'EVENT_MANAGER' | 'CUSTOMER' | 'SUPPORT';
export type Permission =
  | 'event:create' | 'event:update' | 'event:delete' | 'event:view'
  | 'seat:manage' | 'seat:view'
  | 'reservation:create' | 'reservation:confirm_own' | 'reservation:confirm_any'
  | 'reservation:view_own' | 'reservation:view_all' | 'reservation:release'
  | 'analytics:view' | 'user:manage';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: RoleName[];
  permissions: Permission[];
}

export type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'SOLD';
export interface Seat {
  _id: string;
  seatNumber: string;
  section?: string;
  row?: string;
  column?: number | null;
  x?: number | null;
  y?: number | null;
  priceMinor: number;
  status: SeatStatus;
  version?: number;
  lockedUntil?: string | null;
}

export interface EventRecord {
  _id: string;
  name: string;
  venue: string;
  totalSeats: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED';
  startsAt?: string | null;
  createdAt?: string;
}

export interface Reservation {
  _id: string;
  userId?: { _id?: string; name?: string; email?: string } | string;
  eventId: EventRecord | string;
  seats: Array<Seat | string>;
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'EXPIRED';
  expiresAt: string;
  createdAt: string;
}

export interface PaymentRecord {
  _id: string;
  provider: 'mock' | 'razorpay';
  providerOrderId: string;
  amountMinor: number;
  currency: string;
  status: 'CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
  metadata?: { checkoutUrl?: string | null };
}

export interface ApiEnvelope<T> { success: boolean; data: T; }
