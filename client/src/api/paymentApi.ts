import { http } from './http';
import type { ApiEnvelope, PaymentRecord } from '../types';

export const paymentApi = {
  async createIntent(reservationId: string, idempotencyKey: string) {
    const { data } = await http.post<ApiEnvelope<{ payment: PaymentRecord }>>(
      `/payments/reservations/${reservationId}/intent`, {}, { headers: { 'Idempotency-Key': idempotencyKey } },
    );
    return data.data.payment;
  },
  async status(paymentId: string) {
    const { data } = await http.get<ApiEnvelope<{ payment: PaymentRecord }>>(`/payments/${paymentId}`);
    return data.data.payment;
  },
  async completeMock(paymentId: string) {
    const { data } = await http.post<ApiEnvelope<{ result: unknown }>>(`/payments/${paymentId}/mock-complete`);
    return data.data;
  },
  async verifyRazorpay(input: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    const { data } = await http.post<ApiEnvelope<{ payment: PaymentRecord }>>('/payments/razorpay/verify', input);
    return data.data.payment;
  },
};
