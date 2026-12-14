import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  dummyAttendanceData,
  dummyEmployeeData,
  dummyLeaveData,
  dummyPayslipData,
} from "../assets/assets";
import { apiRequest } from "../utils/api";

const STORAGE_KEY = "myemsState";
const HRContext = createContext(null);
let stateSaveQueue = Promise.resolve();

const saveHRState = (state, token) => {
  const request = stateSaveQueue.catch(() => undefined).then(async () => {
    await apiRequest("/api/state", {
      token,
      method: "PUT",
      body: JSON.stringify({ state }),
    });
  });
  stateSaveQueue = request;
  return request;
};

const onboardingTasks = [
  { title: "Send the welcome package", description: "Share the welcome note, first-day plan, and key team contacts.", owner: "HR", dueInDays: 0 },
  { title: "Complete employee paperwork", description: "Collect signed policies and required employment forms.", owner: "Employee", dueInDays: 1 },
  { title: "Verify identity and eligibility", description: "Review and record the required identity and work eligibility documents.", owner: "HR", dueInDays: 1 },
  { title: "Set up payroll and benefits", description: "Confirm payroll details and explain available benefits.", owner: "HR", dueInDays: 2 },
  { title: "Prepare accounts and equipment", description: "Request system access and make sure equipment is ready.", owner: "IT", dueInDays: 2 },
  { title: "Schedule the manager introduction", description: "Arrange a team introduction and role expectations session.", owner: "Manager", dueInDays: 3 },
  { title: "Complete the first-week check-in", description: "Check in with the employee and capture any follow-up actions.", owner: "Manager", dueInDays: 7 },
];

