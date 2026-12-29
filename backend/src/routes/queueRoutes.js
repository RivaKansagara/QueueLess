import { Router } from 'express';
import { trackTokenPublic, getLiveTickerSummary } from '../controllers/queueController.js';

const router = Router();

router.get('/ticker', getLiveTickerSummary);
router.get('/track/:tokenCode', trackTokenPublic);

export default router;
