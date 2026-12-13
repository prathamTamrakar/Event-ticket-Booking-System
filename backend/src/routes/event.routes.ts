import { Router } from 'express';
import { eventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/', eventController.list);
eventRouter.post('/', requireRole('ADMIN'), eventController.create);