const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const createOnboardingChecklist = (employee) => {
  const startedAt = new Date();
  return {
    employeeId: employee._id,
    startedAt: startedAt.toISOString(),
    tasks: onboardingTasks.map((task, index) => {
      const dueDate = new Date(startedAt);
      dueDate.setDate(dueDate.getDate() + task.dueInDays);
      return {
        id: `${employee._id}-onboarding-${index + 1}`,
        title: task.title,
        description: task.description,
        owner: task.owner,
        dueDate: localDateKey(dueDate),
        completed: false,
        completedAt: null,
      };
    }),
  };
};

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
    return { ...state, onboarding: state.onboarding || {} };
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
    onboarding: {},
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
  const [initialState] = useState(createInitialState);
  const [state, setState] = useState(initialState);
  const [authToken, setAuthToken] = useState(() => sessionStorage.getItem("emsToken"));
  const [loaded, setLoaded] = useState(() => !sessionStorage.getItem("emsToken"));
  const [loadedToken, setLoadedToken] = useState(null);
  const [connectionError, setConnectionError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);

  useEffect(() => {
    if (!authToken || loadedToken === authToken) return undefined;
    let active = true;

    const loadState = async () => {
      try {
        const result = await apiRequest("/api/state", { token: authToken });
        if (result.state === null) {
          await saveHRState(initialState, authToken);
        } else if (result.state && typeof result.state === "object" && !Array.isArray(result.state)) {
          setState((current) => ({
            ...current,
            ...result.state,
            onboarding: result.state.onboarding || {},
          }));
        } else {
          throw new Error("MongoDB returned an invalid HR state.");
        }
        if (active) {
          setLoadedToken(authToken);
          setLoaded(true);
        }
      } catch (error) {
        if (active) {
          setLoaded(false);
          setConnectionError(error.message);
        }
      }
    };

    loadState();
    return () => { active = false; };
  }, [authToken, loadedToken, loadAttempt, initialState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (!loaded || !authToken || loadedToken !== authToken) return undefined;
    const timer = setTimeout(() => {
      saveHRState(state, authToken)
        .then(() => setSyncError(""))
        .catch((error) => setSyncError(error.message));
    }, 400);
    return () => clearTimeout(timer);
  }, [state, loaded, authToken, loadedToken, saveAttempt]);

  const authenticate = useCallback(async (mode, credentials) => {
    const result = await apiRequest(`/api/auth/${mode}`, {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    if (mode === "register") return result;

    const token = result.token;
    const remote = await apiRequest("/api/state", { token });
    if (remote.state === null && !["ADMIN", "HR_MANAGER"].includes(result.user.role)) {
      throw new Error("An administrator must sign in once to initialize the HR database before employee accounts can use it.");
    }
    let nextState = remote.state
      ? { ...initialState, ...remote.state, onboarding: remote.state.onboarding || {} }
      : initialState;
    let needsSave = !remote.state;

    if (result.user.role === "EMPLOYEE"
      && !nextState.employees.some((employee) => employee.email.toLowerCase() === result.user.email)) {
      const employee = {
        _id: result.user.employeeId || `employee-${Date.now()}`,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        email: result.user.email,
        department: "Engineering",
        position: "Employee",
        shiftTemplate: "Morning",
        basicSalary: 0,
        employmentStatus: "ACTIVE",
        joinDate: new Date().toISOString(),
      };
      nextState = {
        ...nextState,
        employees: [employee, ...nextState.employees],
        leaveBalances: {
          ...nextState.leaveBalances,
          [employee._id]: { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 },
        },
      };
      needsSave = true;
    }

    if (needsSave) await saveHRState(nextState, token);
    sessionStorage.setItem("emsToken", token);
    sessionStorage.setItem("emsUser", JSON.stringify(result.user));
    setState(nextState);
    setAuthToken(token);
    setLoadedToken(token);
    setLoaded(true);
    setConnectionError("");
    setSyncError("");
    return result.user;
  }, [initialState]);

  const logout = useCallback(() => {
    sessionStorage.removeItem("emsToken");
    sessionStorage.removeItem("emsUser");
    sessionStorage.removeItem("emsEmployees");
    setAuthToken(null);
    setLoadedToken(null);
    setLoaded(true);
    setConnectionError("");
    setSyncError("");
  }, []);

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
    authToken,
    authenticate,
    logout,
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
    setEmployees: (employees) => setState((current) => ({
      ...current,
      employees,
      leaveBalances: {
        ...current.leaveBalances,
        ...Object.fromEntries(employees
          .filter((employee) => !current.leaveBalances[employee._id])
          .map((employee) => [employee._id, { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 }])),
      },
    })),
    startOnboarding: (employee) => {
      const existing = state.onboarding[employee._id];
      if (existing) return existing;
      const checklist = createOnboardingChecklist(employee);
      setState((current) => current.onboarding[employee._id]
        ? current
        : { ...current, onboarding: { ...current.onboarding, [employee._id]: checklist } });
      audit("Onboarding started", `${employee.firstName} ${employee.lastName}`, "Not started", new Date(checklist.startedAt).toLocaleDateString());
      return checklist;
    },
    updateOnboardingTask: (employeeId, taskId, completed) => {
      const checklist = state.onboarding[employeeId];
      const task = checklist?.tasks.find((item) => item.id === taskId);
      if (!task || task.completed === completed) return null;
      const updatedTasks = checklist.tasks.map((item) => item.id === taskId
        ? { ...item, completed, completedAt: completed ? new Date().toISOString() : null }
        : item);
      const updatedChecklist = {
        ...checklist,
        tasks: updatedTasks,
        completedAt: updatedTasks.every((item) => item.completed) ? new Date().toISOString() : null,
      };
      setState((current) => ({
        ...current,
        onboarding: { ...current.onboarding, [employeeId]: updatedChecklist },
      }));
      const employee = state.employees.find((item) => item._id === employeeId);
      audit(completed ? "Onboarding task completed" : "Onboarding task reopened",
        `${employee ? `${employee.firstName} ${employee.lastName}` : "Employee"} · ${task.title}`,
        completed ? "Open" : "Complete",
        completed ? "Complete" : "Open");
      return updatedChecklist;
    },
    assignShift: (shift) => {
      const previous = state.shifts.find((item) => item.date === shift.date && item.employeeId === shift.employeeId);
      setState((current) => ({ ...current, shifts: [shift, ...current.shifts.filter((item) => !(item.date === shift.date && item.employeeId === shift.employeeId))] }));
      audit("Shift assigned", shift.employeeName, previous ? `${previous.template} ${previous.start}–${previous.end}` : "Unassigned", `${shift.template} ${shift.start}–${shift.end}`);
    },
    updateAttendanceSettings: (settings) => setState((current) => ({ ...current, attendanceSettings: settings })),
  }), [state, authToken, authenticate, logout]);

  if (authToken && !loaded && !connectionError) {
    return <main className="grid min-h-screen place-items-center p-6 text-center text-slate-600">Connecting to MongoDB...</main>;
  }

  if (authToken && connectionError) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <section className="max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">Could not connect to the HR database</h1>
          <p role="alert" className="mt-2 text-sm text-rose-700">{connectionError}</p>
          <div className="mt-5 flex justify-center gap-3">
            <button type="button" className="btn-secondary" onClick={() => {
              setConnectionError("");
              setLoadAttempt((attempt) => attempt + 1);
            }}>Retry connection</button>
            <button type="button" className="btn-primary" onClick={logout}>Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <HRContext.Provider value={value}>
      {authToken && syncError && <div role="alert" className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-3 bg-rose-700 px-4 py-3 text-sm text-white">
        <span>MongoDB save failed: {syncError}</span>
        <button type="button" className="font-semibold underline" onClick={() => setSaveAttempt((attempt) => attempt + 1)}>Retry save</button>
      </div>}
      {children}
    </HRContext.Provider>
  );
};
