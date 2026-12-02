import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  dummyAttendanceData,
  dummyEmployeeData,
  dummyLeaveData,
  dummyPayslipData,
} from "../assets/assets";

const STORAGE_KEY = "myemsState";
const HRContext = createContext(null);

const createWeeklyDemoData = () => {
  const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const attendance = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (6 - index));
    const employee = dummyEmployeeData[index % 2];
    const late = index === 1 || index === 4;
    const checkIn = new Date(date);
    checkIn.setHours(late ? 9 : 8, late ? 24 : 50, 0, 0);
    const checkOut = new Date(date);
    checkOut.setHours(17, 0, 0, 0);
    return {
      _id: `sample-week-${localDateKey(date)}-${employee._id}`,
      employeeId: employee._id,
      date: date.toISOString(),
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      status: late ? "LATE" : "PRESENT",
      workingHours: late ? 7.6 : 8,
      shiftTemplate: "Morning",
    };
  });
  const leaveDate = new Date(today);
  leaveDate.setDate(leaveDate.getDate() - 2);
  const day = localDateKey(leaveDate);
  return {
    attendance,
    leaves: [{
      _id: `sample-week-leave-${day}`,
      employeeId: dummyEmployeeData[2]._id,
      employee: dummyEmployeeData[2],
      type: "ANNUAL",
      startDate: day,
      endDate: day,
      reason: "Personal day",
      status: "APPROVED",
    }],
  };
};

const createInitialState = () => {
  const weeklyDemoData = createWeeklyDemoData();
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const state = JSON.parse(saved);
    if (!state.dashboardDemoSeedVersion) {
      state.attendance = [...weeklyDemoData.attendance, ...state.attendance];
      state.leaves = [...weeklyDemoData.leaves, ...state.leaves];
      state.dashboardDemoSeedVersion = 1;
    }
    return state;
  }
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const shiftData = dummyEmployeeData.map((employee, index) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + index);
    const template = ["Morning", "Remote", "Evening"][index % 3];
    const schedule = {
      Morning: { start: "08:00", end: "16:00" },
      Evening: { start: "16:00", end: "00:00" },
      Remote: { start: "09:00", end: "17:00" },
    }[template];
    return {
      id: `sample-shift-${employee._id}`,
      employeeId: employee._id,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      department: employee.department,
      date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
      template,
      ...schedule,
    };
  });
  return {
    employees: dummyEmployeeData,
    attendance: [...weeklyDemoData.attendance, ...dummyAttendanceData],
    leaves: [...weeklyDemoData.leaves, ...dummyLeaveData],
    payslips: dummyPayslipData,
    audits: [],
    shifts: shiftData,
    leaveBalances: Object.fromEntries(dummyEmployeeData.map((employee) => [employee._id, { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 }])),
    attendanceSettings: { latitude: 37.7749, longitude: -122.4194, radius: 300, remoteOverride: false },
    dashboardDemoSeedVersion: 1,
  };
};

export const getRoleName = (role) => ({
  ADMIN: "Super Admin",
  HR_MANAGER: "HR Manager",
  DEPARTMENT_LEAD: "Department Lead",
  EMPLOYEE: "Employee",
}[role] || "Employee");

export const canManageHR = (role) => ["ADMIN", "HR_MANAGER"].includes(role);
export const canReviewLeave = (role) => ["ADMIN", "HR_MANAGER", "DEPARTMENT_LEAD"].includes(role);

export const useHR = () => {
  const context = useContext(HRContext);
  if (!context) throw new Error("useHR must be used within HRProvider");
  return context;
};

