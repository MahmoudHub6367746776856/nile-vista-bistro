import { asyncHandler } from '../utils/asyncHandler';
import { paymentService } from '../services/paymentService';
import type { CreateCheckoutDTO } from '../validators/payment';

export const paymentController = {
  createCheckout: asyncHandler(async (req, res) => {
    const dto = req.body as CreateCheckoutDTO;
    const data = await paymentService.createCheckoutSession(dto.reservationId, req.user!.id);
    res.status(200).json({
      success: true,
      message: 'Checkout session created',
      data,
    });
  }),

  webhook: asyncHandler(async (req, res) => {
    const rawBody = req.rawBody ?? Buffer.from('');
    const signatureHeader = (req.headers['stripe-signature'] as string | undefined) ?? '';
    const data = await paymentService.handleWebhookEvent(rawBody, signatureHeader);
    res.status(200).json({
      success: true,
      data,
    });
  }),
};