import { Router } from 'express';
import {
  approveAnalysis,
  createAnalysis,
  downloadAnalysisZip,
  generateForAnalysis,
  getAnalysisById,
  listAnalyses,
  updateAnalysisFiles,
} from '../controllers/analysisController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { analysisLimiter } from '../middleware/rateLimiters.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireAuth);

router.post('/', analysisLimiter, createAnalysis);
router.get('/', listAnalyses);
router.get('/:id', validateObjectId('id'), getAnalysisById);
router.post('/:id/generate', validateObjectId('id'), analysisLimiter, generateForAnalysis);
router.patch('/:id/files', validateObjectId('id'), updateAnalysisFiles);
router.post('/:id/approve', validateObjectId('id'), approveAnalysis);
router.get('/:id/download', validateObjectId('id'), downloadAnalysisZip);

export default router;
