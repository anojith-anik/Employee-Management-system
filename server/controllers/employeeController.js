import { randomUUID } from "node:crypto";
import HRState from "../models/HRState.js";
import User from "../models/User.js";

const editableFields = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "department",
  "position",
  "shiftTemplate",
  "basicSalary",
  "allowances",
  "deductions",
  "joinDate",
  "employmentStatus",
];

const readState = async () => {
  const saved = await HRState.findById("primary");
  if (!saved) {
    const error = new Error("HR data has not been initialized. Sign in as an administrator first.");
    error.status = 409;
    throw error;
  }
  return saved;
};

const saveState = async (document, state) => {
  document.state = state;
  document.markModified("state");
  await document.save();
};

const validateEmployee = (employee) => {
  const requiredTextFields = ["firstName", "lastName", "department", "position"];
  if (requiredTextFields.some((field) => typeof employee[field] !== "string" || !employee[field].trim())
    || typeof employee.email !== "string"
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employee.email)) {
    return "First name, last name, valid email, department, and position are required.";
  }
  if (requiredTextFields.some((field) => employee[field].trim().length > 120)
    || employee.email.length > 254
    || (employee.phone !== undefined && (typeof employee.phone !== "string" || employee.phone.length > 40))) {
    return "Employee details exceed the allowed length.";
  }
  for (const field of ["basicSalary", "allowances", "deductions"]) {
    if (employee[field] !== undefined
      && (!Number.isFinite(Number(employee[field])) || Number(employee[field]) < 0)) {
      return `${field} must be a non-negative number.`;
    }
  }
  if (employee.employmentStatus !== undefined && !["ACTIVE", "INACTIVE"].includes(employee.employmentStatus)) {
    return "Employment status must be ACTIVE or INACTIVE.";
  }
  if (employee.joinDate && Number.isNaN(new Date(employee.joinDate).getTime())) {
    return "Hire date must be a valid date.";
  }
  return null;
};

export const listEmployees = async (req, res, next) => {
  try {
    const saved = await readState();
    const employees = saved.state.employees || [];
    res.json({
      employees: req.user.role === "EMPLOYEE"
        ? employees.map(({ basicSalary, allowances, deductions, ...employee }) => employee)
        : employees,
    });
  } catch (error) {
    next(error);
  }
};

export const listPendingRegistrations = async (req, res, next) => {
  try {
    const registrations = await User.find({ role: "EMPLOYEE", approvalStatus: "PENDING" })
      .select("firstName lastName email createdAt")
      .sort({ createdAt: 1 });
    res.json({ registrations });
  } catch (error) {
    next(error);
  }
};

export const listEmployeeAccountRoles = async (req, res, next) => {
  try {
    const saved = await readState();
    const employees = saved.state.employees || [];
    const employeeIds = employees.map((employee) => employee._id);
    const employeeEmails = employees.map((employee) => employee.email?.toLowerCase()).filter(Boolean);
    const accounts = await User.find({
      $or: [
        { employeeId: { $in: employeeIds } },
        { email: { $in: employeeEmails } },
      ],
    }).select("employeeId email role approvalStatus active").lean();
    const byId = new Map(accounts.filter((account) => account.employeeId).map((account) => [account.employeeId, account]));
    const byEmail = new Map(accounts.map((account) => [account.email.toLowerCase(), account]));
    const accountRoles = {};

    for (const employee of employees) {
      const account = byId.get(employee._id) || byEmail.get(employee.email?.toLowerCase());
      if (account) {
        accountRoles[employee._id] = {
          role: account.role,
          approvalStatus: account.approvalStatus || "APPROVED",
          active: Boolean(account.active),
        };
      }
    }

    res.json({ accountRoles });
  } catch (error) {
    next(error);
  }
};

