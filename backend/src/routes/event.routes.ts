import { Router } from 'express';
import { eventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/', eventController.list);
eventRouter.get('/search', eventController.search);
eventRouter.post('/', requireRole('ADMIN'), eventController.create);
eventRouter.put('/:id', requireRole('ADMIN'), eventController.update);
eventRouter.delete('/:id', requireRole('ADMIN'), eventController.remove);