export const HRProvider = ({ children }) => {
  const [state, setState] = useState(createInitialState);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const audit = (action, target, oldValue = "", newValue = "") => {
    const savedUser = sessionStorage.getItem("emsUser");
    const actor = savedUser ? JSON.parse(savedUser) : { firstName: "System", lastName: "Admin" };
    const entry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      actor: `${actor.firstName} ${actor.lastName}`,
      action,
      target,
      oldValue: String(oldValue || "—"),
      newValue: String(newValue || "—"),
      timestamp: new Date().toISOString(),
    };
    setState((current) => ({ ...current, audits: [entry, ...current.audits] }));
  };

  const value = useMemo(() => ({
    ...state,
    audit,
    decideLeave: (id, decision) => {
      const request = state.leaves.find((item) => item._id === id);
      if (!request) return null;
      const requestEmployee = state.employees.find((employee) => employee._id === request.employeeId);
      const nextStatus = decision === "REJECTED"
        ? "REJECTED"
        : request.status === "PENDING" ? "LEAD_APPROVED" : "APPROVED";
      const updated = { ...request, status: nextStatus, updatedAt: new Date().toISOString() };
      setState((current) => {
        const latest = current.leaves.find((item) => item._id === id);
        if (!latest || latest.status !== request.status) return current;
        const leaves = current.leaves.map((item) => item._id === id ? updated : item);
        const actor = sessionStorage.getItem("emsUser");
        const profile = actor ? JSON.parse(actor) : { firstName: "System", lastName: "Admin" };
        const actorName = `${profile.firstName} ${profile.lastName}`;
        const entry = {
          id: `audit-${Date.now()}`,
          actor: actorName,
          action: decision === "REJECTED" ? "Leave rejected" : `Leave ${nextStatus === "LEAD_APPROVED" ? "lead-approved" : "HR-approved"}`,
          target: `${request.type} leave · ${requestEmployee ? `${requestEmployee.firstName} ${requestEmployee.lastName}` : "Employee"}`,
          oldValue: request.status,
          newValue: nextStatus,
          timestamp: new Date().toISOString(),
        };
        const leaveBalances = { ...current.leaveBalances };
        if (decision === "REJECTED" && request.balanceReserved) {
          const balance = leaveBalances[request.employeeId] || { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 };
          leaveBalances[request.employeeId] = { ...balance, [request.type]: (balance[request.type] || 0) + request.days };
        }
        return { ...current, leaves, leaveBalances, audits: [entry, ...current.audits] };
      });
      return updated;
    },
    addAttendance: (record) => {
      setState((current) => ({ ...current, attendance: [record, ...current.attendance] }));
      const employee = state.employees.find((item) => item._id === record.employeeId);
      audit("Attendance check-in", employee ? `${employee.firstName} ${employee.lastName}` : record.employeeId, "Not clocked in", record.checkIn);
    },
    updateAttendance: (record) => {
      const previous = state.attendance.find((item) => item._id === record._id);
      setState((current) => ({
        ...current,
        attendance: current.attendance.map((item) => item._id === record._id ? record : item),
      }));
      const isAdjustment = previous && record.checkOut === previous.checkOut
        && (record.status !== previous.status || record.workingHours !== previous.workingHours);
      const isBreakUpdate = !record.checkOut && (record.breakStartedAt !== previous?.breakStartedAt || record.breakMinutes !== previous?.breakMinutes);
      const action = isAdjustment ? "Attendance adjusted" : isBreakUpdate ? "Attendance break updated" : "Attendance check-out";
      const oldValue = isAdjustment
        ? `${previous.status} · ${previous.workingHours ?? "—"} hrs`
        : isBreakUpdate
          ? previous?.breakStartedAt ? "Break in progress" : `${previous?.breakMinutes || 0} break minutes`
          : previous?.checkOut || "In progress";
      const newValue = isAdjustment
        ? `${record.status} · ${record.workingHours ?? "—"} hrs`
        : isBreakUpdate
          ? record.breakStartedAt ? "Break started" : `${record.breakMinutes || 0} break minutes`
          : `${record.checkOut} · ${record.workingHours ?? "—"} hrs`;
      const employee = state.employees.find((item) => item._id === record.employeeId);
      audit(action, employee ? `${employee.firstName} ${employee.lastName}` : record.employeeId, oldValue, newValue);
    },
    runPayroll: (payslips) => {
      setState((current) => ({ ...current, payslips: [...payslips, ...current.payslips] }));
      audit("Payroll generated", `${payslips.length} payslips`, "Draft", new Date().toLocaleDateString());
    },
    addLeave: (request) => {
      const currentBalance = state.leaveBalances[request.employeeId] || { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 };
      if (!Number.isInteger(request.days) || request.days < 1 || request.days > (currentBalance[request.type] || 0)) {
        throw new Error(`Insufficient ${request.type.toLowerCase()} leave balance.`);
      }
      const overlaps = state.leaves.some((existing) => existing.employeeId === request.employeeId
        && ["PENDING", "LEAD_APPROVED", "HR_APPROVED", "APPROVED"].includes(existing.status)
        && new Date(request.startDate) <= new Date(existing.endDate)
        && new Date(request.endDate) >= new Date(existing.startDate));
      if (overlaps) throw new Error("This request overlaps another active leave request.");
      setState((current) => ({
        ...current,
        leaves: [request, ...current.leaves],
        leaveBalances: {
          ...current.leaveBalances,
          [request.employeeId]: {
            ...currentBalance,
            [request.type]: currentBalance[request.type] - request.days,
          },
        },
        audits: [{
          id: `audit-${Date.now()}`,
          actor: `${request.employee?.firstName || "Employee"} ${request.employee?.lastName || ""}`.trim(),
          action: "Leave requested",
          target: `${request.type} leave`,
          oldValue: "—",
          newValue: request.status,
          timestamp: new Date().toISOString(),
        }, ...current.audits],
      }));
    },
    setEmployees: (employees) => setState((current) => ({ ...current, employees })),
    assignShift: (shift) => {
      const previous = state.shifts.find((item) => item.date === shift.date && item.employeeId === shift.employeeId);
      setState((current) => ({ ...current, shifts: [shift, ...current.shifts.filter((item) => !(item.date === shift.date && item.employeeId === shift.employeeId))] }));
      audit("Shift assigned", shift.employeeName, previous ? `${previous.template} ${previous.start}–${previous.end}` : "Unassigned", `${shift.template} ${shift.start}–${shift.end}`);
    },
    updateAttendanceSettings: (settings) => setState((current) => ({ ...current, attendanceSettings: settings })),
  }), [state]);

  return <HRContext.Provider value={value}>{children}</HRContext.Provider>;
};