export const promoteEmployeeToAdmin = async (req, res, next) => {
  try {
    const saved = await readState();
    const employee = (saved.state.employees || []).find((item) => item._id === req.params.id);
    if (!employee) return res.status(404).json({ message: "Employee not found." });
    if (employee.employmentStatus !== "ACTIVE") {
      return res.status(409).json({ message: "Only active employees can be made Admin." });
    }

    const employeeEmail = employee.email?.trim().toLowerCase();
    const user = await User.findOne({
      role: "EMPLOYEE",
      active: true,
      $or: [
        { employeeId: employee._id },
        ...(employeeEmail ? [{ email: employeeEmail }] : []),
      ],
    });
    if (!user || (user.approvalStatus && user.approvalStatus !== "APPROVED")) {
      return res.status(404).json({ message: "No approved, active employee account is linked to this employee." });
    }

    user.role = "ADMIN";
    user.approvalStatus = "APPROVED";
    await user.save();
    res.json({
      accountRole: {
        role: user.role,
        approvalStatus: user.approvalStatus,
        active: user.active,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const approveRegistration = async (req, res, next) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      role: "EMPLOYEE",
      approvalStatus: "PENDING",
    });
    if (!user) return res.status(404).json({ message: "Pending registration not found." });

    const saved = await readState();
    const employees = saved.state.employees || [];
    const existingEmployee = employees.find((employee) => employee._id === user.employeeId)
      || employees.find((employee) => employee.email?.toLowerCase() === user.email);
    const employeeId = existingEmployee?._id || user.employeeId || randomUUID();
    const now = new Date().toISOString();
    const employee = existingEmployee
      ? {
        ...existingEmployee,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        employmentStatus: "ACTIVE",
        updatedAt: now,
      }
      : {
        _id: employeeId,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        department: "Engineering",
        position: "Employee",
        shiftTemplate: "Morning",
        basicSalary: 0,
        employmentStatus: "ACTIVE",
        joinDate: user.createdAt?.toISOString() || now,
        createdAt: now,
        updatedAt: now,
      };
    const nextEmployees = existingEmployee
      ? employees.map((item) => item._id === existingEmployee._id ? employee : item)
      : [employee, ...employees];
    const leaveBalances = { ...(saved.state.leaveBalances || {}) };
    if (!leaveBalances[employeeId]) {
      leaveBalances[employeeId] = { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 };
    }

    await saveState(saved, {
      ...saved.state,
      employees: nextEmployees,
      leaveBalances,
    });
    user.employeeId = employeeId;
    user.approvalStatus = "APPROVED";
    user.active = true;
    await user.save();

    res.json({
      employee,
      registration: { id: user.id, approvalStatus: user.approvalStatus },
    });
  } catch (error) {
    next(error);
  }
};

export const rejectRegistration = async (req, res, next) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      role: "EMPLOYEE",
      approvalStatus: "PENDING",
    });
    if (!user) return res.status(404).json({ message: "Pending registration not found." });
    user.approvalStatus = "REJECTED";
    user.active = false;
    await user.save();
    res.json({ registration: { id: user.id, approvalStatus: user.approvalStatus } });
  } catch (error) {
    next(error);
  }
};

export const updateEmployee = async (req, res, next) => {
  const updates = Object.fromEntries(editableFields
    .filter((field) => req.body[field] !== undefined)
    .map((field) => [field, req.body[field]]));
  if (updates.email !== undefined) updates.email = String(updates.email).trim().toLowerCase();
  for (const field of ["firstName", "lastName", "department", "position", "phone", "shiftTemplate"]) {
    if (typeof updates[field] === "string") updates[field] = updates[field].trim();
  }
  if (updates.basicSalary !== undefined) updates.basicSalary = Number(updates.basicSalary);
  if (updates.allowances !== undefined) updates.allowances = Number(updates.allowances);
  if (updates.deductions !== undefined) updates.deductions = Number(updates.deductions);

  try {
    const saved = await readState();
    const current = saved.state.employees.find((employee) => employee._id === req.params.id);
    if (!current) return res.status(404).json({ message: "Employee not found." });
    const updated = { ...current, ...updates, updatedAt: new Date().toISOString() };
    const validationError = validateEmployee(updated);
    if (validationError) return res.status(400).json({ message: validationError });
    if (saved.state.employees.some((employee) => employee._id !== current._id && employee.email.toLowerCase() === updated.email)) {
      return res.status(409).json({ message: "An employee with this email already exists." });
    }
    const linkedUser = await User.findOne({ employeeId: current._id });
    if (linkedUser && await User.exists({ email: updated.email, _id: { $ne: linkedUser._id } })) {
      return res.status(409).json({ message: "That email is already used by another account." });
    }

    const state = {
      ...saved.state,
      employees: saved.state.employees.map((employee) => employee._id === current._id ? updated : employee),
    };
    await saveState(saved, state);
    if (linkedUser) {
      linkedUser.firstName = updated.firstName;
      linkedUser.lastName = updated.lastName;
      linkedUser.email = updated.email;
      linkedUser.active = updated.employmentStatus === "ACTIVE";
      await linkedUser.save();
    }
    res.json({ employee: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteEmployee = async (req, res, next) => {
  try {
    const saved = await readState();
    const employee = saved.state.employees.find((item) => item._id === req.params.id);
    if (!employee) return res.status(404).json({ message: "Employee not found." });

    const state = {
      ...saved.state,
      employees: saved.state.employees.filter((item) => item._id !== req.params.id),
    };
    await saveState(saved, state);
    await User.updateOne({ employeeId: req.params.id }, { $set: { active: false } });
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
};
