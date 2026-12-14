import HRState from "../models/HRState.js";
import User from "../models/User.js";

const requiredCollections = ["employees", "attendance", "leaves", "payslips", "audits", "shifts"];
const managementRoles = ["ADMIN", "HR_MANAGER"];
const sameValue = (first, second) => JSON.stringify(first ?? null) === JSON.stringify(second ?? null);

const employeeDirectory = (employees = []) => employees.map(({ basicSalary, allowances, deductions, ...employee }) => employee);

const filteredStateForEmployee = (state, employeeId) => ({
  ...state,
  employees: employeeDirectory(state.employees),
  attendance: state.attendance.filter((record) => record.employeeId === employeeId),
  leaves: state.leaves.filter((request) => request.employeeId === employeeId),
  payslips: state.payslips.filter((payslip) => payslip.employeeId === employeeId),
  audits: [],
  shifts: state.shifts.filter((shift) => shift.employeeId === employeeId),
  onboarding: state.onboarding?.[employeeId] ? { [employeeId]: state.onboarding[employeeId] } : {},
  leaveBalances: state.leaveBalances?.[employeeId] ? { [employeeId]: state.leaveBalances[employeeId] } : {},
});

const employeeStateError = (current, incoming, employeeId, user) => {
  if (!sameValue(employeeDirectory(current.employees), incoming.employees)
    || !sameValue(current.payslips.filter((item) => item.employeeId === employeeId), incoming.payslips)
    || !sameValue(current.shifts.filter((item) => item.employeeId === employeeId), incoming.shifts)
    || !sameValue(current.attendanceSettings, incoming.attendanceSettings)) {
    return "Employees can only update their own attendance, leave, and onboarding records.";
  }

  const oldAttendance = current.attendance.filter((item) => item.employeeId === employeeId);
  if (incoming.attendance.some((item) => item.employeeId !== employeeId)
    || oldAttendance.some((item) => !incoming.attendance.some((next) => next._id === item._id))) {
    return "You can only update your own attendance records.";
  }

  const oldLeaves = current.leaves.filter((item) => item.employeeId === employeeId);
  const addedLeaves = incoming.leaves.filter((item) => !oldLeaves.some((previous) => previous._id === item._id));
  if (incoming.leaves.some((item) => item.employeeId !== employeeId)
    || oldLeaves.some((item) => !sameValue(item, incoming.leaves.find((next) => next._id === item._id)))
    || addedLeaves.some((item) => item.status !== "PENDING")) {
    return "You can only submit new leave requests for your own account.";
  }

  const currentBalance = current.leaveBalances?.[employeeId] || {};
  const requestedBalance = incoming.leaveBalances?.[employeeId] || {};
  if (Object.keys(incoming.leaveBalances || {}).some((key) => key !== employeeId)) {
    return "You can only update your own leave balance.";
  }

  const addedDaysByType = {};
  const activeStatuses = ["PENDING", "LEAD_APPROVED", "HR_APPROVED", "APPROVED"];
  for (const leave of addedLeaves) {
    const startDate = new Date(leave.startDate);
    const endDate = new Date(leave.endDate);
    if (!["CASUAL", "SICK", "ANNUAL", "UNPAID"].includes(leave.type)
      || !Number.isInteger(leave.days) || leave.days < 1
      || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())
      || startDate > endDate || typeof leave.reason !== "string" || leave.reason.length > 500) {
      return "The leave request contains invalid details.";
    }
    const overlaps = [...current.leaves, ...addedLeaves].some((existing) => existing._id !== leave._id
      && existing.employeeId === employeeId
      && activeStatuses.includes(existing.status)
      && new Date(leave.startDate) <= new Date(existing.endDate)
      && new Date(leave.endDate) >= new Date(existing.startDate));
    if (overlaps) return "This leave request overlaps another active request.";
    addedDaysByType[leave.type] = (addedDaysByType[leave.type] || 0) + leave.days;
  }

  const balanceTypes = new Set([...Object.keys(currentBalance), ...Object.keys(requestedBalance), ...Object.keys(addedDaysByType)]);
  for (const type of balanceTypes) {
    const available = Number(currentBalance[type] || 0);
    const requested = Number(requestedBalance[type] ?? currentBalance[type] ?? 0);
    const expected = available - (addedDaysByType[type] || 0);
    if (!Number.isFinite(requested) || expected < 0 || requested !== expected) {
      return "The requested leave exceeds the available balance or has an invalid balance update.";
    }
  }

  if (incoming.audits.length > 100 || incoming.audits.some((entry) => entry.actor !== `${user.firstName} ${user.lastName}`)) {
    return "Invalid audit entries.";
  }

  const allowedOnboarding = incoming.onboarding?.[employeeId];
  if (Object.keys(incoming.onboarding || {}).some((key) => key !== employeeId)) {
    return "You can only update your own onboarding checklist.";
  }
  if (allowedOnboarding && allowedOnboarding.employeeId !== employeeId) {
    return "Invalid onboarding checklist.";
  }
  return null;
};

