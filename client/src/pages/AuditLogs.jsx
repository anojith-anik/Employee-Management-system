import { useMemo, useState } from "react";
import PageHeader from "../components/PageHeader";
import { useHR } from "../store/HRStore";

const AuditLogs = () => {
  const { audits } = useHR();
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const actions = [...new Set(audits.map((item) => item.action))];
  const filtered = useMemo(() => audits.filter((item) => {
    const text = `${item.actor} ${item.action} ${item.target} ${item.oldValue} ${item.newValue}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (actionFilter === "ALL" || item.action === actionFilter);
  }), [audits, query, actionFilter]);

  return <div className="animate-fade-in">
    <PageHeader title="Audit logs" subtitle="Search a chronological record of HR, payroll, attendance, and leave changes." />
    <section className="mb-5 grid gap-4 sm:grid-cols-3">
      <article className="card p-5"><p className="text-sm text-slate-500">Tracked events</p><p className="mt-2 text-2xl font-semibold text-slate-900">{audits.length}</p></article>
      <article className="card p-5"><p className="text-sm text-slate-500">Unique actors</p><p className="mt-2 text-2xl font-semibold text-indigo-600">{new Set(audits.map((item) => item.actor)).size}</p></article>
      <article className="card p-5"><p className="text-sm text-slate-500">Latest event</p><p className="mt-2 text-sm font-semibold text-slate-900">{audits[0] ? new Date(audits[0].timestamp).toLocaleString() : "No activity yet"}</p></article>
    </section>
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="font-semibold text-slate-900">Activity history</h2><p className="mt-1 text-xs text-slate-500">{filtered.length} events</p></div>
        <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_200px]"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search actor, target, or value" aria-label="Search audit logs" /><select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)} aria-label="Filter audit logs by action"><option value="ALL">All actions</option>{actions.map((action) => <option key={action}>{action}</option>)}</select></div>
      </div>
      <div className="overflow-x-auto"><table className="table-modern min-w-[850px]"><thead><tr><th>Actor</th><th>Action</th><th>Target</th><th>Old value</th><th>New value</th><th>Timestamp</th></tr></thead><tbody>
        {filtered.map((item) => <tr key={item.id}><td className="font-medium text-slate-800">{item.actor}</td><td><span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">{item.action}</span></td><td className="text-slate-600">{item.target}</td><td className="max-w-40 truncate text-slate-500" title={item.oldValue}>{item.oldValue}</td><td className="max-w-40 truncate text-slate-700" title={item.newValue}>{item.newValue}</td><td className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleString()}</td></tr>)}
        {!filtered.length && <tr><td colSpan="6" className="py-12 text-center text-slate-500">{audits.length ? "No events match your search." : "No audit events have been recorded yet."}</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
};

export default AuditLogs;
