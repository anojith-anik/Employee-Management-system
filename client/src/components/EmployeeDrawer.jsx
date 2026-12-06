import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import StatusBadge from "./StatusBadge";
import EmployeeAvatar from "./EmployeeAvatar";
import HistoricalLabel from "./HistoricalLabel";
import { formatDate } from "../utils/formatters";

const EmployeeDrawer = ({ employee, attendance, leaves, leaveBalances, onClose }) => {
  const closeButton = useRef(null);
  const drawer = useRef(null);

  useEffect(() => {
    if (!employee) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const focusable = drawer.current?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [employee, onClose]);

  if (!employee) return null;
  const recentAttendance = attendance
    .filter((record) => record.employeeId === employee._id)
    .sort((a, b) => new Date(b.checkIn || b.date) - new Date(a.checkIn || a.date))
    .slice(0, 5);
  const employeeLeaves = leaves.filter((leave) => leave.employeeId === employee._id);
  const pendingLeaveCount = employeeLeaves.filter((leave) => ["PENDING", "LEAD_APPROVED"].includes(leave.status)).length;
  const attendanceCount = attendance.filter((record) => record.employeeId === employee._id).length;
  const balance = leaveBalances[employee._id] || {};

  return (
    <div className="fixed inset-0 z-[70] flex justify-end" role="presentation">
      <button className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Close employee details" />
      <aside ref={drawer} className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white shadow-2xl animate-slide-in-right dark:bg-slate-900" role="dialog" aria-modal="true" aria-labelledby="employee-drawer-title">
        <div className="flex items-start justify-between border-b border-slate-100 p-6 dark:border-slate-700">
          <div className="flex items-center gap-4">
            <EmployeeAvatar employee={employee} className="size-14 rounded-2xl text-lg" />
            <div>
              <h2 id="employee-drawer-title" className="text-xl font-semibold text-slate-900 dark:text-white">{employee.firstName} {employee.lastName}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{employee.position} · {employee.department}</p>
              <StatusBadge status={employee.employmentStatus} />
            </div>
          </div>
          <button ref={closeButton} type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:bg-slate-800" aria-label="Close employee details"><Icon name="close" /></button>
        </div>
        <div className="space-y-6 p-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-xs text-slate-500 dark:text-slate-400">Email</p><a className="mt-1 block truncate text-sm font-medium text-indigo-600" href={`mailto:${employee.email}`}>{employee.email}</a></div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-xs text-slate-500 dark:text-slate-400">Joined</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">{formatDate(employee.joinDate)}<HistoricalLabel date={employee.joinDate} /></p></div>
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">Leave balance</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {["ANNUAL", "CASUAL", "SICK", "UNPAID"].map((type) => <div key={type} className="rounded-xl border border-slate-100 p-3 dark:border-slate-700"><p className="text-xs text-slate-500 dark:text-slate-400">{type[0]}{type.slice(1).toLowerCase()}</p><p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{balance[type] ?? 0}<span className="ml-1 text-xs font-normal text-slate-400">days</span></p></div>)}
            </div>
            {pendingLeaveCount > 0 && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{pendingLeaveCount} leave request{pendingLeaveCount === 1 ? "" : "s"} awaiting review</p>}
          </div>
          <div>
            <div className="flex items-center justify-between"><h3 className="font-semibold text-slate-900 dark:text-white">Recent attendance</h3><span className="text-xs text-slate-500 dark:text-slate-400">{attendanceCount} record{attendanceCount === 1 ? "" : "s"}</span></div>
            <div className="mt-3 space-y-2">
              {recentAttendance.map((record) => <div key={record._id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800"><span className="text-sm text-slate-700 dark:text-slate-200">{formatDate(record.date)}<HistoricalLabel date={record.date} /></span><StatusBadge status={record.status} /></div>)}
              {!recentAttendance.length && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">No attendance records yet.</p>}
            </div>
          </div>
          <div className="flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-700">
            <Link to="/attendance" onClick={onClose} className="btn-secondary flex-1 text-center dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Attendance</Link>
            <Link to="/leave" onClick={onClose} className="btn-primary flex-1 text-center">Leave management</Link>
          </div>
        </div>
      </aside>
    </div>
  );
};

export default EmployeeDrawer;
