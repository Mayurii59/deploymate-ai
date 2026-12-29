import { Router } from 'express';
import {
  createTroubleshootingReport,
  deleteTroubleshootingReport,
  getTroubleshootingReportById,
  listTroubleshootingReports,
} from '../controllers/troubleshootController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { troubleshootLimiter } from '../middleware/rateLimiters.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireAuth);

router.post('/', troubleshootLimiter, createTroubleshootingReport);
router.get('/', listTroubleshootingReports);
router.get('/:id', validateObjectId('id'), getTroubleshootingReportById);
router.delete('/:id', validateObjectId('id'), deleteTroubleshootingReport);

export default router;
