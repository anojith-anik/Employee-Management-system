import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import EmployeeAvatar from "../components/EmployeeAvatar";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { formatDate } from "../utils/formatters";
import { useHR } from "../store/HRStore";

const todayKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const formatDueDate = (date) => formatDate(`${date}T12:00:00`);

const getStatus = (checklist) => {
  if (!checklist) return "NOT_STARTED";
  return checklist.tasks.every((task) => task.completed) ? "COMPLETED" : "IN_PROGRESS";
};

const Onboarding = () => {
  const { employees, onboarding = {}, startOnboarding, updateOnboardingTask } = useHR();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const activeEmployees = useMemo(() => employees
    .filter((employee) => employee.employmentStatus === "ACTIVE" || onboarding[employee._id])
    .map((employee) => ({ employee, checklist: onboarding[employee._id] || null }))
    .sort((a, b) => {
      if (!a.checklist && b.checklist) return 1;
      if (a.checklist && !b.checklist) return -1;
      return new Date(b.checklist?.startedAt || b.employee.joinDate || 0) - new Date(a.checklist?.startedAt || a.employee.joinDate || 0);
    }), [employees, onboarding]);
  const taskStats = useMemo(() => {
    const allTasks = activeEmployees.flatMap(({ checklist }) => checklist?.tasks || []);
    const completedTasks = allTasks.filter((task) => task.completed).length;
    return {
      active: activeEmployees.filter(({ employee }) => employee.employmentStatus === "ACTIVE").length,
      inProgress: activeEmployees.filter(({ checklist }) => getStatus(checklist) === "IN_PROGRESS").length,
      completed: activeEmployees.filter(({ checklist }) => getStatus(checklist) === "COMPLETED").length,
      overdue: allTasks.filter((task) => !task.completed && task.dueDate < todayKey()).length,
      completion: allTasks.length ? Math.round((completedTasks / allTasks.length) * 100) : 0,
    };
  }, [activeEmployees]);
  const departments = useMemo(() => [...new Set(activeEmployees.map(({ employee }) => employee.department).filter(Boolean))].sort(), [activeEmployees]);
  const filteredEmployees = activeEmployees.filter(({ employee, checklist }) => {
    const name = `${employee.firstName} ${employee.lastName} ${employee.position || ""} ${employee.email}`.toLowerCase();
    const status = getStatus(checklist);
    return name.includes(query.trim().toLowerCase())
      && (department === "ALL" || employee.department === department)
      && (statusFilter === "ALL" || status === statusFilter);
  });
  const selectedRecord = activeEmployees.find(({ employee }) => employee._id === selectedEmployeeId);

  const beginChecklist = (employee) => {
    try {
      startOnboarding(employee);
      toast.success(`Onboarding started for ${employee.firstName}.`);
    } catch (error) {
      toast.error(error.message || "Unable to start onboarding.");
    }
  };

  const toggleTask = (employee, task) => {
    try {
      updateOnboardingTask(employee._id, task.id, !task.completed);
    } catch (error) {
      toast.error(error.message || "Unable to update this task.");
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="New hire onboarding"
        subtitle="Give every new teammate a thoughtful, consistent start."
        className="!mb-4"
        action={<Link to="/employees?registrations=1" className="btn-primary inline-flex items-center gap-2 !rounded-xl !px-4 !py-2"><Icon name="users" size={16} /> Review registrations</Link>}
      />

      <section className="relative mb-4 overflow-hidden rounded-3xl bg-linear-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-950/10 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full border-[36px] border-white/5" />
        <div className="pointer-events-none absolute -bottom-28 right-40 size-64 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="relative grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-50 ring-1 ring-white/15">
              <Icon name="sparkles" size={14} /> A great first week starts here
            </span>
            <h2 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">Make every first day feel like a warm welcome.</h2>
            <p className="mt-2 max-w-xl text-sm leading-5 text-indigo-100">Keep paperwork, access, introductions, and check-ins moving with one shared checklist for each new hire.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-indigo-100">Overall progress</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{taskStats.completion}<span className="text-lg text-indigo-200">%</span></p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white transition-all" style={{ width: `${taskStats.completion}%` }} /></div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-indigo-100">Follow-ups needed</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{taskStats.overdue}</p>
              <p className="mt-2 text-xs text-indigo-100">{taskStats.overdue ? "Tasks past their due date" : "You're all caught up"}</p>
            </div>
            <div className="col-span-2 flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-950/10 p-3">
              <div><p className="text-xs font-medium text-indigo-100">Your active team</p><p className="mt-1 text-xl font-semibold">{taskStats.active} <span className="text-sm font-normal text-indigo-100">employee{taskStats.active === 1 ? "" : "s"}</span></p></div>
              <div className="flex -space-x-2">
                {activeEmployees.slice(0, 4).map(({ employee }) => <EmployeeAvatar key={employee._id} employee={employee} className="size-9 border-2 border-indigo-500 text-xs" />)}
                {activeEmployees.length > 4 && <span className="grid size-9 place-items-center rounded-full border-2 border-indigo-500 bg-indigo-400 text-[11px] font-semibold">+{activeEmployees.length - 4}</span>}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Onboarding summary" className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Active employees", value: taskStats.active, icon: "users", color: "bg-sky-50 text-sky-700", detail: "Eligible for onboarding" },
          { label: "In progress", value: taskStats.inProgress, icon: "clock", color: "bg-indigo-50 text-indigo-700", detail: "Checklists underway" },
          { label: "Completed", value: taskStats.completed, icon: "checklist", color: "bg-emerald-50 text-emerald-700", detail: "Successful first weeks" },
          { label: "Overdue tasks", value: taskStats.overdue, icon: "calendar", color: taskStats.overdue ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600", detail: "Need a follow-up" },
        ].map((stat) => <article key={stat.label} className="card flex items-center gap-3 p-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${stat.color}`}><Icon name={stat.icon} size={19} /></span>
          <div className="min-w-0"><p className="text-xs font-medium text-slate-500">{stat.label}</p><p className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900">{stat.value}</p><p className="mt-0.5 truncate text-xs text-slate-400">{stat.detail}</p></div>
        </article>)}
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="shrink-0">
            <h2 className="font-semibold text-slate-900">Team onboarding</h2>
            <p className="mt-1 text-xs text-slate-500">{filteredEmployees.length} teammate{filteredEmployees.length === 1 ? "" : "s"} shown</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative w-full sm:w-56">
              <span className="sr-only">Search employees</span>
              <Icon name="search" size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a teammate..." className="!pl-9" />
            </label>
            <label className="w-full sm:w-44"><span className="sr-only">Filter by department</span>
              <select value={department} onChange={(event) => setDepartment(event.target.value)}>
                <option value="ALL">All departments</option>
                {departments.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Filter onboarding by status">
              {[
                ["ALL", "Everyone"],
                ["IN_PROGRESS", "In progress"],
                ["NOT_STARTED", "Not started"],
                ["COMPLETED", "Completed"],
              ].map(([value, label]) => <button key={value} type="button" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${statusFilter === value ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-indigo-200" : "text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white"}`}>{label}</button>)}
            </div>
            {(query || department !== "ALL" || statusFilter !== "ALL") && <button type="button" onClick={() => { setQuery(""); setDepartment("ALL"); setStatusFilter("ALL"); }} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"><Icon name="close" size={13} />Reset</button>}
          </div>
        </div>
        {filteredEmployees.length ? <div className="grid gap-4 p-4 sm:p-5 xl:grid-cols-2">
          {filteredEmployees.map(({ employee, checklist }) => {
            const status = getStatus(checklist);
            const total = checklist?.tasks.length || 0;
            const complete = checklist?.tasks.filter((task) => task.completed).length || 0;
            const progress = total ? Math.round((complete / total) * 100) : 0;
            const nextTask = checklist?.tasks.find((task) => !task.completed);
            const overdueCount = checklist?.tasks.filter((task) => !task.completed && task.dueDate < todayKey()).length || 0;
            return <article key={employee._id} className="group rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-indigo-200 hover:shadow-md">
              <div className="flex items-start gap-3">
                <EmployeeAvatar employee={employee} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{employee.firstName} {employee.lastName}</h3>
                    <StatusBadge status={status} label={status.replaceAll("_", " ")} />
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">{employee.position || "Team member"} <span className="text-slate-300">·</span> {employee.department || "Unassigned"}</p>
                </div>
                <span className="hidden text-right text-[11px] text-slate-400 sm:block">{checklist ? `Started ${formatDate(checklist.startedAt)}` : `Joined ${formatDate(employee.joinDate)}`}</span>
              </div>
              {checklist ? <>
                <div className="mt-5 flex items-center justify-between text-xs"><span className="font-medium text-slate-600">Checklist progress</span><span className="font-semibold tabular-nums text-slate-800">{complete}/{total} complete</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all ${status === "COMPLETED" ? "bg-emerald-500" : "bg-indigo-500"}`} style={{ width: `${progress}%` }} /></div>
                <div className="mt-4 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{nextTask ? "Next up" : "All done"}</p>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-700">{nextTask ? nextTask.title : "Onboarding complete"}</p>
                  </div>
                  {nextTask && <span className={`shrink-0 text-[11px] font-medium ${nextTask.dueDate < todayKey() ? "text-rose-600" : "text-slate-500"}`}>{overdueCount ? `${overdueCount} overdue` : `Due ${formatDueDate(nextTask.dueDate)}`}</span>}
                </div>
                <button type="button" onClick={() => setSelectedEmployeeId(employee._id)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">
                  {status === "COMPLETED" ? "View checklist" : "Continue checklist"} <Icon name="arrow" size={15} />
                </button>
              </> : <div className="mt-5 flex flex-col gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-medium text-slate-800">Ready for a great first week?</p><p className="mt-1 text-xs text-slate-500">Start a guided checklist for this teammate.</p></div>
                <button type="button" onClick={() => beginChecklist(employee)} className="btn-secondary !rounded-xl !px-3 !py-2 !text-xs !font-semibold !text-indigo-700">Start onboarding</button>
              </div>}
            </article>;
          })}
        </div> : <div className="px-6 py-16 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Icon name="checklist" size={25} /></span>
          <h3 className="mt-4 font-semibold text-slate-900">No teammates found</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">Try another search or filter, or review pending registrations.</p>
          <Link to="/employees?registrations=1" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-900">Review registrations <Icon name="arrow" size={15} /></Link>
        </div>}
      </section>

      {selectedRecord && <div className="fixed inset-0 z-[70] flex justify-end bg-slate-950/40 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedEmployeeId(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="checklist-title" className="animate-slide-in-right flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl">
          <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 px-5 py-5 backdrop-blur sm:px-7">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <EmployeeAvatar employee={selectedRecord.employee} className="size-12" />
                <div><p className="text-xs font-medium text-indigo-600">ONBOARDING CHECKLIST</p><h2 id="checklist-title" className="mt-0.5 text-lg font-semibold text-slate-900">{selectedRecord.employee.firstName} {selectedRecord.employee.lastName}</h2><p className="text-xs text-slate-500">{selectedRecord.employee.position || "Team member"} · {selectedRecord.employee.department}</p></div>
              </div>
              <button type="button" onClick={() => setSelectedEmployeeId(null)} aria-label="Close checklist" className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"><Icon name="close" size={18} /></button>
            </div>
            <div className="mt-5 flex items-center justify-between text-xs"><span className="font-medium text-slate-600">Your progress</span><span className="font-semibold text-slate-900">{selectedRecord.checklist.tasks.filter((task) => task.completed).length} of {selectedRecord.checklist.tasks.length} steps complete</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${Math.round((selectedRecord.checklist.tasks.filter((task) => task.completed).length / selectedRecord.checklist.tasks.length) * 100)}%` }} /></div>
          </div>
          <div className="flex-1 px-5 py-5 sm:px-7">
            <p className="mb-4 text-sm leading-6 text-slate-500">A few thoughtful steps can make a big difference. Check off each item as your team completes it.</p>
            <ol className="space-y-3">
              {selectedRecord.checklist.tasks.map((task, index) => {
                const overdue = !task.completed && task.dueDate < todayKey();
                return <li key={task.id}>
                  <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${task.completed ? "border-emerald-100 bg-emerald-50/40" : "border-slate-200 hover:border-indigo-200 hover:bg-indigo-50/30"}`}>
                    <input type="checkbox" checked={task.completed} onChange={() => toggleTask(selectedRecord.employee, task)} className="mt-0.5 size-4 shrink-0 accent-indigo-600" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`text-sm font-semibold ${task.completed ? "text-emerald-800 line-through decoration-emerald-300" : "text-slate-800"}`}><span className="mr-2 text-xs font-medium text-slate-400">{String(index + 1).padStart(2, "0")}</span>{task.title}</span>
                        <span className={`text-[11px] font-medium ${task.completed ? "text-emerald-700" : overdue ? "text-rose-600" : "text-slate-500"}`}>{task.completed ? "Done" : `${overdue ? "Overdue · " : "Due "}${formatDueDate(task.dueDate)}`}</span>
                      </span>
                      <span className="mt-1.5 block text-xs leading-5 text-slate-500">{task.description}</span>
                      <span className="mt-2 inline-flex items-center rounded-full bg-white px-2 py-1 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">Owner · {task.owner}</span>
                    </span>
                  </label>
                </li>;
              })}
            </ol>
          </div>
          <div className="sticky bottom-0 border-t border-slate-100 bg-white px-5 py-4 sm:px-7">
            <p className="text-xs text-slate-400">Started {formatDate(selectedRecord.checklist.startedAt)} · Changes are saved automatically.</p>
          </div>
        </section>
      </div>}
    </div>
  );
};

export default Onboarding;
