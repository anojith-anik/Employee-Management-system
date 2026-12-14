import { formatCurrency, formatDate } from "./formatters.js";

const pageAction = (text, label, path) => ({
  text,
  actions: [{ label, path }],
});

const monthName = (month) => new Date(2000, month - 1).toLocaleString("en-US", { month: "long" });

const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const isToday = (value) => {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && localDateKey(date) === localDateKey(new Date());
};

const findEmployeeByName = (employees, text) => employees.find((employee) => {
  const fullName = `${employee.firstName} ${employee.lastName}`.trim().toLowerCase();
  return fullName.length > 2 && text.includes(fullName);
});

export const answerHRQuestion = (question, { state, user, canManage }) => {
  const text = question.toLowerCase().replace(/\s+/g, " ").trim();
  const employees = state.employees || [];
  const employee = employees.find((item) => item._id === user.employeeId)
    || employees.find((item) => item.email?.toLowerCase() === user.email?.toLowerCase());
  const mentionedEmployee = findEmployeeByName(employees, text);

  if (!text) return { text: "Type a question about leave, attendance, payslips, or shifts." };
  if (/^(hi|hello|hey|good morning|good afternoon)\b/.test(text)) {
    return { text: "Hello! I can check HR information available to your account or help you find a section." };
  }
  if (/\b(help|what can you do|what can i ask)\b/.test(text)) {
    return {
      text: "Ask about your leave balance or requests, today’s attendance, your latest payslip, or your next shift. HR managers can also ask about team totals and pending leave.",
    };
  }

  if (/\b(registration|registrations|signup|sign up|new employee)\b/.test(text)) {
    if (canManage) {
      return pageAction("Open the employee registration queue to review and approve or reject signups.", "Review registrations", "/employees?registrations=1");
    }
    return { text: "Employee registrations are reviewed by an Admin or HR Manager. Contact HR for an update." };
  }

  if (/\b(leave|holiday|time off|vacation)\b/.test(text)) {
    const wantsBalance = /\b(balance|remaining|available|left)\b/.test(text);
    const wantsStatus = /\b(status|pending|approved|rejected|history|requests)\b/.test(text);
    const wantsAction = /\b(request|apply|submit|book)\b/.test(text);

    if (wantsBalance) {
      let target = employee;
      if (canManage && mentionedEmployee) target = mentionedEmployee;
      if (!canManage && mentionedEmployee && mentionedEmployee._id !== employee?._id) {
        return { text: "I can only show your own private leave information. Ask HR about another employee’s balance." };
      }
      if (!target) {
        return { text: "No employee profile is linked to this account. Contact HR to have your profile checked." };
      }
      const balance = state.leaveBalances?.[target._id];
      if (!balance) return { text: `There is no leave balance recorded for ${target.firstName} ${target.lastName}.` };
      const amounts = Object.entries(balance).map(([type, days]) => `${type.toLowerCase()}: ${days} day${days === 1 ? "" : "s"}`);
      return { text: `${canManage && mentionedEmployee ? `${target.firstName}'s` : "Your"} available leave balance — ${amounts.join(", ")}.` };
    }

    if (wantsStatus) {
      if (canManage) {
        const pending = state.leaves.filter((request) => ["PENDING", "LEAD_APPROVED"].includes(request.status));
        return pageAction(`There ${pending.length === 1 ? "is" : "are"} ${pending.length} leave request${pending.length === 1 ? "" : "s"} awaiting HR review.`, "Review leave requests", "/leave");
      }
      const ownRequests = state.leaves
        .filter((request) => request.employeeId === employee?._id)
        .sort((first, second) => new Date(second.createdAt || second.startDate) - new Date(first.createdAt || first.startDate))
        .slice(0, 5);
      if (!ownRequests.length) return pageAction("There are no leave requests recorded for your profile yet.", "Open Leave Management", "/leave");
      const summary = ownRequests.map((request) => `${request.type} · ${formatDate(request.startDate)} · ${request.status}`).join("; ");
      return pageAction(`Your recent leave requests: ${summary}.`, "Open Leave Management", "/leave");
    }

    if (wantsAction) {
      return pageAction("Choose the leave type and dates in Leave Management; your request will be sent for approval.", "Request leave", "/leave?add=1");
    }
    return pageAction("Open Leave Management to review balances, submit a request, or check its status.", "Open Leave Management", "/leave");
  }

  if (/\b(attendance|clock|check in|check-in|clock in|clock-in)\b/.test(text)) {
    if (/\b(missed|forgot|forgotten)\b/.test(text)) {
      return pageAction("If you missed a clock-in, contact your manager or HR to correct the record.", "Open Attendance", "/attendance");
    }
    if (canManage && /\b(team|today|summary|total)\b/.test(text)) {
      const todayRecords = state.attendance.filter((record) => isToday(record.date || record.checkIn));
      const present = todayRecords.filter((record) => ["PRESENT", "LATE"].includes(record.status)).length;
      return pageAction(`Today’s attendance has ${todayRecords.length} record${todayRecords.length === 1 ? "" : "s"}; ${present} marked present or late.`, "Open Attendance", "/attendance");
    }
    if (!employee) return pageAction("Open Attendance to view team records or contact HR about your profile.", "Open Attendance", "/attendance");
    const records = state.attendance
      .filter((record) => record.employeeId === employee._id)
      .sort((first, second) => new Date(second.date || second.checkIn) - new Date(first.date || first.checkIn));
    if (/\btoday\b/.test(text)) {
      const todayRecord = records.find((record) => isToday(record.date || record.checkIn));
      if (!todayRecord) return pageAction("There is no attendance record for you today.", "Open Attendance", "/attendance");
      return pageAction(`Your attendance today is marked ${todayRecord.status}${todayRecord.checkIn ? `, checked in ${new Date(todayRecord.checkIn).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}.`, "Open Attendance", "/attendance");
    }
    if (!records.length) return pageAction("There are no attendance records linked to your profile yet.", "Open Attendance", "/attendance");
    const latest = records[0];
    return pageAction(`Your latest attendance record is ${formatDate(latest.date || latest.checkIn)}: ${latest.status}${latest.checkIn ? `, checked in ${new Date(latest.checkIn).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}${latest.checkOut ? ` and checked out ${new Date(latest.checkOut).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}.`, "Open Attendance", "/attendance");
  }

  if (/\b(payslip|pay slip|salary|payroll|payday)\b/.test(text)) {
    const target = canManage && mentionedEmployee ? mentionedEmployee : employee;
    if (!target) return pageAction("Open Payslips to review payroll records.", "Open Payslips", "/payslips");
    if (!canManage && mentionedEmployee && mentionedEmployee._id !== target._id) {
      return { text: "I can only show your own payroll information. Ask HR about another employee’s payslip." };
    }
    const payslips = state.payslips
      .filter((payslip) => payslip.employeeId === target._id)
      .sort((first, second) => (second.year * 12 + second.month) - (first.year * 12 + first.month));
    if (!payslips.length) return pageAction(`There are no payslips recorded for ${canManage && mentionedEmployee ? target.firstName : "your profile"} yet.`, "Open Payslips", "/payslips");
    const latest = payslips[0];
    const label = `${monthName(latest.month)} ${latest.year}`;
    return pageAction(`${canManage && mentionedEmployee ? `${target.firstName}'s` : "Your"} latest payslip is for ${label}; net pay is ${formatCurrency(latest.netSalary)}.`, "Open Payslips", "/payslips");
  }

  if (/\b(shift|schedule|roster)\b/.test(text)) {
    if (!employee) return pageAction("Open the shift roster to view or manage team schedules.", "Open Shift Roster", "/shifts");
    const today = localDateKey(new Date());
    const upcoming = state.shifts
      .filter((shift) => shift.employeeId === employee._id && shift.date >= today)
      .sort((first, second) => first.date.localeCompare(second.date));
    if (!upcoming.length) return pageAction("There are no upcoming shifts recorded for your profile.", "Open Shift Roster", "/shifts");
    const next = upcoming[0];
    return pageAction(`Your next shift is ${formatDate(next.date)}: ${next.template || "scheduled"}${next.start && next.end ? `, ${next.start}–${next.end}` : ""}.`, "Open Shift Roster", "/shifts");
  }

  if (canManage && /\b(how many|number of|total|active)\b/.test(text) && /\b(employee|employees|staff|team)\b/.test(text)) {
    const activeCount = employees.filter((item) => item.employmentStatus === "ACTIVE").length;
    return pageAction(`The directory has ${employees.length} employees, ${activeCount} active.`, "Open employees", "/employees");
  }

  if (/\b(policy|policies|rule|entitlement)\b/.test(text)) {
    return { text: "I can’t confirm company-specific policies from the app data. Please check with HR." };
  }

  return {
    text: "I couldn’t match that to the HR data I can access. Try asking about leave balance or status, attendance, payslips, shifts, or a page to open.",
  };
};
