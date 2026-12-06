import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import HistoricalLabel from "../components/HistoricalLabel";
import { canReviewLeave, useHR } from "../store/HRStore";
import { formatDate } from "../utils/formatters";

const leaveTypes = ["CASUAL", "SICK", "ANNUAL", "UNPAID"];
const statuses = [["ALL", "All"], ["PENDING", "Pending"], ["APPROVED", "Approved"], ["REJECTED", "Rejected"]];

const Leave = () => {
  const { leaves: requests, employees, leaveBalances, addLeave, decideLeave } = useHR();
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(searchParams.get("add") === "1");
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { email: "johndoe@example.com", role: "ADMIN" };
  const currentEmployee = employees.find((employee) => employee.email === currentUser.email);
  const balance = currentEmployee ? leaveBalances[currentEmployee._id] || { CASUAL: 8, SICK: 10, ANNUAL: 15, UNPAID: 30 } : {};
  const reviewAllowed = canReviewLeave(currentUser.role);
  const scopedRequests = requests.filter((request) => reviewAllowed
    ? currentUser.role !== "DEPARTMENT_LEAD" || employees.find((employee) => employee._id === request.employeeId)?.department === currentEmployee?.department
    : request.employeeId === currentEmployee?._id);
  const visibleRequests = useMemo(() => scopedRequests.filter((request) => filter === "ALL"
    || (filter === "PENDING" && ["PENDING", "LEAD_APPROVED"].includes(request.status))
    || (filter === "APPROVED" && ["APPROVED", "HR_APPROVED"].includes(request.status))
    || request.status === filter), [scopedRequests, filter]);
  const pendingCount = scopedRequests.filter((request) => ["PENDING", "LEAD_APPROVED"].includes(request.status)).length;
  const overlaps = requests.filter((request, index) => {
    if (!["PENDING", "LEAD_APPROVED", "HR_APPROVED", "APPROVED"].includes(request.status)) return false;
    return requests.slice(0, index).some((other) => ["PENDING", "LEAD_APPROVED", "HR_APPROVED", "APPROVED"].includes(other.status)
      && new Date(request.startDate) <= new Date(other.endDate) && new Date(request.endDate) >= new Date(other.startDate)
      && request.employeeId !== other.employeeId);
  });

  const submitRequest = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const type = String(formData.get("type"));
    const startDate = String(formData.get("startDate"));
    const endDate = String(formData.get("endDate"));
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);
    if (!currentEmployee) {
      toast.error("No employee profile is linked to this account.");
      return;
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      toast.error("The end date must be on or after the start date.");
      return;
    }
    const days = Math.floor((end - start) / 86400000) + 1;
    const remaining = balance[type] ?? 0;
    if (days > remaining) {
      toast.error(`This request exceeds your ${type.toLowerCase()} balance of ${remaining} days.`);
      return;
    }
    const conflict = requests.some((request) => request.employeeId === currentEmployee._id
      && ["PENDING", "LEAD_APPROVED", "HR_APPROVED", "APPROVED"].includes(request.status)
      && start <= new Date(`${request.endDate.slice(0, 10)}T00:00:00`)
      && end >= new Date(`${request.startDate.slice(0, 10)}T00:00:00`));
    if (conflict) {
      toast.error("This request overlaps another active leave request.");
      return;
    }
    const request = {
      _id: `leave-${Date.now()}`,
      employeeId: currentEmployee._id,
      employee: currentEmployee,
      type,
      startDate,
      endDate,
      days,
      reason: String(formData.get("reason")).trim(),
      status: "PENDING",
      balanceReserved: true,
      createdAt: new Date().toISOString(),
    };
    try {
      addLeave(request);
    } catch (error) {
      toast.error(error.message || "Unable to submit this leave request.");
      return;
    }
    event.currentTarget.reset();
    setShowForm(false);
    toast.success("Leave request submitted and balance reserved.");
  };

  const handleDecision = (request, decision) => {
    const updated = decideLeave(request._id, decision);
    if (updated) toast.success(decision === "REJECTED" ? "Request rejected and balance restored." : updated.status === "LEAD_APPROVED" ? "Lead approval recorded." : "HR approval completed.");
  };

  return <div className="animate-fade-in">
    <PageHeader title="Leave management" subtitle="Track leave balances, submit requests, and review multi-step approvals." className="!mb-4" action={currentEmployee ? <button type="button" onClick={() => setShowForm((open) => !open)} className="btn-primary !rounded-xl">{showForm ? "Cancel request" : "Request leave"}</button> : null} />
    <section className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Leave balances">{leaveTypes.map((type) => <article key={type} className="card border-t-2 border-t-indigo-200 p-4 dark:border-t-indigo-800"><p className="text-xs font-medium text-slate-500">{type.charAt(0) + type.slice(1).toLowerCase()} balance</p><p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{balance[type] ?? "—"}{currentEmployee && <span className="ml-1 text-xs font-normal text-slate-400">days</span>}</p><p className="mt-1 text-[11px] text-slate-400">{currentEmployee ? "Available balance" : "No employee record linked"}</p></article>)}</section>
    {!currentEmployee && <p className="mb-4 rounded-lg border border-sky-100 bg-sky-50/70 px-3 py-2 text-xs text-sky-900">No employee record is linked to this account. You can review the team queue, but cannot submit personal leave requests.</p>}
    <section className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Leave request summary">
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">All requests</p><p className="mt-2 text-2xl font-semibold text-slate-900">{requests.length}</p></article>
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Pending review</p><p className="mt-2 text-2xl font-semibold text-amber-600">{pendingCount}</p></article>
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Approved</p><p className="mt-2 text-2xl font-semibold text-emerald-600">{requests.filter((request) => ["HR_APPROVED", "APPROVED"].includes(request.status)).length}</p></article>
    </section>
    {showForm && <form onSubmit={submitRequest} className="card mb-5 space-y-4 p-4">
      <div><h2 className="font-semibold text-slate-900">New leave request</h2><p className="mt-1 text-sm text-slate-500">Your balance is checked and reserved when the request is submitted.</p></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">Leave type<select name="type" className="mt-2">{leaveTypes.map((type) => <option key={type} value={type}>{type.charAt(0) + type.slice(1).toLowerCase()} · {balance[type] ?? 0} days available</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">From<input name="startDate" type="date" className="mt-2" required /></label>
        <label className="text-sm font-medium text-slate-700">To<input name="endDate" type="date" className="mt-2" required /></label>
      </div>
      <label className="block text-sm font-medium text-slate-700">Reason<textarea name="reason" className="mt-2 min-h-24" placeholder="Add a short reason..." required /></label>
      <button type="submit" className="btn-primary !rounded-xl">Submit request</button>
    </form>}
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h2 className="font-semibold text-slate-900">{reviewAllowed ? "Team leave requests" : "My leave history"}</h2><p className="mt-1 text-xs text-slate-500">{visibleRequests.length} request{visibleRequests.length === 1 ? "" : "s"} shown · {reviewAllowed ? "Requests move from lead review to HR approval" : "Your request status and history"}</p></div><div className="flex flex-wrap gap-1" role="group" aria-label="Filter leave requests">{statuses.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${filter === value ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"}`}>{label}{value === "PENDING" && reviewAllowed ? ` (${pendingCount})` : ""}</button>)}</div></div>
      <div className="overflow-x-auto"><table className="table-modern table-compact min-w-[900px]"><thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {visibleRequests.map((request) => {
          const employee = Array.isArray(request.employee) ? request.employee[0] : request.employee || employees.find((item) => item._id === request.employeeId);
          const canDecide = reviewAllowed && (currentUser.role !== "DEPARTMENT_LEAD" || employee?.department === currentEmployee?.department) && ["PENDING", "LEAD_APPROVED"].includes(request.status);
          return <tr key={request._id}><td className="font-medium text-slate-800">{employee ? `${employee.firstName} ${employee.lastName}` : "Employee"}</td><td className="text-slate-600">{request.type}</td><td className="text-slate-500">{formatDate(request.startDate)} – {formatDate(request.endDate)}<HistoricalLabel date={request.startDate} /></td><td className="text-slate-600">{request.days || Math.floor((new Date(request.endDate) - new Date(request.startDate)) / 86400000) + 1}</td><td className="max-w-56 truncate text-slate-500" title={request.reason}>{request.reason}</td><td><StatusBadge status={request.status} /></td><td>{canDecide ? <div className="flex flex-wrap gap-1.5"><button type="button" onClick={() => handleDecision(request, "APPROVED")} className="rounded-lg border border-emerald-200 px-2 py-1 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-50">{request.status === "PENDING" ? "Lead approve" : "HR approve"}</button><button type="button" onClick={() => handleDecision(request, "REJECTED")} className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-50">Reject</button></div> : <span className="text-xs text-slate-400">{reviewAllowed ? "Reviewed" : "View only"}</span>}</td></tr>;
        })}
        {!visibleRequests.length && <tr><td colSpan="7" className="py-12 text-center text-slate-500">No leave requests match this filter.</td></tr>}
      </tbody></table></div>
    </section>
    <section className="card mt-4 p-4"><div><h2 className="font-semibold text-slate-900">Overlapping team leave</h2><p className="mt-1 text-xs text-slate-500">Active requests from different team members with overlapping dates</p></div>
      <div className="mt-4 space-y-2">{overlaps.slice(0, 4).map((request) => {
        const employee = employees.find((item) => item._id === request.employeeId);
        const peers = requests.filter((other) => other.employeeId !== request.employeeId && ["PENDING", "LEAD_APPROVED", "HR_APPROVED", "APPROVED"].includes(other.status) && new Date(request.startDate) <= new Date(other.endDate) && new Date(request.endDate) >= new Date(other.startDate));
        return <p key={request._id} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"><strong>{employee?.firstName} {employee?.lastName}</strong> · {formatDate(request.startDate)} – {formatDate(request.endDate)} overlaps with {peers.length} teammate request{peers.length === 1 ? "" : "s"}.</p>;
      })}{!overlaps.length && <p className="text-sm text-slate-400">No overlapping team leave requests.</p>}</div>
    </section>
    <p className="mt-3 border-l-2 border-slate-200 pl-2.5 text-[11px] text-slate-400">Leave decisions and balance changes are recorded in the local audit log.</p>
  </div>;
};

export default Leave;
