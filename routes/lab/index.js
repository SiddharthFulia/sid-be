// Which code of the Lab gets copied, for the site's /lab and its settings.
//
// POST /api/lab/copies   { demo, kit }   for example { "demo": "marquee", "kit": "vue" }
//   204  counted, no body
//   400  not a demo or framework of the Lab
//   429  too many from one visitor
//
// GET /api/admin/lab-copies?weeks=12   (vault, 1 to 104 weeks)
//   200  { status: true, data: { weeks: ['2026-12-28', …],
//          rows: [{ week, demo, framework, count }] } }
//        weeks begin on Monday, the oldest first, also those without a copy
//
// Table and names: services/lab/copies.js.

import { Router } from 'express';
import { requireVault } from '../../services/auth/vault.js';
import { perVisitor } from '../../services/limits/perVisitor.js';
import { getCopies, postCopy } from '../../controllers/lab/index.js';

const router = Router();

router.post('/lab/copies', perVisitor({ name: 'lab', most: 60, minutes: 10, what: 'At most 60 copies are counted' }), postCopy);
router.get('/admin/lab-copies', requireVault, getCopies);

export default router;
