import { createPaymentRecord, listPaymentsByUser } from '../repositories/paymentRepo.js';

export function listPayments(req, res) {
  const payments = listPaymentsByUser(req.user.id);
  res.status(200).json({
    success: true,
    data: {
      payments,
      note: 'Paying the minimum due is NOT equivalent to clearing the full outstanding balance. Recorded payments do not automatically mark credit-report cases confirmed.',
    },
  });
}

export function createPayment(req, res) {
  const payment = createPaymentRecord(req.user.id, req.validatedBody);
  res.status(201).json({
    success: true,
    data: {
      payment,
      note: 'Payment record saved. Add a newer report snapshot later to confirm whether the lender reported the lower balance.',
    },
  });
}
