// Agent chat. Everything lives under /api/swarm and is scoped to the caller's
// workspace key; see services/swarm/README.md for the contract.

import { Router } from 'express';
import { maybeVault } from '../../services/auth/vault.js';
import { requireWorkspace } from '../../services/swarm/workspace.js';
import * as c from '../../controllers/swarm/index.js';
import { largeBody } from '../../services/limits/bodies.js';
import { orderKey } from '../../services/queues/keys.js';

const swarm = Router();
swarm.use(requireWorkspace, maybeVault, c.countApiCall);

swarm.get('/status', c.getStatus);
swarm.post('/messages', orderKey, largeBody('POST /swarm/messages'), c.postMessage);

swarm.get('/chats', c.getChats);
swarm.get('/chats/:chatId', c.getChat);
swarm.patch('/chats/:chatId', c.patchChat);
swarm.delete('/chats/:chatId', c.deleteChat);

swarm.get('/runs/:runId/events', c.getEvents);
swarm.get('/runs/:runId/trace', c.getTrace);
swarm.post('/runs/:runId/stop', c.postStop);

swarm.get('/memory', c.getMemory);
swarm.post('/memory', c.postMemory);
swarm.patch('/memory/:memoryId', c.patchMemory);
swarm.delete('/memory/:memoryId', c.deleteMemory);

swarm.get('/documents', c.getDocuments);
swarm.post('/documents', largeBody('POST /swarm/documents'), c.postDocument);
swarm.get('/documents/:docId', c.getDocument);
swarm.put('/documents/:docId', largeBody('PUT /swarm/documents/:docId'), c.putDocument);
swarm.delete('/documents/:docId', c.deleteDocument);
swarm.get('/documents/:docId/versions', c.getVersions);
swarm.post('/documents/:docId/restore', c.postRestore);

swarm.use(c.swarmErrors);

const router = Router();
router.use('/swarm', swarm);
export default router;
