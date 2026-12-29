// HTTP side of the Tools section. The contract is at the top of routes/toolbox/index.js.
// Nothing here runs ffmpeg: jobs go to workers/videoEditor.js.

import { success } from '../../helpers/res_helper.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { mayReadFile } from '../../services/auth/vault.js';
import { ipHash } from '../../services/swarm/workspace.js';
import { EditorError } from '../../services/editor/errors.js';
import { workerOnline } from '../../services/editor/jobs.js';
import { sendMedia } from '../../services/editor/serve.js';
import { LIMITS } from '../../services/toolbox/config.js';
import { askHelp } from '../../services/toolbox/help.js';
import { KINDS } from '../../services/toolbox/kinds.js';
import { jobsLeft, roomBytes, takeCall, takeFile, takeSave } from '../../services/toolbox/limits.js';
import * as jobs from '../../services/toolbox/jobs.js';
import * as work from '../../services/toolbox/work.js';

const ok = (res, data, status = 200) => success(res, data, 'ok', status);

export const countCall = (req, _res, next) => { (req.method === 'PUT' ? takeSave : takeCall)(req.who.ipHash); next(); };

// The file of a job is written to disk by its route, so no parser may touch it,
// whatever type the browser gives it. Work has room for its JSON wrapping, so that
// a piece that is just too large gets its own message.
export const readBody = [
  (req, _res, next) => { if (/^\/jobs\b/i.test(req.path)) req.headers['content-type'] = 'application/octet-stream'; next(); },
  ...jsonBody(LIMITS.itemBytes * 2, `This work is too large to save. The limit is ${LIMITS.itemBytes / 1024} KB.`),
];

export const getLimits = (req, res) => ok(res, {
  maxBytes: LIMITS.maxFileBytes, maxSeconds: LIMITS.maxSeconds, roomBytes: roomBytes(req.who), resultHours: LIMITS.resultHours,
  jobsPerDay: LIMITS.jobsPerDay, jobsLeft: jobsLeft(req.who), jobsAtOnce: LIMITS.jobsAtOnce, workerOnline: workerOnline(), kinds: Object.keys(KINDS),
  workItems: LIMITS.items, workItemBytes: LIMITS.itemBytes, workBytes: LIMITS.workBytes, workKeepDays: LIMITS.workKeepDays,
});

export const listWork = (req, res) => ok(res, work.listWork(req.who, req.query.tool));
export const getWork = (req, res) => ok(res, work.readWork(req.who, req.params.id));
export const putWork = (req, res) => ok(res, work.saveWork(req.who, req.params.id, req.body));
export const deleteWork = (req, res) => { work.deleteWork(req.who, req.params.id); ok(res, { deleted: true }); };
export const deleteAll = async (req, res) => { await jobs.deleteAll(req.who); ok(res, { deleted: true }); };

export const postJob = async (req, res) => ok(res, { job: await jobs.createJob(req.who, req.query, req) }, 202);
export const listJobs = (req, res) => ok(res, { items: jobs.listJobs(req.who) });
export const getJob = (req, res) => ok(res, { job: jobs.jobShape(jobs.jobFor(req.who, req.params.id)) });
export const deleteJob = async (req, res) => { await jobs.deleteJob(req.who, req.params.id); ok(res, { deleted: true }); };

export const postHelp = async (req, res) => ok(res, await askHelp(req.who, req.body));

export function getFile(req, res) {
  takeFile(ipHash(req));
  const { id } = req.params;
  if (!mayReadFile({ query: req.query }, jobs.linkKey(id))) throw new EditorError(403, 'LINK', 'This link is not valid any more. Reload the page.');
  const j = jobs.finishedJob(id);
  sendMedia(req, res, { file: jobs.resultOf(j), name: jobs.outName(j) });
}
