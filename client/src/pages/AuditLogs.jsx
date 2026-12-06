import { useMemo, useState } from "react";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icon";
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
  const filtersActive = Boolean(query.trim()) || actionFilter !== "ALL";
  const resetFilters = () => {
    setQuery("");
    setActionFilter("ALL");
  };

  return <div className="animate-fade-in">
    <PageHeader title="Audit logs" subtitle="Search a chronological record of HR, payroll, attendance, and leave changes." className="!mb-4" />
    <section className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Tracked events</p><p className="mt-2 text-2xl font-semibold text-slate-900">{audits.length}</p><p className="mt-1 text-[11px] text-slate-400">{audits.length} event{audits.length === 1 ? "" : "s"} recorded</p></article>
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Unique actors</p><p className="mt-2 text-2xl font-semibold text-indigo-600">{new Set(audits.map((item) => item.actor)).size}</p><p className="mt-1 text-[11px] text-slate-400">People who made changes</p></article>
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Latest event</p><p className="mt-2 text-sm font-semibold text-slate-900">{audits[0] ? new Date(audits[0].timestamp).toLocaleString() : "No activity yet"}</p><p className="mt-1 text-[11px] text-slate-400">{audits[0]?.action || "New events will appear here"}</p></article>
    </section>
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <div><h2 className="font-semibold text-slate-900">Activity history</h2><p className="mt-1 text-xs text-slate-500">{filtered.length} event{filtered.length === 1 ? "" : "s"} shown</p></div>
        <div className="grid w-full gap-2 sm:grid-cols-[minmax(220px,1fr)_200px_auto] xl:w-auto xl:flex xl:items-center">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search actor, target, or value" aria-label="Search audit logs" />
          <select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)} aria-label="Filter audit logs by action"><option value="ALL">All actions</option>{actions.map((action) => <option key={action}>{action}</option>)}</select>
          {filtersActive && <button type="button" onClick={resetFilters} className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"><Icon name="close" size={14} />Reset</button>}
        </div>
      </div>
      <div className="overflow-x-auto"><table className="table-modern table-compact min-w-[850px]"><thead><tr><th>Actor</th><th>Action</th><th>Target</th><th>Old value</th><th>New value</th><th>Timestamp</th></tr></thead><tbody>
        {filtered.map((item) => <tr key={item.id}><td className="font-medium text-slate-800">{item.actor}</td><td><span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">{item.action}</span></td><td className="text-slate-600">{item.target}</td><td className="max-w-40 truncate text-slate-500" title={item.oldValue}>{item.oldValue}</td><td className="max-w-40 truncate text-slate-700" title={item.newValue}>{item.newValue}</td><td className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleString()}</td></tr>)}
        {!filtered.length && <tr><td colSpan="6" className="py-14 text-center"><div className="mx-auto flex max-w-sm flex-col items-center"><span className="grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500"><Icon name="audit" size={20} /></span><p className="mt-3 text-sm font-medium text-slate-700">{audits.length ? "No matching events" : "No audit events yet"}</p><p className="mt-1 text-xs text-slate-500">{audits.length ? "Try a different search or action filter." : "Changes will appear here as your team uses MyEMS."}</p></div></td></tr>}
      </tbody></table></div>
    </section>
  </div>;
};

export default AuditLogs;
