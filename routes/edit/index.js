// /api/edit/* — Video editor library routes.
//
// Upload is open, and whoever saved something plays it by its link. The list
// and deleting are for the vault.

import { Router } from "express";
import { maybeVault, requireVault } from "../../services/auth/vault.js";
import { limitLane } from "../../services/limits/lanes.js";
import { orderKey } from "../../services/queues/keys.js";
import {
  editUploadMiddleware,
  editProcessMiddleware,
  postEditUpload,
  postEditProcess,
  getEditList,
  getEditFile,
  getEditPoster,
  deleteEdit,
  postEditBulkDelete,
} from "../../controllers/edit/index.js";

const router = Router();

router.post(  "/edit/upload",        maybeVault, orderKey, limitLane("editUpload"), editUploadMiddleware, postEditUpload);
router.post(  "/edit/process",       maybeVault, orderKey, limitLane("edit"), editProcessMiddleware, postEditProcess);
router.get(   "/edit/list",          maybeVault, getEditList);
router.get(   "/edit/file/:name",    maybeVault, getEditFile);
router.get(   "/edit/poster/:name",  maybeVault, getEditPoster);
router.delete("/edit/:id",           requireVault, deleteEdit);
router.post(  "/edit/bulk-delete",   requireVault, postEditBulkDelete);

export default router;
