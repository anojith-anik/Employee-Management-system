import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import { apiRequest } from "../utils/api";

const Employees = () => {
  const { employees: employeeData, setEmployees, startOnboarding, audit, attendance, leaves, leaveBalances, authToken } = useHR();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [showRegistrations, setShowRegistrations] = useState(searchParams.get("registrations") === "1");
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const [employeeAccountRoles, setEmployeeAccountRoles] = useState({});
  const [accountRolesLoaded, setAccountRolesLoaded] = useState(false);
  const [accountRolesLoadFailed, setAccountRolesLoadFailed] = useState(false);
  const [showAdminPromotion, setShowAdminPromotion] = useState(false);
  const [registrationsLoaded, setRegistrationsLoaded] = useState(false);
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { role: "ADMIN" };
  const isAdmin = canManageHR(currentUser.role);
  const isSystemAdmin = currentUser.role === "ADMIN";
  const [editingSalary, setEditingSalary] = useState("");
  const [salaryValue, setSalaryValue] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);

  useEffect(() => {
    if (!isAdmin || !authToken) return undefined;
    let active = true;
    apiRequest("/api/employees/registrations", { token: authToken })
      .then(({ registrations }) => {
        if (active) setPendingRegistrations(registrations);
      })
      .catch((error) => {
        if (active) toast.error(`Could not load registrations: ${error.message}`);
      })
      .finally(() => {
        if (active) setRegistrationsLoaded(true);
      });
    return () => { active = false; };
  }, [authToken, isAdmin]);

  useEffect(() => {
    if (!isSystemAdmin || !authToken) return undefined;
    let active = true;
    apiRequest("/api/employees/account-roles", { token: authToken })
      .then(({ accountRoles }) => {
        if (active) {
          setEmployeeAccountRoles(accountRoles);
          setAccountRolesLoaded(true);
        }
      })
      .catch((error) => {
        if (active) {
          setAccountRolesLoadFailed(true);
          toast.error(`Could not load employee account roles: ${error.message}`);
        }
      });
    return () => { active = false; };
  }, [authToken, isSystemAdmin]);

  const isLoadingRegistrations = isAdmin && !registrationsLoaded;

  const employees = useMemo(() => employeeData.filter((employee) => {
    const searchText = `${employee.firstName} ${employee.lastName} ${employee.email} ${employee.department} ${employee.position}`.toLowerCase();
    return searchText.includes(query.toLowerCase())
      && (statusFilter === "ALL" || employee.employmentStatus === statusFilter)
      && (departmentFilter === "ALL" || employee.department === departmentFilter);
  }), [departmentFilter, employeeData, query, statusFilter]);
  const canPromoteEmployee = (employee) => employee.employmentStatus === "ACTIVE"
    && employeeAccountRoles[employee._id]?.role === "EMPLOYEE"
    && employeeAccountRoles[employee._id]?.active
    && employeeAccountRoles[employee._id]?.approvalStatus === "APPROVED";
  const filtersActive = Boolean(query.trim()) || statusFilter !== "ALL" || departmentFilter !== "ALL";
  const resetFilters = () => {
    setQuery("");
    setStatusFilter("ALL");
    setDepartmentFilter("ALL");
    setSearchParams({});
  };

  const reviewRegistration = async (registration, decision) => {
    if (decision === "reject"
      && !window.confirm(`Reject the registration for ${registration.firstName} ${registration.lastName}?`)) return;
    try {
      const result = await apiRequest(
        `/api/employees/registrations/${encodeURIComponent(registration._id)}/${decision}`,
        { token: authToken, method: "PATCH" },
      );
      setPendingRegistrations((current) => current.filter((item) => item._id !== registration._id));
      if (decision === "approve") {
        const employee = result.employee;
        setEmployees([...employeeData.filter((item) => item._id !== employee._id), employee]);
        setEmployeeAccountRoles((current) => ({
          ...current,
          [employee._id]: { role: "EMPLOYEE", approvalStatus: "APPROVED", active: true },
        }));
        startOnboarding(employee);
        audit("Employee registration approved", `${employee.firstName} ${employee.lastName}`, "Pending", "Active");
        toast.success("Registration approved. The employee can now sign in.");
      } else {
        audit("Employee registration rejected", `${registration.firstName} ${registration.lastName}`, "Pending", "Rejected");
        toast.success("Registration rejected.");
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const makeEmployeeAdmin = async (employee) => {
    if (!window.confirm(`Make ${employee.firstName} ${employee.lastName} an Admin? This gives the account access to all HR management features.`)) return false;
    try {
      const { accountRole } = await apiRequest(`/api/employees/${encodeURIComponent(employee._id)}/make-admin`, {
        token: authToken,
        method: "PATCH",
      });
      setEmployeeAccountRoles((current) => ({ ...current, [employee._id]: accountRole }));
      audit("Employee account promoted to Admin", `${employee.firstName} ${employee.lastName}`, "Employee", "Admin");
      toast.success("Account promoted. The employee must sign out and use the Admin portal to sign in again.");
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    }
  };

  const saveSalary = async (employee) => {
    const nextSalary = Number(salaryValue);
    if (!Number.isFinite(nextSalary) || nextSalary < 0) {
      toast.error("Enter a valid non-negative salary.");
      return;
    }
    try {
      const { employee: updated } = await apiRequest(`/api/employees/${encodeURIComponent(employee._id)}`, {
        token: authToken,
        method: "PUT",
        body: JSON.stringify({ basicSalary: nextSalary }),
      });
      setEmployees(employeeData.map((item) => item._id === employee._id ? updated : item));
      audit("Salary edited", `${employee.firstName} ${employee.lastName}`, formatCurrency(employee.basicSalary), formatCurrency(nextSalary));
      setEditingSalary("");
      toast.success("Salary updated and logged.");
    } catch (error) {
      toast.error(error.message);
    }
  };
  const saveEmployeeDetails = async (event) => {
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
    try {
      const { employee: savedEmployee } = await apiRequest(`/api/employees/${encodeURIComponent(editingEmployee._id)}`, {
        token: authToken,
        method: "PUT",
        body: JSON.stringify(updated),
      });
      setEmployees(employeeData.map((employee) => employee._id === editingEmployee._id ? savedEmployee : employee));
      audit("Employee updated", `${savedEmployee.firstName} ${savedEmployee.lastName}`, editingEmployee.email, savedEmployee.email);
      setEditingEmployee(null);
      toast.success("Employee details updated.");
    } catch (error) {
      toast.error(error.message);
    }
  };
  const toggleEmployeeStatus = async (employee) => {
    const employmentStatus = employee.employmentStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      const { employee: updated } = await apiRequest(`/api/employees/${encodeURIComponent(employee._id)}`, {
        token: authToken,
        method: "PUT",
        body: JSON.stringify({ employmentStatus }),
      });
      setEmployees(employeeData.map((item) => item._id === employee._id ? updated : item));
      setEmployeeAccountRoles((current) => current[employee._id]
        ? { ...current, [employee._id]: { ...current[employee._id], active: employmentStatus === "ACTIVE" } }
        : current);
      audit("Employee status changed", `${employee.firstName} ${employee.lastName}`, employee.employmentStatus, employmentStatus);
    } catch (error) {
      toast.error(error.message);
    }
  };
  const removeEmployee = async (employee) => {
    if (!window.confirm(`Remove ${employee.firstName} ${employee.lastName} from the directory? Historical attendance and payroll records are retained.`)) return;
    try {
      await apiRequest(`/api/employees/${encodeURIComponent(employee._id)}`, {
        token: authToken,
        method: "DELETE",
      });
      setEmployees(employeeData.filter((item) => item._id !== employee._id));
      audit("Employee removed", `${employee.firstName} ${employee.lastName}`, employee.email, "Removed from directory");
      toast.success("Employee removed from the directory.");
    } catch (error) {
      toast.error(error.message);
    }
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
        subtitle={isAdmin ? "Review employee signups and manage the organization directory." : "Browse your teammates and work contact information."}
        className="!mb-4"
        action={
          <div className="flex flex-wrap gap-2">
            {isSystemAdmin && <button type="button" onClick={() => setShowAdminPromotion(true)} className="btn-secondary">Make an employee Admin</button>}
            {isAdmin && <button type="button" onClick={() => {
              const next = !showRegistrations;
              setShowRegistrations(next);
              setSearchParams(next ? { registrations: "1" } : {});
            }} className="btn-primary">{showRegistrations ? "Hide registrations" : `Review registrations${pendingRegistrations.length ? ` (${pendingRegistrations.length})` : ""}`}</button>}
            {isAdmin && <button type="button" onClick={exportCsv} className="btn-secondary">Export CSV</button>}
          </div>
        }
      />

      {!isAdmin && <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white/70 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400">
        <Icon name="info" size={14} />
        <span>This team directory is read-only. Contact HR to update employee records.</span>
      </div>}

      {showRegistrations && isAdmin && <section className="card mb-6 overflow-hidden">
        <div className="border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
          <h2 className="font-semibold text-slate-900 dark:text-white">Pending employee registrations</h2>
          <p className="mt-1 text-sm text-slate-500">Approve a registration to add the employee to the directory and allow sign-in.</p>
        </div>
        {isLoadingRegistrations ? <p className="p-5 text-sm text-slate-500">Loading registrations...</p>
          : pendingRegistrations.length === 0 ? <p className="p-5 text-sm text-slate-500">There are no pending registrations.</p>
            : <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingRegistrations.map((registration) => <li key={registration._id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{registration.firstName} {registration.lastName}</p>
                  <p className="text-sm text-slate-500">{registration.email} · Registered {formatDate(registration.createdAt)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => reviewRegistration(registration, "reject")} className="btn-secondary !text-rose-700">Reject</button>
                  <button type="button" onClick={() => reviewRegistration(registration, "approve")} className="btn-primary">Approve</button>
                </div>
              </li>)}
            </ul>}
      </section>}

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
            <thead><tr><th>Employee</th><th>Department</th><th>Shift</th><th>Contact</th><th>Status</th>{isSystemAdmin && <th>Account role</th>}{isAdmin && <><th>Joined</th><th>Salary</th><th>Actions</th></>}</tr></thead>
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
                  {isSystemAdmin && <td>
                    {employeeAccountRoles[employee._id]?.role === "ADMIN"
                      ? <span className="font-semibold text-violet-700">Admin</span>
                      : employeeAccountRoles[employee._id]?.role === "HR_MANAGER"
                        ? <span className="font-medium text-slate-600">HR Manager</span>
                        : employeeAccountRoles[employee._id]?.role === "DEPARTMENT_LEAD"
                          ? <span className="font-medium text-slate-600">Department Lead</span>
                          : employee.employmentStatus === "ACTIVE"
                            && ((employeeAccountRoles[employee._id]?.role === "EMPLOYEE"
                              && employeeAccountRoles[employee._id]?.active
                              && employeeAccountRoles[employee._id]?.approvalStatus === "APPROVED")
                              || (!accountRolesLoaded && accountRolesLoadFailed))
                              ? <button type="button" onClick={() => makeEmployeeAdmin(employee)} className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100">Make Admin</button>
                              : <span className="text-xs text-slate-400">{employeeAccountRoles[employee._id]?.role === "EMPLOYEE" ? "Employee" : "No linked account"}</span>}
                  </td>}
                  {isAdmin && <><td className="text-slate-500">{formatDate(employee.joinDate)}<HistoricalLabel date={employee.joinDate} /></td><td className="font-medium text-slate-700">{editingSalary === employee._id ? <div className="flex items-center gap-1"><input aria-label={`Salary for ${employee.firstName} ${employee.lastName}`} type="number" min="0" step="0.01" value={salaryValue} onChange={(event) => setSalaryValue(event.target.value)} className="!w-28 !py-1.5" /><button type="button" onClick={() => saveSalary(employee)} className="text-xs font-semibold text-indigo-600">Save</button></div> : <div className="flex items-center gap-2"><span className="tabular-nums">{formatCurrency(employee.basicSalary)}</span><button type="button" onClick={() => { setEditingSalary(employee._id); setSalaryValue(String(employee.basicSalary || 0)); }} className="rounded px-1.5 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50">Pay</button></div>}</td>
                  <td><div className="flex flex-wrap items-center gap-1"><button type="button" onClick={() => setEditingEmployee(employee)} className="rounded px-1.5 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50">Edit</button><button type="button" onClick={() => toggleEmployeeStatus(employee)} className="rounded px-1.5 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50">{employee.employmentStatus === "ACTIVE" ? "Deactivate" : "Activate"}</button><button type="button" onClick={() => removeEmployee(employee)} className="rounded px-1.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50">Remove</button></div></td></>}
                </tr>
              ))}
              {!employees.length && <tr><td colSpan={isAdmin ? (isSystemAdmin ? 9 : 8) : 5} className="py-12 text-center text-slate-500">No employees match your search.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <EmployeeDrawer employee={selectedEmployee} attendance={attendance} leaves={leaves} leaveBalances={leaveBalances} onClose={closeEmployeeDrawer} />
      {showAdminPromotion && <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/40 p-4" role="presentation">
        <section
          className="card w-full max-w-lg space-y-4 p-5 shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="make-admin-title"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="make-admin-title" className="font-semibold text-slate-900 dark:text-white">Make an employee Admin</h2>
              <p className="mt-1 text-sm text-slate-500">All employees are listed below. Promote any active employee with an approved login; this changes their existing account and does not create a new one.</p>
            </div>
            <button type="button" onClick={() => setShowAdminPromotion(false)} className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100">Close</button>
          </div>
          {!accountRolesLoaded && !accountRolesLoadFailed
            ? <p className="text-sm text-slate-500">Loading employee accounts...</p>
            : accountRolesLoadFailed
              ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Account roles could not be loaded. Refresh the page to see which employees can be promoted.</p>
              : <ul className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
                {employeeData.map((employee) => {
                  const account = employeeAccountRoles[employee._id];
                  const eligible = canPromoteEmployee(employee);
                  const roleLabel = {
                    ADMIN: "Admin",
                    HR_MANAGER: "HR Manager",
                    DEPARTMENT_LEAD: "Department Lead",
                    EMPLOYEE: "Employee",
                  }[account?.role];
                  return <li key={employee._id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{employee.firstName} {employee.lastName}</p>
                      <p className="truncate text-xs text-slate-500">{employee.email}</p>
                    </div>
                    {eligible
                      ? <button type="button" onClick={() => makeEmployeeAdmin(employee)} className="shrink-0 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100">Make Admin</button>
                      : <span className="shrink-0 text-xs text-slate-500">{roleLabel || "No linked login"}</span>}
                  </li>;
                })}
              </ul>}
          <div className="flex justify-end">
            <button type="button" onClick={() => setShowAdminPromotion(false)} className="btn-secondary">Close</button>
          </div>
        </section>
      </div>}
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
