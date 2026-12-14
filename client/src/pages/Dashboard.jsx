import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import Icon from "../components/Icon";
import EmployeeDrawer from "../components/EmployeeDrawer";
import UpcomingEventsCard from "../components/UpcomingEventsCard";
import HistoricalLabel from "../components/HistoricalLabel";
import { formatCurrency, formatDate } from "../utils/formatters";
import { downloadCsv, printTable } from "../utils/exporters";
import { canManageHR, canReviewLeave, useHR } from "../store/HRStore";

const Dashboard = () => {
  const { employees, attendance, leaves, payslips, audits, shifts, leaveBalances, decideLeave } = useHR();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { firstName: "System", role: "ADMIN" };
  const mayManageHR = canManageHR(currentUser.role);
  const currentEmployee = employees.find((employee) => employee.email === currentUser.email);
  const mayReview = canReviewLeave(currentUser.role);
  const todayLabel = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const visibleLeaves = leaves.filter((leave) => (mayReview && (currentUser.role !== "DEPARTMENT_LEAD" || employees.find((employee) => employee._id === leave.employeeId)?.department === currentEmployee?.department))
    || leave.employeeId === currentEmployee?._id);
  const pendingLeaves = visibleLeaves.filter((leave) => ["PENDING", "LEAD_APPROVED"].includes(leave.status));
  const visiblePayslips = mayManageHR ? payslips : payslips.filter((payslip) => payslip.employeeId === currentEmployee?._id);
  const latestPayslip = [...visiblePayslips].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  const departments = useMemo(() => [...new Set(employees.map((employee) => employee.department))].map((department) => ({
    name: department,
    count: employees.filter((employee) => employee.department === department).length,
  })).sort((a, b) => b.count - a.count), [employees]);
  const attendanceByDay = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toDateString();
    const records = attendance.filter((record) => new Date(record.checkIn || record.date).toDateString() === key);
    return {
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      present: records.filter((record) => record.status === "PRESENT").length,
      late: records.filter((record) => record.status === "LATE").length,
      leave: leaves.filter((leave) => new Date(leave.startDate) <= date && new Date(leave.endDate) >= date && ["APPROVED", "HR_APPROVED"].includes(leave.status)).length,
    };
  }), [attendance, leaves]);
  const filteredAttendance = attendance.filter((record) => statusFilter === "ALL" || record.status === statusFilter);
  const attendanceFilters = [["ALL", "All"], ["PRESENT", "Present"], ["ABSENT", "Absent"], ["LATE", "Late"]];
  const stats = [
    { label: "Total Employees", value: employees.length, hint: "Active team members", icon: "users", color: "bg-indigo-50 text-indigo-600", trend: `${employees.filter((employee) => employee.employmentStatus === "ACTIVE").length} active` },
    { label: "Departments", value: departments.length, hint: "Across the organization", icon: "dashboard", color: "bg-violet-50 text-violet-600", trend: "Current" },
    { label: "Attendance Records", value: attendance.length, hint: "All recorded dates", icon: "clock", color: "bg-emerald-50 text-emerald-600", trend: "All time" },
    { label: "Pending Leave", value: pendingLeaves.length, hint: "Requests to review", icon: "calendar", color: "bg-amber-50 text-amber-600", trend: pendingLeaves.length ? "Review required" : "All clear" },
  ];
  const actions = [
    ...(mayManageHR ? [{ label: "Review registrations", to: "/employees?registrations=1", icon: "users", primary: true }] : []),
    { label: "Log Attendance", to: "/attendance", icon: "clock" },
    ...(mayManageHR ? [{ label: "Run Payroll", to: "/payslips?run=1", icon: "receipt" }] : []),
    { label: "Review Leaves", to: "/leave", icon: "calendar" },
  ];
  const closeEmployeeDrawer = useCallback(() => setSelectedEmployee(null), []);
  const attendanceExportRows = filteredAttendance.slice(0, 5).map((record) => {
    const employee = employees.find((item) => item._id === record.employeeId);
    return [employee ? `${employee.firstName} ${employee.lastName}` : "Employee", formatDate(record.date), record.checkIn ? new Date(record.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—", record.status];
  });
  const payrollExportRows = visiblePayslips.map((payslip) => {
    const employee = employees.find((item) => item._id === payslip.employeeId);
    return [employee ? `${employee.firstName} ${employee.lastName}` : "Employee", new Date(payslip.year, payslip.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }), formatCurrency(payslip.netSalary)];
  });
  const exportRows = (type) => {
    try {
      if (type === "attendance") {
        downloadCsv("recent-attendance.csv", ["Employee", "Date", "Check in", "Status"], attendanceExportRows);
      } else {
        downloadCsv("payroll-summary.csv", ["Employee", "Pay period", "Net pay"], payrollExportRows);
      }
    } catch (error) {
      toast.error(error.message || "Unable to export this report.");
    }
  };
  const printRows = (type) => {
    try {
      if (type === "attendance") printTable("Recent Attendance", ["Employee", "Date", "Check in", "Status"], attendanceExportRows);
      else printTable("Payroll Summary", ["Employee", "Pay period", "Net pay"], payrollExportRows);
    } catch (error) {
      toast.error(error.message || "Unable to print this report.");
    }
  };
  const canDecide = (leave) => canReviewLeave(currentUser.role)
    && (currentUser.role !== "DEPARTMENT_LEAD" || employees.find((employee) => employee._id === leave.employeeId)?.department === currentEmployee?.department);

  const review = (leave, decision) => {
    const updated = decideLeave(leave._id, decision);
    if (updated) toast.success(decision === "REJECTED" ? "Leave request rejected." : updated.status === "LEAD_APPROVED" ? "Lead approval recorded." : "Leave approved by HR.");
  };

  if (currentUser.role === "EMPLOYEE") {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const personalAttendance = attendance.filter((record) => record.employeeId === currentEmployee?._id);
    const thisMonthAttendance = personalAttendance.filter((record) => {
      const date = new Date(record.checkIn || record.date);
      return date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear();
    });
    const personalLeaves = leaves.filter((leave) => leave.employeeId === currentEmployee?._id)
      .sort((a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate));
    const personalShifts = shifts.filter((shift) => shift.employeeId === currentEmployee?._id && shift.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date));
    const upcomingShift = personalShifts[0];
    const personalBalance = currentEmployee ? leaveBalances[currentEmployee._id] || {} : {};
    const leaveDaysRemaining = ["ANNUAL", "CASUAL", "SICK"].reduce((total, type) => total + (personalBalance[type] || 0), 0);
    const personalPayslip = [...visiblePayslips].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    const personalStats = [
      { label: "My attendance this month", value: thisMonthAttendance.length, hint: "Check-ins recorded this month", icon: "clock", color: "bg-emerald-50 text-emerald-600" },
      { label: "Leave balance remaining", value: `${leaveDaysRemaining} days`, hint: "Annual, casual & sick", icon: "calendar", color: "bg-violet-50 text-violet-600" },
      { label: "Upcoming shift", value: upcomingShift ? new Date(`${upcomingShift.date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Not scheduled", hint: upcomingShift ? `${upcomingShift.template} · ${upcomingShift.start}–${upcomingShift.end}` : "Check with your manager", icon: "calendarClock", color: "bg-indigo-50 text-indigo-600" },
      { label: "Latest payslip", value: personalPayslip ? formatCurrency(personalPayslip.netSalary) : "—", hint: personalPayslip ? `${new Date(personalPayslip.year, personalPayslip.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })}${new Date(personalPayslip.year, personalPayslip.month - 1, 1) < new Date(new Date().getFullYear(), new Date().getMonth(), 1) ? " · historical period" : ""}` : "No payslip yet", icon: "receipt", color: "bg-amber-50 text-amber-600" },
    ];

    return (
      <div className="animate-fade-in">
        <PageHeader title="My dashboard" subtitle={`Welcome back, ${currentUser.firstName}. Here's your personal work summary for ${todayLabel}.`} className="!mb-4" />
        <section aria-label="Self-service actions" className="mb-5">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Quick actions</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[{ label: "Check in / out", to: "/attendance", icon: "clock", primary: true }, { label: "Request leave", to: "/leave?add=1", icon: "calendar" }, { label: "My payslips", to: "/payslips", icon: "receipt" }, { label: "My shifts", to: "/shifts", icon: "calendarClock" }].map((action) => <Link key={action.label} to={action.to} className={`inline-flex items-center justify-center gap-2 rounded-xl text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${action.primary ? "min-h-11 bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700" : "min-h-9 border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-slate-800"}`}><Icon name={action.icon} size={16} />{action.label}</Link>)}
          </div>
        </section>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Personal summary">
          {personalStats.map((stat) => <article key={stat.label} className="card card-hover p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-medium text-slate-500">{stat.label}</p><p className="mt-2 truncate text-2xl font-semibold tracking-tight text-slate-900">{stat.value}</p></div><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${stat.color}`}><Icon name={stat.icon} size={19} /></span></div><p className="mt-2 text-xs text-slate-500">{stat.hint}</p></article>)}
        </section>
        <section className="mt-5 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <article className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5"><h2 className="font-semibold text-slate-900">My recent check-ins</h2><p className="mt-1 text-xs text-slate-500">Latest personal records · monthly total shown above</p></div>
            <div className="overflow-x-auto"><table className="table-modern table-compact min-w-[560px]"><thead><tr><th>Date</th><th>Check in</th><th>Check out</th><th>Status</th></tr></thead><tbody>
              {[...personalAttendance].sort((a, b) => new Date(b.checkIn || b.date) - new Date(a.checkIn || a.date)).slice(0, 6).map((record) => <tr key={record._id}><td className="text-slate-500">{formatDate(record.date)}<HistoricalLabel date={record.date} /></td><td className="text-slate-600">{record.checkIn ? new Date(record.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td className="text-slate-600">{record.checkOut ? new Date(record.checkOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td><StatusBadge status={record.status} label={record.status === "PRESENT" ? "Present" : undefined} /></td></tr>)}
              {!personalAttendance.length && <tr><td colSpan="4" className="py-8 text-center text-slate-500">Your check-ins will appear here.</td></tr>}
            </tbody></table></div>
          </article>
          <div className="space-y-4">
            <article className="card p-4"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">My leave requests</h2><p className="mt-1 text-xs text-slate-500">Track your request status</p></div><Link to="/leave" className="text-xs font-semibold text-indigo-600">View all</Link></div>
              <div className="mt-3 space-y-2.5">{personalLeaves.slice(0, 4).map((leave) => <div key={leave._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div className="min-w-0"><p className="text-sm font-medium text-slate-800">{leave.type.charAt(0) + leave.type.slice(1).toLowerCase()} leave</p><p className="mt-1 text-xs text-slate-500">{formatDate(leave.startDate)} – {formatDate(leave.endDate)}</p></div><StatusBadge status={leave.status} /></div>)}
              {!personalLeaves.length && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">You have no leave requests yet.</p>}</div>
            </article>
            <article className="card p-4"><p className="text-sm font-medium text-slate-500">Latest payslip</p><h2 className="mt-2 text-2xl font-semibold text-slate-900">{formatCurrency(personalPayslip?.netSalary)}</h2><p className="mt-1 text-xs text-slate-500">{personalPayslip ? new Date(personalPayslip.year, personalPayslip.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "No payslip available"}</p><Link to="/payslips" className="btn-secondary mt-3 inline-flex w-full items-center justify-center !py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">View payslip history</Link></article>
            <UpcomingEventsCard />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <PageHeader title="Dashboard" subtitle={`Good morning, ${currentUser.firstName}. Here's what's happening across your team on ${todayLabel}.`} className="!mb-4" />

      <section aria-label="Quick actions" className="mb-5">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Quick actions</p>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">{actions.map((action) => <Link key={action.label} to={action.to} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-center text-xs font-medium transition sm:px-3.5 sm:text-sm ${action.primary ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700" : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500"}`}><Icon name={action.icon} size={16} />{action.label}</Link>)}</div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Workforce summary">
        {stats.map((stat) => <article key={stat.label} className="card card-hover p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{stat.label}</p><p className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-slate-900">{stat.value}</p></div><span className={`grid size-9 place-items-center rounded-xl ${stat.color}`}><Icon name={stat.icon} size={19} /></span></div>
          <div className="mt-3 flex items-center justify-between gap-2"><p className="text-xs text-slate-500">{stat.hint}</p><span className="text-[11px] font-semibold text-emerald-600">{stat.trend}</span></div>
        </article>)}
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <article className="card p-4">
          <div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Attendance overview</h2><p className="mt-1 text-xs text-slate-500">Daily breakdown for this week</p></div><Link to="/attendance" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">View attendance →</Link></div>
          <div className="mt-4 flex h-44 items-end justify-between gap-3 border-b border-slate-100 pb-2">
            {attendanceByDay.map((day) => {
              const max = Math.max(1, ...attendanceByDay.map((item) => item.present + item.late + item.leave));
              const factor = 138 / max;
              return <div key={day.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div className="flex h-[138px] w-full max-w-12 items-end overflow-hidden rounded-t-md bg-slate-50"><div title={`${day.label}: ${day.present} present`} className="w-full bg-emerald-400" style={{ height: `${day.present * factor}px` }} /><div title={`${day.label}: ${day.late} late`} className="w-full bg-amber-400" style={{ height: `${day.late * factor}px` }} /><div title={`${day.label}: ${day.leave} on leave`} className="w-full bg-violet-400" style={{ height: `${day.leave * factor}px` }} /></div><span className="tabular-nums text-[11px] text-slate-400">{day.label}</span></div>;
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500"><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-emerald-400" />Present</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-amber-400" />Late</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-violet-400" />On Leave</span></div>
        </article>
        <article className="card p-4">
          <div><h2 className="font-semibold text-slate-900">Department distribution</h2><p className="mt-1 text-xs text-slate-500">Employees by department</p></div>
          <div className="mt-4 space-y-3">{departments.slice(0, 5).map((department) => <div key={department.name}>
            <div className="mb-1.5 flex justify-between text-xs"><span className="font-medium text-slate-700">{department.name}</span><span className="text-slate-400">{department.count}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(8, department.count / Math.max(employees.length, 1) * 100)}%` }} /></div>
          </div>)}</div>
        </article>
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <article className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
            <div><h2 className="font-semibold text-slate-900">Recent attendance</h2><p className="mt-1 text-xs text-slate-500">Latest team records · filter by status</p></div>
          <div className="flex flex-wrap items-center gap-1">{attendanceFilters.map(([value, label]) => <button key={value} type="button" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)} className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${statusFilter === value ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:bg-slate-100"}`}>{label}</button>)}<button type="button" onClick={() => exportRows("attendance")} className="ml-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-indigo-600">CSV</button><button type="button" onClick={() => printRows("attendance")} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-indigo-600">PDF</button><Link to="/attendance" className="ml-1 text-xs font-semibold text-indigo-600">View all</Link></div>
          </div>
          <div className="overflow-x-auto"><table className="table-modern table-compact min-w-[560px]"><thead><tr><th>Employee</th><th>Date</th><th>Check in</th><th>Status</th></tr></thead><tbody>
            {filteredAttendance.slice(0, 5).map((record) => {
              const employee = employees.find((item) => item._id === record.employeeId);
              return <tr key={record._id}><td className="font-medium text-slate-800">{employee ? <button type="button" className="text-left hover:text-indigo-600 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500" onClick={() => setSelectedEmployee(employee)}>{employee.firstName} {employee.lastName}</button> : "Employee"}</td><td className="text-slate-500">{formatDate(record.date)}<HistoricalLabel date={record.date} /></td><td className="text-slate-600">{record.checkIn ? new Date(record.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td><StatusBadge status={record.status} /></td></tr>;
            })}
            {!filteredAttendance.length && <tr><td colSpan="4" className="py-8 text-center text-slate-500">No attendance records match this filter.</td></tr>}
          </tbody></table></div>
        </article>
        <div className="space-y-4">
          <article className="card p-4">
            <div className="flex items-start justify-between gap-4"><div><p className="text-sm font-medium text-slate-500">Latest payroll</p><h2 className="mt-2 tabular-nums text-2xl font-semibold text-slate-900">{formatCurrency(latestPayslip?.netSalary)}</h2><p className="mt-1 tabular-nums text-xs text-slate-500">{latestPayslip ? `${new Date(latestPayslip.year, latestPayslip.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })} · ${new Date(latestPayslip.year, latestPayslip.month - 1, 1) < new Date(new Date().getFullYear(), new Date().getMonth(), 1) ? "historical period" : "current period"}` : "No payslip yet"}</p></div><span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Icon name="receipt" /></span></div>
            {mayManageHR && <div className="mt-4 flex gap-2"><button type="button" onClick={() => exportRows("payroll")} className="btn-secondary flex-1 !py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Export CSV</button><button type="button" onClick={() => printRows("payroll")} className="btn-secondary flex-1 !py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Export PDF</button></div>}
            <Link to="/payslips" className="btn-secondary mt-4 inline-flex w-full items-center justify-center !rounded-xl">View payroll</Link>
          </article>
          <article className="card p-4">
            <div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Leave requests</h2><p className="mt-1 text-xs text-slate-500">Approval queue</p></div><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{pendingLeaves.length} pending request{pendingLeaves.length === 1 ? "" : "s"}</span></div>
            {pendingLeaves.length ? <div className="mt-4 space-y-3">{pendingLeaves.slice(0, 2).map((leave) => {
              const employee = Array.isArray(leave.employee) ? leave.employee[0] : leave.employee || employees.find((item) => item._id === leave.employeeId);
              return <div key={leave._id} className="rounded-xl border border-slate-100 p-3"><div className="flex items-center justify-between gap-2"><div><p className="text-sm font-medium text-slate-800">{employee ? `${employee.firstName} ${employee.lastName}` : "Employee"}</p><p className="mt-1 text-xs text-slate-500">{leave.type} · {formatDate(leave.startDate)}</p></div><StatusBadge status={leave.status} /></div>
                {canDecide(leave) && <div className="mt-3 flex gap-2 border-t border-slate-100 pt-2"><button onClick={() => review(leave, "APPROVED")} className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">{leave.status === "PENDING" ? "Lead approve" : "HR approve"}</button><button onClick={() => review(leave, "REJECTED")} className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">Reject</button></div>}
              </div>;
            })}</div> : <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-500">There are no pending requests.</p>}
            <Link to="/leave" className="mt-3 inline-block text-xs font-semibold text-indigo-600">Open leave management →</Link>
          </article>
          <article className="card p-4"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Recent activity</h2><p className="mt-1 text-xs text-slate-500">Latest changes across your workspace</p></div>{mayManageHR && <Link to="/audit-logs" className="text-xs font-semibold text-indigo-600">Audit log</Link>}</div>
            <div className="mt-3 space-y-3">{audits.slice(0, 3).map((item) => <div key={item.id} className="flex gap-3"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-indigo-400" /><div className="min-w-0"><p className="text-xs text-slate-700"><b className="font-semibold">{item.actor}</b> {item.action.toLowerCase()} · {item.target}</p><p className="mt-1 text-[10px] text-slate-400">{new Date(item.timestamp).toLocaleString()}</p></div></div>)}{audits.length === 0 && <p className="text-xs text-slate-400">Workspace activity will appear here as changes are made.</p>}</div>
          </article>
          <UpcomingEventsCard />
        </div>
      </section>
      <EmployeeDrawer employee={selectedEmployee} attendance={attendance} leaves={leaves} leaveBalances={leaveBalances} onClose={closeEmployeeDrawer} />
    </div>
  );
};

export default Dashboard;
