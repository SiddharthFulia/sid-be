// /health, /stats — uptime + memory snapshots.
// /api-catalog — public list of what every visitor may call (no auth). Sits
// on this router because it's cheap discovery data with no secrets. The whole
// list is behind the vault: /admin/api-guide.

import { Router } from 'express';
import { getHealth, getStats } from '../../controllers/health/index.js';
import { publicCatalog } from '../../services/apiCatalog/index.js';

const router = Router();

router.get('/health', getHealth);
router.get('/stats',  getStats);

// Public catalog. Users can see what's on offer; nothing sensitive is
// exposed (URL patterns only, never env values). Optional ?category=osint
// filter for lightweight client-side rendering.
router.get('/api-catalog', (req, res) => {
  const { entries, countByCategory } = publicCatalog(String(req.query.category || '').trim().toLowerCase());
  res.json({ total: entries.length, countByCategory, entries });
});

export default router;
