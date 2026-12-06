import { isHistoricalDate } from "../utils/formatters";

const HistoricalLabel = ({ date }) => (
  isHistoricalDate(date)
    ? <span title="Historical record date" className="ml-1 inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 align-middle text-[9px] font-medium uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">Historical</span>
    : null
);

export default HistoricalLabel;
