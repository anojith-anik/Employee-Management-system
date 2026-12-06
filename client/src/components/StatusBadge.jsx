const statusStyles = {
  ACTIVE: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  PRESENT: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  ON_TIME: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  APPROVED: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  HR_APPROVED: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  LEAD_APPROVED: "border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300",
  PENDING: "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  LATE: "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  EARLY_EXIT: "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
  REJECTED: "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
  INACTIVE: "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  ABSENT: "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
  ON_LEAVE: "border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300",
  NOT_STARTED: "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  IN_PROGRESS: "border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300",
  COMPLETED: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
};

const dotStyles = {
  ACTIVE: "bg-emerald-500",
  INACTIVE: "bg-slate-400",
  PRESENT: "bg-emerald-500",
  ON_TIME: "bg-emerald-500",
  APPROVED: "bg-emerald-500",
  HR_APPROVED: "bg-emerald-500",
  LEAD_APPROVED: "bg-sky-500",
  PENDING: "bg-amber-500",
  LATE: "bg-amber-500",
  EARLY_EXIT: "bg-rose-500",
  REJECTED: "bg-rose-500",
  ABSENT: "bg-rose-500",
  ON_LEAVE: "bg-violet-500",
  NOT_STARTED: "bg-slate-400",
  IN_PROGRESS: "bg-indigo-500",
  COMPLETED: "bg-emerald-500",
};

const StatusBadge = ({ status, label: overrideLabel, showDot = true }) => {
  const label = overrideLabel || status?.toLowerCase().replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase()) || "Unknown";

  return (
    <span className={`badge rounded-full border ${statusStyles[status] || "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
      {showDot && <span aria-hidden="true" className={`mr-1.5 size-1.5 rounded-full ${dotStyles[status] || "bg-slate-400"}`} />}
      {label}
    </span>
  );
};

export default StatusBadge;
