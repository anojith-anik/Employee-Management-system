import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import EmployeeAvatar from "../components/EmployeeAvatar";
import { canManageHR, useHR } from "../store/HRStore";

const templates = {
  Morning: { start: "08:00", end: "16:00", color: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900" },
  Evening: { start: "16:00", end: "00:00", color: "bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/50 dark:text-violet-200 dark:border-violet-900" },
  Night: { start: "00:00", end: "08:00", color: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700" },
  Remote: { start: "09:00", end: "17:00", color: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-900" },
  "Weekend / Off": { start: "—", end: "—", color: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" },
};

const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const ShiftRoster = () => {
  const { employees, shifts, assignShift } = useHR();
  const [searchParams] = useSearchParams();
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { role: "ADMIN" };
  const role = currentUser.role;
  const currentEmployee = employees.find((employee) => employee.email === currentUser.email);
  const employeeView = role === "EMPLOYEE";
  const canAssign = canManageHR(role) || role === "DEPARTMENT_LEAD";
  const [weekOffset, setWeekOffset] = useState(0);
  const [showForm, setShowForm] = useState(searchParams.get("add") === "1");
  const [department, setDepartment] = useState("ALL");
  const monday = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + weekOffset * 7);
    date.setHours(0, 0, 0, 0);
    return date;
  }, [weekOffset]);
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(day.getDate() + index);
    return day;
  });
  const visibleEmployees = employees.filter((employee) => department === "ALL" || employee.department === department);
  const upcomingPersonalShifts = shifts.filter((shift) => shift.employeeId === currentEmployee?._id && shift.date >= dateKey(new Date()))
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);

  const submitShift = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const assignee = String(form.get("assignee"));
    const template = form.get("template");
    const date = form.get("date");
    if (!templates[template] || !date) {
      toast.error("Choose a shift template and effective date.");
      return;
    }
    const targets = assignee.startsWith("DEPARTMENT:")
      ? employees.filter((employee) => employee.department === assignee.slice("DEPARTMENT:".length))
      : employees.filter((employee) => employee._id === assignee);
    if (!targets.length) {
      toast.error("Choose an employee or department to assign.");
      return;
    }
    targets.forEach((employee) => assignShift({ id: `shift-${Date.now()}-${employee._id}`, employeeId: employee._id, employeeName: `${employee.firstName} ${employee.lastName}`, department: employee.department, date, template, ...templates[template] }));
    setShowForm(false);
    event.currentTarget.reset();
    toast.success(`${template} shift assigned to ${targets.length === 1 ? targets[0].firstName : targets.length + " employees"}.`);
  };

  return <div className="animate-fade-in">
    <PageHeader title="Shift roster" subtitle={employeeView ? "Review your upcoming shifts and the team roster." : "Plan weekly coverage and assign shift templates by employee."} className="!mb-4" action={canAssign ? <button type="button" className="btn-primary !rounded-xl !px-4 !py-2" onClick={() => setShowForm((value) => !value)}>{showForm ? "Cancel" : "Assign shift"}</button> : null} />
    {employeeView && <section className="card mb-4 p-4"><div><h2 className="font-semibold text-slate-900">My upcoming shifts</h2><p className="mt-1 text-xs text-slate-500">Your scheduled shifts and days off</p></div><div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{upcomingPersonalShifts.map((shift) => <article key={shift.id} className={`rounded-xl border p-3 ${templates[shift.template]?.color || "border-slate-200 bg-slate-50 text-slate-700"}`}><p className="text-xs font-semibold">{new Date(`${shift.date}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</p><p className="mt-2 text-sm font-semibold">{shift.template}</p><p className="mt-1 text-xs">{shift.start}–{shift.end}</p></article>)}{!upcomingPersonalShifts.length && <p className="text-sm text-slate-500">No upcoming shifts are assigned.</p>}</div></section>}
    {showForm && canAssign && <form onSubmit={submitShift} className="card mb-4 grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4">
      <label className="text-sm font-medium text-slate-700">Assign to<select name="assignee" className="mt-2" required><optgroup label="Employees">{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.firstName} {employee.lastName}</option>)}</optgroup><optgroup label="Departments">{[...new Set(employees.map((employee) => employee.department))].map((item) => <option key={item} value={`DEPARTMENT:${item}`}>{item} · entire department</option>)}</optgroup></select></label>
      <label className="text-sm font-medium text-slate-700">Shift template<select name="template" className="mt-2">{Object.keys(templates).map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Effective date<input name="date" type="date" required className="mt-2" defaultValue={dateKey(new Date())} /></label>
      <div className="flex items-end"><button className="btn-primary w-full !rounded-xl">Save assignment</button></div>
    </form>}
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5"><button type="button" onClick={() => setWeekOffset((value) => value - 1)} className="btn-secondary !rounded-lg !px-3 !py-2" aria-label="Previous week">←</button><button type="button" onClick={() => setWeekOffset(0)} className="btn-secondary !rounded-lg !px-3 !py-2">This week</button><button type="button" onClick={() => setWeekOffset((value) => value + 1)} className="btn-secondary !rounded-lg !px-3 !py-2" aria-label="Next week">→</button><span className="ml-1 text-sm font-medium text-slate-700">{monday.toLocaleDateString("en-US", { month: "long", day: "numeric" })} – {week[6].toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span></div>
      <select aria-label="Filter shift planner by department" className="!w-auto min-w-48 !py-2" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="ALL">All departments</option>{[...new Set(employees.map((employee) => employee.department))].map((item) => <option key={item}>{item}</option>)}</select>
    </div>
    <section className="card overflow-hidden">
      <div className="overflow-x-auto"><div className="min-w-[900px]">
        <div className="grid grid-cols-[190px_repeat(7,minmax(90px,1fr))] border-b border-slate-100 bg-slate-50/70"><div className="p-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Team member</div>{week.map((date) => <div key={dateKey(date)} className="border-l border-slate-100 p-3 text-center"><p className="text-[11px] text-slate-400">{date.toLocaleDateString("en-US", { weekday: "short" })}</p><p className={`mt-1 text-sm font-semibold ${dateKey(date) === dateKey(new Date()) ? "text-indigo-600" : "text-slate-700"}`}>{date.getDate()}</p></div>)}</div>
        {visibleEmployees.map((employee) => <div key={employee._id} className={`grid grid-cols-[190px_repeat(7,minmax(90px,1fr))] border-b border-slate-100 last:border-0 ${employee._id === currentEmployee?._id ? "bg-indigo-50/60 dark:bg-indigo-950/30" : ""}`}><div className="flex items-center gap-3 p-3"><EmployeeAvatar employee={employee} className="size-9 text-xs" /><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{employee.firstName} {employee.lastName}{employee._id === currentEmployee?._id && <span className="ml-1 text-[10px] font-semibold text-indigo-600">You</span>}</p><p className="mt-1 truncate text-[11px] text-slate-400">{employee.department}</p></div></div>{week.map((date) => {
          const shift = shifts.find((item) => item.employeeId === employee._id && item.date === dateKey(date));
          return <div key={dateKey(date)} className="border-l border-slate-100 p-2">{shift ? <div className={`rounded-lg border px-2 py-2 text-center ${templates[shift.template]?.color || "bg-slate-50 text-slate-700 border-slate-200"}`}><p className="text-[11px] font-semibold">{shift.template}</p><p className="mt-1 text-[10px]">{shift.start}–{shift.end}</p></div> : canAssign ? <button type="button" onClick={() => { setShowForm(true); }} className="grid min-h-12 w-full place-items-center rounded-lg border border-dashed border-slate-200 text-slate-400 transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:border-slate-700 dark:hover:bg-indigo-950/40" aria-label={`Assign shift to ${employee.firstName} on ${dateKey(date)}`}>+</button> : <div className="min-h-12" />}</div>;
        })}</div>)}
      </div></div>
    </section>
    <section aria-label="Shift templates" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Object.entries(templates).map(([name, shift]) => <article key={name} className={`rounded-xl border p-3 ${shift.color}`}><p className="text-sm font-semibold">{name}</p><p className="mt-1 text-xs">{shift.start}–{shift.end}</p></article>)}</section>
  </div>;
};

export default ShiftRoster;
