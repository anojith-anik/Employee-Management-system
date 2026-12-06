import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import EmployeeDrawer from "../components/EmployeeDrawer";
import HistoricalLabel from "../components/HistoricalLabel";
import Icon from "../components/Icon";
import { getWorkingHoursDisplay } from "../assets/assets";
import { formatDate, formatTime } from "../utils/formatters";
import { downloadCsv, printTable } from "../utils/exporters";
import { canManageHR, useHR } from "../store/HRStore";

const dateKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const distanceInMeters = (first, second) => {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const earthRadius = 6371000;
  const deltaLatitude = toRadians(second.latitude - first.latitude);
  const deltaLongitude = toRadians(second.longitude - first.longitude);
  const value = Math.sin(deltaLatitude / 2) ** 2
    + Math.cos(toRadians(first.latitude)) * Math.cos(toRadians(second.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};

const getPosition = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) {
    reject(new Error("Geolocation is not supported by this browser."));
    return;
  }
  navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
});

const Attendance = () => {
  const { attendance: records, employees, shifts, leaves, leaveBalances, attendanceSettings, addAttendance, updateAttendance } = useHR();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [throughDate, setThroughDate] = useState("");
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [now, setNow] = useState(Date.now());
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { email: "johndoe@example.com" };
  const currentEmployee = employees.find((employee) => employee.email === currentUser.email);
  const mayAdjust = canManageHR(currentUser.role);
  const todayKey = dateKey(now);
  const todayRecord = records.find((record) => record.employeeId === currentEmployee?._id && dateKey(record.checkIn || record.date) === todayKey);
  const isClockedIn = Boolean(todayRecord?.checkIn && !todayRecord?.checkOut);
  const assignedShift = shifts.find((item) => item.employeeId === currentEmployee?._id && item.date === todayKey);
  const scopedRecords = useMemo(() => mayAdjust ? records : records.filter((record) => record.employeeId === currentEmployee?._id), [currentEmployee?._id, mayAdjust, records]);
  const filteredRecords = useMemo(() => scopedRecords.filter((record) => {
    const employee = employees.find((item) => item._id === record.employeeId);
    const recordDate = dateKey(record.checkIn || record.date);
    return (statusFilter === "ALL" || record.status === statusFilter)
      && (employeeFilter === "ALL" || record.employeeId === employeeFilter)
      && (departmentFilter === "ALL" || employee?.department === departmentFilter)
      && (!fromDate || recordDate >= fromDate)
      && (!throughDate || recordDate <= throughDate);
  }), [departmentFilter, employeeFilter, employees, fromDate, scopedRecords, statusFilter, throughDate]);
  const sortedRecords = useMemo(() => [...filteredRecords].sort((a, b) => new Date(b.checkIn || b.date) - new Date(a.checkIn || a.date)), [filteredRecords]);
  const [busy, setBusy] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState("");
  const [editStatus, setEditStatus] = useState("PRESENT");
  const [editHours, setEditHours] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleClockAction = async () => {
    if (!currentEmployee) {
      toast.error("No employee profile is linked to this account.");
      return;
    }
    setBusy(true);
    try {
      if (!todayRecord || todayRecord.checkOut) {
        let location = null;
        const remote = attendanceSettings.remoteOverride || assignedShift?.template === "Remote";
        if (!remote) {
          if (!Number.isFinite(attendanceSettings.latitude) || !Number.isFinite(attendanceSettings.longitude) || attendanceSettings.radius <= 0) {
            throw new Error("Office geofence settings are invalid. Ask an administrator to review Settings.");
          }
          const position = await getPosition();
          location = { latitude: position.coords.latitude, longitude: position.coords.longitude };
          const meters = distanceInMeters(location, { latitude: attendanceSettings.latitude, longitude: attendanceSettings.longitude });
          if (meters > attendanceSettings.radius) {
            throw new Error(`Outside the office geofence (${Math.round(meters)} m away; ${attendanceSettings.radius} m allowed).`);
          }
        }
        const nowDate = new Date();
        const [startHour, startMinute] = (assignedShift?.start || "09:00").split(":").map(Number);
        const shiftStart = new Date(nowDate);
        shiftStart.setHours(startHour, startMinute, 0, 0);
        const isLate = nowDate.getTime() > shiftStart.getTime() + 10 * 60000;
        addAttendance({
          _id: `local-${nowDate.getTime()}`,
          employeeId: currentEmployee._id,
          date: nowDate.toISOString(),
          checkIn: nowDate.toISOString(),
          checkInLocation: location,
          status: isLate ? "LATE" : "PRESENT",
          shiftTemplate: assignedShift?.template || "Morning",
          breakMinutes: 0,
        });
        toast.success(remote ? "Remote check-in recorded." : "You are checked in within the office geofence.");
      } else if (todayRecord.breakStartedAt) {
        const minutes = Math.max(0, Math.round((Date.now() - new Date(todayRecord.breakStartedAt).getTime()) / 60000));
        updateAttendance({ ...todayRecord, breakStartedAt: null, breakMinutes: (todayRecord.breakMinutes || 0) + minutes });
        toast.success(`Break ended · ${minutes} minutes recorded.`);
      } else {
        const breakStartedAt = new Date().toISOString();
        updateAttendance({ ...todayRecord, breakStartedAt });
        toast.success("Break started.");
      }
    } catch (error) {
      toast.error(error.code === 1 ? "Location permission was denied. Allow location access to check in." : error.code === 3 ? "Location lookup timed out. Try again." : error.message || "Unable to validate your location.");
    } finally {
      setBusy(false);
    }
  };

  const checkOut = () => {
    if (!todayRecord) return;
    const nowDate = new Date();
    const breakMinutes = (todayRecord.breakMinutes || 0) + (todayRecord.breakStartedAt ? Math.max(0, Math.round((nowDate.getTime() - new Date(todayRecord.breakStartedAt).getTime()) / 60000)) : 0);
    const elapsed = Math.max(0, (nowDate.getTime() - new Date(todayRecord.checkIn).getTime()) / 3600000 - breakMinutes / 60);
    const [startHour] = (assignedShift?.start || "09:00").split(":").map(Number);
    const [endHour, endMinute] = (assignedShift?.end || "17:00").split(":").map(Number);
    const shiftEnd = new Date(nowDate);
    shiftEnd.setHours(endHour, endMinute, 0, 0);
    if (endHour <= startHour) shiftEnd.setDate(shiftEnd.getDate() + 1);
    const status = nowDate.getTime() < shiftEnd.getTime() - 10 * 60000 ? "EARLY_EXIT" : todayRecord.status;
    updateAttendance({ ...todayRecord, checkOut: nowDate.toISOString(), breakStartedAt: null, breakMinutes, workingHours: Math.round(elapsed * 100) / 100, status });
    toast.success("Your attendance has been checked out.");
  };

  const startBreak = () => {
    if (!todayRecord || todayRecord.checkOut) return;
    if (!todayRecord.breakStartedAt) {
      updateAttendance({ ...todayRecord, breakStartedAt: new Date().toISOString() });
      toast.success("Break started.");
    } else {
      const minutes = Math.max(0, Math.round((Date.now() - new Date(todayRecord.breakStartedAt).getTime()) / 60000));
      updateAttendance({ ...todayRecord, breakStartedAt: null, breakMinutes: (todayRecord.breakMinutes || 0) + minutes });
      toast.success(`Break ended · ${minutes} minutes recorded.`);
    }
  };

  const clockAction = () => {
    if (isClockedIn) checkOut();
    else handleClockAction();
  };
  const saveAdjustment = (record) => {
    const hours = Number(editHours);
    if (!Number.isFinite(hours) || hours < 0 || hours > 24) {
      toast.error("Enter a valid duration between 0 and 24 hours.");
      return;
    }
    updateAttendance({ ...record, status: editStatus, workingHours: hours });
    setEditingRecordId("");
    toast.success("Attendance adjustment saved and audited.");
  };
  const todayCount = scopedRecords.filter((record) => dateKey(record.checkIn || record.date) === todayKey).length;
  const totalHours = scopedRecords.reduce((sum, record) => sum + (Number(record.workingHours) || 0), 0);
  const activeBreakSeconds = todayRecord?.breakStartedAt ? Math.max(0, Math.floor((now - new Date(todayRecord.breakStartedAt).getTime()) / 1000)) : 0;
  const elapsedSeconds = isClockedIn ? Math.max(0, Math.floor((now - new Date(todayRecord.checkIn).getTime()) / 1000) - ((todayRecord.breakMinutes || 0) * 60) - activeBreakSeconds) : 0;
  const timer = `${String(Math.floor(elapsedSeconds / 3600)).padStart(2, "0")}:${String(Math.floor(elapsedSeconds % 3600 / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;
  const closeEmployeeDrawer = useCallback(() => setSelectedEmployee(null), []);
  const exportRows = sortedRecords.map((record) => {
    const employee = employees.find((item) => item._id === record.employeeId);
    return [employee ? `${employee.firstName} ${employee.lastName}` : "Employee", employee?.department || "", formatDate(record.date), formatTime(record.checkIn), formatTime(record.checkOut), record.status, getWorkingHoursDisplay(record)];
  });
  const exportAttendance = (asPdf = false) => {
    try {
      if (asPdf) printTable("Attendance report", ["Employee", "Department", "Date", "Check in", "Check out", "Status", "Hours"], exportRows);
      else downloadCsv("attendance-report.csv", ["Employee", "Department", "Date", "Check in", "Check out", "Status", "Hours"], exportRows);
    } catch (error) {
      toast.error(error.message || "Unable to export the attendance report.");
    }
  };
  const submitManualEntry = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const employee = employees.find((item) => item._id === formData.get("employeeId"));
    const day = String(formData.get("date"));
    const checkInTime = String(formData.get("checkIn"));
    const checkOutTime = String(formData.get("checkOut") || "");
    const checkIn = new Date(`${day}T${checkInTime}`);
    const checkOut = checkOutTime ? new Date(`${day}T${checkOutTime}`) : null;
    if (!employee || Number.isNaN(checkIn.getTime()) || (checkOut && (Number.isNaN(checkOut.getTime()) || checkOut < checkIn))) {
      toast.error("Choose an employee and valid attendance times.");
      return;
    }
    const status = String(formData.get("status"));
    addAttendance({
      _id: `manual-${Date.now()}`,
      employeeId: employee._id,
      date: new Date(`${day}T00:00:00`).toISOString(),
      checkIn: checkIn.toISOString(),
      checkOut: checkOut?.toISOString() || null,
      workingHours: checkOut ? Math.round(((checkOut - checkIn) / 3600000) * 100) / 100 : null,
      status,
      shiftTemplate: employee.shiftTemplate || "Manual",
    });
    setShowManualEntry(false);
    event.currentTarget.reset();
    toast.success("Manual attendance entry added.");
  };

  return <div className="animate-fade-in">
    <PageHeader title="Attendance" subtitle={mayAdjust ? "Review and manage organization-wide attendance records." : "Track your check-ins, working time, and attendance history."} className="!mb-4" action={mayAdjust ? <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setShowManualEntry((show) => !show)} className="btn-primary !rounded-xl">{showManualEntry ? "Cancel entry" : "Log attendance"}</button><button type="button" onClick={() => exportAttendance(false)} className="btn-secondary !py-2">CSV</button><button type="button" onClick={() => exportAttendance(true)} className="btn-secondary !py-2">PDF</button></div> : null} />
    {showManualEntry && mayAdjust && <form onSubmit={submitManualEntry} className="card mb-5 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-5">
      <label className="text-sm font-medium text-slate-700">Employee<select name="employeeId" className="mt-2" required>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.firstName} {employee.lastName}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Date<input name="date" type="date" defaultValue={dateKey(new Date())} required className="mt-2" /></label>
      <label className="text-sm font-medium text-slate-700">Check in<input name="checkIn" type="time" required defaultValue="09:00" className="mt-2" /></label>
      <label className="text-sm font-medium text-slate-700">Check out<input name="checkOut" type="time" className="mt-2" /></label>
      <div className="flex items-end gap-2"><select name="status" aria-label="Manual attendance status" className="mb-0"><option value="PRESENT">Present</option><option value="LATE">Late</option><option value="ABSENT">Absent</option><option value="ON_LEAVE">On Leave</option></select><button className="btn-primary shrink-0">Save</button></div>
    </form>}
    <section className={`mb-5 grid gap-4 ${mayAdjust ? "" : "xl:grid-cols-[minmax(280px,0.8fr)_1.2fr]"}`}>
      {!mayAdjust && <article className="overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg shadow-slate-300/40">
        <div className="flex items-start justify-between"><div><p className="text-sm text-slate-300">Your shift timer</p><p className="mt-4 font-mono text-4xl font-semibold tracking-wider">{timer}</p></div><span className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-slate-200">{isClockedIn ? "On shift" : "Not checked in"}</span></div>
        <p className="mt-3 text-xs text-slate-400">{assignedShift ? `${assignedShift.template} shift · ${assignedShift.start}–${assignedShift.end}` : "Standard shift · 09:00–17:00"}{todayRecord?.breakMinutes ? ` · ${todayRecord.breakMinutes}m break` : ""}</p>
        <div className="mt-6 flex flex-wrap gap-2"><button type="button" disabled={busy || !currentEmployee} onClick={clockAction} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${isClockedIn ? "bg-white/10 text-white hover:bg-white/20" : "bg-indigo-500 text-white hover:bg-indigo-400"}`}>{busy ? "Validating location…" : isClockedIn ? "Check out" : "Check in"}</button>{isClockedIn && <button type="button" onClick={startBreak} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10">{todayRecord.breakStartedAt ? "End break" : "Start break"}</button>}</div>
        {!currentEmployee && <p className="mt-4 text-[11px] text-amber-200">This account is not linked to an employee record, so a personal shift cannot be clocked.</p>}
        {!attendanceSettings.remoteOverride && assignedShift?.template !== "Remote" && <p className="mt-4 text-[11px] text-slate-400">Location access is required and validated against your configured office geofence.</p>}
      </article>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="card border-l-4 border-l-indigo-400 p-4"><p className="text-sm text-slate-500">{mayAdjust ? "Today's records" : "My check-ins today"}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{todayCount}</p><p className="mt-1 text-xs text-slate-400">{mayAdjust ? "Across the organization" : "Personal attendance"}</p></article>
        <article className="card border-l-4 border-l-emerald-400 p-4"><p className="text-sm text-slate-500">{mayAdjust ? "Present today" : "Completed shifts"}</p><p className="mt-2 text-2xl font-semibold text-emerald-600">{mayAdjust ? scopedRecords.filter((record) => dateKey(record.checkIn || record.date) === todayKey && record.status === "PRESENT").length : scopedRecords.filter((record) => record.checkOut).length}</p><p className="mt-1 text-xs text-slate-400">{mayAdjust ? "Status: present" : "With a recorded checkout"}</p></article>
        <article className="card border-l-4 border-l-amber-400 p-4"><p className="text-sm text-slate-500">{mayAdjust ? "Late today" : "Recorded hours"}</p><p className="mt-2 text-2xl font-semibold text-indigo-600">{mayAdjust ? scopedRecords.filter((record) => dateKey(record.checkIn || record.date) === todayKey && record.status === "LATE").length : `${totalHours.toFixed(1)} hrs`}</p><p className="mt-1 text-xs text-slate-400">{mayAdjust ? "Status: late" : "Breaks excluded"}</p></article>
        {mayAdjust && <article className="card border-l-4 border-l-rose-400 p-4"><p className="text-sm text-slate-500">Absent today</p><p className="mt-2 text-2xl font-semibold text-rose-600">{scopedRecords.filter((record) => dateKey(record.checkIn || record.date) === todayKey && record.status === "ABSENT").length}</p><p className="mt-1 text-xs text-slate-400">Status: absent</p></article>}
      </div>
    </section>
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h2 className="font-semibold text-slate-900">{mayAdjust ? "Organization attendance log" : "My attendance history"}</h2><p className="mt-1 text-xs text-slate-500">Check-in and check-out history</p></div><div className="grid w-full gap-2 sm:grid-cols-2 xl:flex xl:w-auto xl:flex-nowrap xl:items-center">
        <select aria-label="Filter attendance by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="xl:!w-36"><option value="ALL">All statuses</option><option value="PRESENT">Present</option><option value="LATE">Late</option><option value="ABSENT">Absent</option><option value="ON_LEAVE">On Leave</option></select>
        {mayAdjust && <><select aria-label="Filter attendance by employee" value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)} className="xl:!w-40"><option value="ALL">All employees</option>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.firstName} {employee.lastName}</option>)}</select><select aria-label="Filter attendance by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} className="xl:!w-40"><option value="ALL">All departments</option>{[...new Set(employees.map((employee) => employee.department))].map((department) => <option key={department}>{department}</option>)}</select></>}
        <label className="relative"><span className="sr-only">From date (dd/mm/yyyy)</span><input aria-label="Attendance from date (dd/mm/yyyy)" type="date" lang="en-GB" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="xl:!w-40" /></label>
        <label className="relative"><span className="sr-only">Through date (dd/mm/yyyy)</span><input aria-label="Attendance through date (dd/mm/yyyy)" type="date" lang="en-GB" value={throughDate} onChange={(event) => setThroughDate(event.target.value)} className="xl:!w-40" /></label>
        {(statusFilter !== "ALL" || employeeFilter !== "ALL" || departmentFilter !== "ALL" || fromDate || throughDate) && <button type="button" onClick={() => { setStatusFilter("ALL"); setEmployeeFilter("ALL"); setDepartmentFilter("ALL"); setFromDate(""); setThroughDate(""); }} className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"><Icon name="close" size={14} />Reset</button>}
      </div></div>
      <div className="overflow-x-auto"><table className="table-modern table-compact min-w-[760px]"><thead><tr><th>Employee</th><th>Date</th><th>Shift</th><th>Check in</th><th>Check out</th><th>Hours</th><th>Status</th>{mayAdjust && <th>Adjust</th>}</tr></thead><tbody>
        {sortedRecords.map((record) => {
          const employee = employees.find((item) => item._id === record.employeeId);
          const liveHours = (now - new Date(record.checkIn).getTime()) / 3600000 - (record.breakMinutes || 0) / 60 - (record.breakStartedAt ? (now - new Date(record.breakStartedAt).getTime()) / 3600000 : 0);
          return <tr key={record._id}>
            <td className="font-medium text-slate-800">{employee && mayAdjust ? <button type="button" onClick={() => setSelectedEmployee(employee)} className="text-left hover:text-indigo-600 hover:underline">{employee.firstName} {employee.lastName}</button> : employee ? `${employee.firstName} ${employee.lastName}` : "Employee"}</td>
            <td className="tabular-nums text-slate-500">{formatDate(record.date)}<HistoricalLabel date={record.date} /></td>
            <td className="text-slate-600">{record.shiftTemplate || employee?.shiftTemplate || "—"}</td>
            <td className="tabular-nums text-slate-600">{formatTime(record.checkIn)}</td>
            <td className="tabular-nums text-slate-600">{formatTime(record.checkOut)}</td>
            <td className="tabular-nums text-slate-600">{record.workingHours == null && record.checkIn && !record.checkOut ? `${Math.max(0, liveHours).toFixed(1)} hrs (live)` : getWorkingHoursDisplay(record)}</td>
            <td><StatusBadge status={record.status} label={record.status === "PRESENT" ? "On Time" : undefined} /></td>
            {mayAdjust && <td>{editingRecordId === record._id ? <div className="flex items-center gap-1">
              <select aria-label={`Adjusted status for ${employee?.firstName || "employee"}`} value={editStatus} onChange={(event) => setEditStatus(event.target.value)} className="!w-28 !px-2 !py-1.5 text-xs"><option value="PRESENT">On Time</option><option value="LATE">Late</option><option value="EARLY_EXIT">Early Exit</option><option value="ABSENT">Absent</option></select>
              <input aria-label={`Adjusted hours for ${employee?.firstName || "employee"}`} type="number" min="0" max="24" step="0.1" value={editHours} onChange={(event) => setEditHours(event.target.value)} className="!w-20 !px-2 !py-1.5 text-xs" />
              <button type="button" onClick={() => saveAdjustment(record)} className="text-xs font-semibold text-indigo-600">Save</button>
            </div> : record.checkOut ? <button type="button" onClick={() => { setEditingRecordId(record._id); setEditStatus(record.status); setEditHours(String(record.workingHours || 0)); }} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-300 dark:hover:bg-slate-800">Adjust</button> : <span className="text-xs text-slate-400">In progress</span>}</td>}
          </tr>;
        })}
        {!filteredRecords.length && <tr><td colSpan={mayAdjust ? 8 : 7} className="py-12 text-center text-slate-500">No attendance records found.</td></tr>}
      </tbody></table></div>
    </section>
    <p className="mt-3 border-l-2 border-slate-200 pl-2.5 text-[11px] text-slate-400">Records are saved in this browser demo. Production attendance requires a secure backend and trusted device policies.</p>
    <EmployeeDrawer employee={selectedEmployee} attendance={records} leaves={leaves} leaveBalances={leaveBalances} onClose={closeEmployeeDrawer} />
  </div>;
};

export default Attendance;
