import Icon from "./Icon";

const UpcomingEventsCard = () => {
  const today = new Date();
  const events = [
    { title: "Year-end planning", date: new Date(today.getFullYear(), 11, 10), type: "Company event" },
    { title: "Christmas Day", date: new Date(today.getFullYear(), 11, 25), type: "Public holiday" },
    { title: "New Year's Day", date: new Date(today.getFullYear() + 1, 0, 1), type: "Public holiday" },
  ].filter((event) => event.date >= new Date(today.getFullYear(), today.getMonth(), today.getDate())).slice(0, 3);

  return (
    <article className="card p-4">
      <div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Upcoming holidays &amp; events</h2><p className="mt-1 text-xs text-slate-500">{events.length} upcoming event{events.length === 1 ? "" : "s"}</p></div><span className="grid size-9 place-items-center rounded-xl bg-violet-50 text-violet-600"><Icon name="calendar" size={18} /></span></div>
      {events.length ? <div className="mt-3 space-y-3">{events.map((event) => <div key={event.title} className="flex items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-center text-[10px] font-semibold leading-tight text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"><span>{event.date.toLocaleDateString("en-US", { month: "short" }).toUpperCase()}</span><span>{event.date.getDate()}</span></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-800">{event.title}</p><p className="text-xs text-slate-500">{event.type}</p></div></div>)}</div> : <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">No upcoming events in this calendar.</p>}
    </article>
  );
};

export default UpcomingEventsCard;
