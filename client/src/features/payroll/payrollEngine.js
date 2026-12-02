const overlapsMonth = (date, year, month) => {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  return date >= start && date <= end;
};

const leaveDaysInMonth = (leave, year, month) => {
  const start = new Date(Math.max(new Date(leave.startDate).getTime(), new Date(year, month - 1, 1).getTime()));
  const end = new Date(Math.min(new Date(leave.endDate).getTime(), new Date(year, month, 0, 23, 59, 59, 999)));
  return start <= end ? Math.floor((end - start) / 86400000) + 1 : 0;
};

export const calculatePayroll = ({ employee, attendance, leaves, year, month, overtimeHours = 0, bonus = 0 }) => {
  const baseSalary = Number(employee.basicSalary) || 0;
  const allowanceTotal = Number(employee.allowances) || 0;
  const houseRent = allowanceTotal * 0.7;
  const medical = allowanceTotal * 0.3;
  const attendanceForPeriod = attendance.filter((record) => record.employeeId === employee._id && overlapsMonth(new Date(record.checkIn || record.date), year, month));
  const approvedLeaves = leaves.filter((leave) => leave.employeeId === employee._id && ["APPROVED", "HR_APPROVED"].includes(leave.status));
  const unpaidLeaveDays = approvedLeaves.filter((leave) => leave.type === "UNPAID").reduce((sum, leave) => sum + leaveDaysInMonth(leave, year, month), 0);
  const lateCount = attendanceForPeriod.filter((record) => record.status === "LATE").length;
  const dailyRate = baseSalary / 30;
  const unpaidLeaveDeduction = dailyRate * unpaidLeaveDays;
  const lateDeduction = dailyRate * 0.05 * Math.max(0, lateCount - 3);
  const providentFund = baseSalary * 0.05;
  const overtimePay = (baseSalary / 30 / 8) * Math.max(0, Number(overtimeHours) || 0) * 1.5;
  const grossPay = baseSalary + houseRent + medical + overtimePay + Math.max(0, Number(bonus) || 0);
  const deductions = providentFund + unpaidLeaveDeduction + lateDeduction;

  return {
    employeeId: employee._id,
    employee,
    year,
    month,
    basicSalary: baseSalary,
    houseRent,
    medical,
    providentFund,
    allowances: houseRent + medical,
    overtimeHours: Math.max(0, Number(overtimeHours) || 0),
    overtimePay,
    bonus: Math.max(0, Number(bonus) || 0),
    unpaidLeaveDays,
    lateCount,
    unpaidLeaveDeduction,
    lateDeduction,
    deductions,
    grossPay,
    netSalary: Math.max(0, grossPay - deductions),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};
