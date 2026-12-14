import { Router } from "express";
import {
  approveRegistration,
  deleteEmployee,
  listEmployees,
  listEmployeeAccountRoles,
  listPendingRegistrations,
  promoteEmployeeToAdmin,
  rejectRegistration,
  updateEmployee,
} from "../controllers/employeeController.js";
import { requireAuth, requireRoles } from "../middleware/authMiddleware.js";

const router = Router();

router.use(requireAuth);
router.get("/account-roles", requireRoles("ADMIN"), listEmployeeAccountRoles);
router.get("/registrations", requireRoles("ADMIN", "HR_MANAGER"), listPendingRegistrations);
router.patch("/registrations/:id/approve", requireRoles("ADMIN", "HR_MANAGER"), approveRegistration);
router.patch("/registrations/:id/reject", requireRoles("ADMIN", "HR_MANAGER"), rejectRegistration);
router.patch("/:id/make-admin", requireRoles("ADMIN"), promoteEmployeeToAdmin);
router.get("/", listEmployees);
router.put("/:id", requireRoles("ADMIN", "HR_MANAGER"), updateEmployee);
router.delete("/:id", requireRoles("ADMIN", "HR_MANAGER"), deleteEmployee);

export default router;
