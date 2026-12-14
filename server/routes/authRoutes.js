import { Router } from "express";
import { currentUser, login, registerEmployee } from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/register", registerEmployee);
router.post("/login", login);
router.get("/me", requireAuth, currentUser);

export default router;
