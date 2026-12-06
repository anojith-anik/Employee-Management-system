import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import EmployeeDrawer from "../components/EmployeeDrawer";
import EmployeeAvatar from "../components/EmployeeAvatar";
import HistoricalLabel from "../components/HistoricalLabel";
import Icon from "../components/Icon";
import { DEPARTMENTS } from "../assets/assets";
import { formatCurrency, formatDate } from "../utils/formatters";
import { canManageHR, useHR } from "../store/HRStore";

const Employees = () => {
  const { employees: employeeData, setEmployees, startOnboarding, audit, attendance, leaves, leaveBalances } = useHR();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [showAddForm, setShowAddForm] = useState(searchParams.get("add") === "1");
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { role: "ADMIN" };
  const isAdmin = canManageHR(currentUser.role);
  const [editingSalary, setEditingSalary] = useState("");
  const [salaryValue, setSalaryValue] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const employees = useMemo(() => employeeData.filter((employee) => {
    const searchText = `${employee.firstName} ${employee.lastName} ${employee.email} ${employee.department} ${employee.position}`.toLowerCase();
    return searchText.includes(query.toLowerCase())
      && (statusFilter === "ALL" || employee.employmentStatus === statusFilter)
      && (departmentFilter === "ALL" || employee.department === departmentFilter);
  }), [departmentFilter, employeeData, query, statusFilter]);
  const filtersActive = Boolean(query.trim()) || statusFilter !== "ALL" || departmentFilter !== "ALL";
  const resetFilters = () => {
    setQuery("");
    setStatusFilter("ALL");
    setDepartmentFilter("ALL");
    setSearchParams({});
  };

  const addEmployee = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email")).trim().toLowerCase();

    if (employeeData.some((employee) => employee.email.toLowerCase() === email)) {
      toast.error("An employee with this email already exists.");
      return;
    }

    const now = new Date();
    const newEmployee = {
      _id: `local-${now.getTime()}`,
      firstName: String(formData.get("firstName")).trim(),
      lastName: String(formData.get("lastName")).trim(),
      email,
      department: formData.get("department"),
      position: String(formData.get("position")).trim(),
      shiftTemplate: String(formData.get("shiftTemplate")),
      basicSalary: Number(formData.get("basicSalary")),
      employmentStatus: "ACTIVE",
      joinDate: String(formData.get("joinDate")) || now.toISOString(),
    };

    const updatedEmployees = [newEmployee, ...employeeData];
    setEmployees(updatedEmployees);
    startOnboarding(newEmployee);
    audit("Employee added", `${newEmployee.firstName} ${newEmployee.lastName}`, "—", newEmployee.email);
    setQuery("");
    setStatusFilter("ALL");
    setShowAddForm(false);
    setSearchParams({});
    toast.success("Employee added for this session.");
  };

  const saveSalary = (employee) => {
    const nextSalary = Number(salaryValue);
    if (!Number.isFinite(nextSalary) || nextSalary < 0) {
      toast.error("Enter a valid non-negative salary.");
      return;
    }
    setEmployees(employeeData.map((item) => item._id === employee._id ? { ...item, basicSalary: nextSalary } : item));
    audit("Salary edited", `${employee.firstName} ${employee.lastName}`, formatCurrency(employee.basicSalary), formatCurrency(nextSalary));
    setEditingSalary("");
    toast.success("Salary updated and logged.");
  };
  const saveEmployeeDetails = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const updated = {
      ...editingEmployee,
      firstName: String(formData.get("firstName")).trim(),
      lastName: String(formData.get("lastName")).trim(),
      email: String(formData.get("email")).trim().toLowerCase(),
      phone: String(formData.get("phone")).trim(),
      position: String(formData.get("position")).trim(),
      department: String(formData.get("department")),
      shiftTemplate: String(formData.get("shiftTemplate")),
      joinDate: String(formData.get("joinDate")),
    };
    if (employeeData.some((employee) => employee._id !== editingEmployee._id && employee.email.toLowerCase() === updated.email)) {
      toast.error("An employee with this email already exists.");
      return;
    }
    setEmployees(employeeData.map((employee) => employee._id === editingEmployee._id ? updated : employee));
    audit("Employee updated", `${updated.firstName} ${updated.lastName}`, editingEmployee.email, updated.email);
    setEditingEmployee(null);
    toast.success("Employee details updated.");
  };
  const toggleEmployeeStatus = (employee) => {
    const employmentStatus = employee.employmentStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setEmployees(employeeData.map((item) => item._id === employee._id ? { ...item, employmentStatus } : item));
    audit("Employee status changed", `${employee.firstName} ${employee.lastName}`, employee.employmentStatus, employmentStatus);
  };
  const removeEmployee = (employee) => {
    if (!window.confirm(`Remove ${employee.firstName} ${employee.lastName} from the directory? Historical attendance and payroll records are retained.`)) return;
    setEmployees(employeeData.filter((item) => item._id !== employee._id));
    audit("Employee removed", `${employee.firstName} ${employee.lastName}`, employee.email, "Removed from directory");
    toast.success("Employee removed from the directory.");
  };
  const closeEmployeeDrawer = useCallback(() => setSelectedEmployee(null), []);

  const exportCsv = () => {
    const rows = [
      ["Name", "Email", "Department", "Position", "Status", "Basic salary"],
      ...employees.map((employee) => [
        `${employee.firstName} ${employee.lastName}`,
        employee.email,
        employee.department,
        employee.position,
        employee.employmentStatus,
        ...(isAdmin ? [employee.basicSalary] : []),
      ]),
    ];
    if (!isAdmin) rows[0] = rows[0].slice(0, -1);
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "employees.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Employees"
        subtitle={isAdmin ? "Manage the organization directory and employee records." : "Browse your teammates and work contact information."}
        className="!mb-4"
        action={
          <div className="flex flex-wrap gap-2">
            {isAdmin && <button type="button" onClick={() => { setShowAddForm((open) => !open); setSearchParams({}); }} className="btn-primary">{showAddForm ? "Cancel" : "Add employee"}</button>}
            {isAdmin && <button type="button" onClick={exportCsv} className="btn-secondary">Export CSV</button>}
          </div>
        }
      />

      {!isAdmin && <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white/70 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400">
        <Icon name="info" size={14} />
        <span>This team directory is read-only. Contact HR to update employee records.</span>
      </div>}

      {showAddForm && isAdmin && (
        <form onSubmit={addEmployee} className="card mb-6 space-y-4 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">Add an employee</h2>
            <p className="mt-1 text-sm text-slate-500">Enter the employee details to add them to this session's directory.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">First name
              <input name="firstName" required className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Last name
              <input name="lastName" required className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Email
              <input name="email" type="email" required className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Department
              <select name="department" required className="mt-2">
                {DEPARTMENTS.map((department) => <option key={department} value={department}>{department}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Position
              <input name="position" required className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Shift
              <select name="shiftTemplate" className="mt-2"><option>Morning</option><option>Evening</option><option>Night</option><option>Remote</option><option>Weekend / Off</option></select>
            </label>
            <label className="text-sm font-medium text-slate-700">Hire date
              <input name="joinDate" type="date" className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Basic salary
              <input name="basicSalary" type="number" min="0" step="0.01" required className="mt-2" />
            </label>
          </div>
          <button type="submit" className="btn-primary">Save employee</button>
        </form>
      )}

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { label: "All employees", value: employeeData.length, icon: "users", tone: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300" },
          { label: "Active", value: employeeData.filter((employee) => employee.employmentStatus === "ACTIVE").length, icon: "checklist", tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300" },
          { label: "Departments represented", value: new Set(employeeData.map((employee) => employee.department)).size, icon: "dashboard", tone: "bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300" },
        ].map((stat) => <article key={stat.label} className="card flex items-center gap-3 p-3.5">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${stat.tone}`}><Icon name={stat.icon} size={19} /></span>
          <div className="min-w-0"><p className="truncate text-xs font-medium text-slate-500">{stat.label}</p><p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">{stat.value}</p></div>
        </article>)}
      </div>

      <section className="card overflow-hidden">
        <div className="space-y-4 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">Team directory</h2>
            <p className="mt-1 text-xs text-slate-500">{employees.length} employee{employees.length === 1 ? "" : "s"} shown</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_170px_190px_auto]">
            <label className="relative">
              <span className="sr-only">Search employees</span>
              <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input aria-label="Search employees" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, role, or email" className="!pl-9" />
            </label>
            <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <select aria-label="Filter by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
              <option value="ALL">All departments</option>
              {[...new Set(employeeData.map((employee) => employee.department))].map((department) => <option key={department}>{department}</option>)}
            </select>
            {filtersActive && <button type="button" onClick={resetFilters} className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50">
              <Icon name="close" size={13} /> Reset
            </button>}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="table-modern table-compact min-w-[720px]">
            <thead><tr><th>Employee</th><th>Department</th><th>Shift</th><th>Contact</th><th>Status</th>{isAdmin && <><th>Joined</th><th>Salary</th><th>Actions</th></>}</tr></thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee._id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <EmployeeAvatar employee={employee} />
                      <div className="min-w-0">
                        <button type="button" className="block truncate text-left font-semibold text-slate-800 hover:text-indigo-600 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-100" onClick={() => setSelectedEmployee(employee)}>{employee.firstName} {employee.lastName}</button>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">{employee.position || employee.user?.role || employee.userId?.role || "Employee"}</span>
                      </div>
                    </div>
                  </td>
                  <td className="text-slate-600 dark:text-slate-300">{employee.department || "—"}</td>
                  <td className="text-slate-600 dark:text-slate-300">{employee.shiftTemplate || employee.shift || "—"}</td>
                  <td>
                    <a className="block truncate text-xs font-medium text-slate-700 hover:text-indigo-600 dark:text-slate-300" href={`mailto:${employee.email}`}>{employee.email}</a>
                    {employee.phone && <a className="mt-1 block text-xs text-slate-500 hover:text-indigo-600 dark:text-slate-400" href={`tel:${employee.phone}`}>{employee.phone}</a>}
                  </td>
                  <td><StatusBadge status={employee.employmentStatus} /></td>
                  {isAdmin && <><td className="text-slate-500">{formatDate(employee.joinDate)}<HistoricalLabel date={employee.joinDate} /></td><td className="font-medium text-slate-700">{editingSalary === employee._id ? <div className="flex items-center gap-1"><input aria-label={`Salary for ${employee.firstName} ${employee.lastName}`} type="number" min="0" step="0.01" value={salaryValue} onChange={(event) => setSalaryValue(event.target.value)} className="!w-28 !py-1.5" /><button type="button" onClick={() => saveSalary(employee)} className="text-xs font-semibold text-indigo-600">Save</button></div> : <div className="flex items-center gap-2"><span className="tabular-nums">{formatCurrency(employee.basicSalary)}</span><button type="button" onClick={() => { setEditingSalary(employee._id); setSalaryValue(String(employee.basicSalary || 0)); }} className="rounded px-1.5 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50">Pay</button></div>}</td>
                  <td><div className="flex flex-wrap items-center gap-1"><button type="button" onClick={() => setEditingEmployee(employee)} className="rounded px-1.5 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50">Edit</button><button type="button" onClick={() => toggleEmployeeStatus(employee)} className="rounded px-1.5 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50">{employee.employmentStatus === "ACTIVE" ? "Deactivate" : "Activate"}</button><button type="button" onClick={() => removeEmployee(employee)} className="rounded px-1.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50">Remove</button></div></td></>}
                </tr>
              ))}
              {!employees.length && <tr><td colSpan={isAdmin ? 8 : 5} className="py-12 text-center text-slate-500">No employees match your search.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <EmployeeDrawer employee={selectedEmployee} attendance={attendance} leaves={leaves} leaveBalances={leaveBalances} onClose={closeEmployeeDrawer} />
      {editingEmployee && <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/40 p-4" role="presentation">
        <form onSubmit={saveEmployeeDetails} className="card relative max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="edit-employee-title">
          <div className="flex items-center justify-between"><div><h2 id="edit-employee-title" className="font-semibold text-slate-900">Edit employee</h2><p className="mt-1 text-xs text-slate-500">Update profile and work assignment details.</p></div><button type="button" onClick={() => setEditingEmployee(null)} className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100">Close</button></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["firstName", "First name", editingEmployee.firstName],
              ["lastName", "Last name", editingEmployee.lastName],
              ["email", "Email", editingEmployee.email],
              ["phone", "Phone", editingEmployee.phone || ""],
              ["position", "Role / position", editingEmployee.position || ""],
            ].map(([name, label, value]) => <label key={name} className="text-sm font-medium text-slate-700">{label}<input name={name} type={name === "email" ? "email" : "text"} required={name !== "phone"} defaultValue={value} className="mt-2" /></label>)}
            <label className="text-sm font-medium text-slate-700">Department<select name="department" defaultValue={editingEmployee.department} className="mt-2">{[...new Set([...DEPARTMENTS, editingEmployee.department])].map((department) => <option key={department}>{department}</option>)}</select></label>
            <label className="text-sm font-medium text-slate-700">Shift<select name="shiftTemplate" defaultValue={editingEmployee.shiftTemplate || "Morning"} className="mt-2">{["Morning", "Evening", "Night", "Remote", "Weekend / Off"].map((shift) => <option key={shift}>{shift}</option>)}</select></label>
            <label className="text-sm font-medium text-slate-700">Hire date<input name="joinDate" type="date" defaultValue={editingEmployee.joinDate?.slice(0, 10)} className="mt-2" /></label>
          </div>
          <button type="submit" className="btn-primary">Save changes</button>
        </form>
      </div>}
    </div>
  );
};

export default Employees;
