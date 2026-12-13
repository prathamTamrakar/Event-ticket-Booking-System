import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', bookingController.listMine);
bookingRouter.post('/:id/cancel', bookingController.cancel);
