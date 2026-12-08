import { Router } from 'express';
import { adminStats, confirmAppointment } from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { appointmentIdParamsSchema, validateParams } from '../middleware/validation.js';

const router = Router();

router.use(authenticate, requireRole('admin'));
router.get('/stats', adminStats);
router.patch('/appointments/:id/confirm', validateParams(appointmentIdParamsSchema), confirmAppointment);

export default router;
