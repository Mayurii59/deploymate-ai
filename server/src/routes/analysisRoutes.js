import { Router } from 'express';
import {
  createAnalysis,
  getAnalysisById,
  listAnalyses,
} from '../controllers/analysisController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { analysisLimiter } from '../middleware/rateLimiters.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireAuth);

router.post('/', analysisLimiter, createAnalysis);
router.get('/', listAnalyses);
router.get('/:id', validateObjectId('id'), getAnalysisById);

export default router;
