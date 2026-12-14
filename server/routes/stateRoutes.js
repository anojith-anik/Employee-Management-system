import { Router } from "express";
import { getState, saveState } from "../controllers/stateController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", requireAuth, getState);
router.put("/", requireAuth, saveState);

export default router;
