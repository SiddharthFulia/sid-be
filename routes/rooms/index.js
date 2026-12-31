import { Router } from 'express';
import { getTicket } from '../../controllers/rooms/index.js';

const router = Router();
router.get('/rooms/ticket', getTicket);

export default router;