export const getState = async (req, res, next) => {
  try {
    const savedState = await HRState.findById("primary").lean();
    if (!savedState) return res.json({ state: null });
    if (managementRoles.includes(req.user.role)) return res.json({ state: savedState.state });

    const employee = savedState.state.employees.find((item) => item.email.toLowerCase() === req.user.email);
    if (!employee) return res.status(403).json({ message: "No employee profile is linked to this account." });
    res.json({ state: filteredStateForEmployee(savedState.state, employee._id) });
  } catch (error) {
    next(error);
  }
};

export const saveState = async (req, res, next) => {
  const { state } = req.body;
  if (!state || typeof state !== "object" || Array.isArray(state)
    || requiredCollections.some((key) => !Array.isArray(state[key]))) {
    return res.status(400).json({ message: "Invalid HR state payload." });
  }

  try {
    const saved = await HRState.findById("primary");
    if (!saved) {
      if (!managementRoles.includes(req.user.role)) {
        return res.status(403).json({ message: "An administrator must initialize the HR database before employee accounts can use it." });
      }
      const users = await User.find({ role: "EMPLOYEE", active: true }).select("firstName lastName email employeeId").lean();
      const employees = [...state.employees];
      const leaveBalances = { ...(state.leaveBalances || {}) };
      for (const user of users) {
        if (employees.some((employee) => employee.email.toLowerCase() === user.email)) continue;
        const employeeId = user.employeeId || user._id.toString();
        employees.unshift({
          _id: employeeId,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          department: "Engineering",
          position: "Employee",
          shiftTemplate: "Morning",
          basicSalary: 0,
          employmentStatus: "ACTIVE",
          joinDate: new Date().toISOString(),
        });
        leaveBalances[employeeId] = { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 };
      }
      await HRState.create({
        _id: "primary",
        state: { ...state, employees, leaveBalances },
      });
      return res.json({ saved: true });
    }

    let updatedState = state;
    if (!managementRoles.includes(req.user.role)) {
      const currentEmployee = saved.state.employees.find((item) => item.email.toLowerCase() === req.user.email);
      if (!currentEmployee) return res.status(403).json({ message: "No employee profile is linked to this account." });
      const validationError = employeeStateError(saved.state, state, currentEmployee._id, req.user);
      if (validationError) return res.status(403).json({ message: validationError });

      const employeeId = currentEmployee._id;
      updatedState = {
        ...saved.state,
        attendance: [
          ...saved.state.attendance.filter((item) => item.employeeId !== employeeId),
          ...state.attendance,
        ],
        leaves: [
          ...saved.state.leaves.filter((item) => item.employeeId !== employeeId),
          ...state.leaves,
        ],
        audits: [...state.audits, ...saved.state.audits],
        onboarding: {
          ...(saved.state.onboarding || {}),
          ...(state.onboarding || {}),
        },
        leaveBalances: {
          ...(saved.state.leaveBalances || {}),
          ...(state.leaveBalances || {}),
        },
      };
    }

    saved.state = updatedState;
    saved.markModified("state");
    await saved.save();
    res.json({ saved: true });
  } catch (error) {
    next(error);
  }
};
